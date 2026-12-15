const Need = require('../needs/need.model');
const Resource = require('../resources/resource.model');
const { calculateNeedMetrics, calculateResourceAvailable } = require('../../utils/calculateShortage');
const { calculateDistanceKm } = require('../../utils/geo');
const ApiError = require('../../utils/ApiError');

const URGENCY_SCORE = {
  CRITICAL: 100,
  HIGH: 75,
  MEDIUM: 50,
  LOW: 25,
};

const COMPATIBLE_CATEGORIES = {
  WATER: ['WATER', 'DRINKING_WATER', 'HYDRATION'],
  FOOD: ['FOOD', 'DRY_RATIONS', 'READY_MEALS'],
  MEDICAL: ['MEDICAL', 'FIRST_AID', 'MEDICINE'],
  SHELTER: ['SHELTER', 'TENTS', 'BLANKETS'],
  HYGIENE: ['HYGIENE', 'SANITATION'],
};

function getCompatibleCategories(category) {
  const cat = String(category || '').toUpperCase();
  for (const group of Object.values(COMPATIBLE_CATEGORIES)) {
    if (group.includes(cat)) return group;
  }
  return [cat];
}

function hasRealCoordinates(coords) {
  return (
    Array.isArray(coords) &&
    coords.length >= 2 &&
    (Number(coords[0]) !== 0 || Number(coords[1]) !== 0)
  );
}

function scoreMatch(need, resource, unallocatedQty, availableQty) {
  const U = URGENCY_SCORE[need.urgency] || 50;

  let distanceKm = null;
  let D = 50;
  const needCoords = need.location?.coordinates?.coordinates;
  const resCoords = resource.location?.coordinates?.coordinates;
  if (hasRealCoordinates(needCoords) && hasRealCoordinates(resCoords)) {
    distanceKm = calculateDistanceKm(needCoords, resCoords);
    if (distanceKm !== null) {
      D = Math.max(0, Math.min(100, 100 - distanceKm * 1.2));
    }
  }

  const Q =
    unallocatedQty > 0
      ? Math.min(100, Math.round((availableQty / unallocatedQty) * 100))
      : 0;

  let F = 85;
  if (resource.expiryDate) {
    const daysLeft = (new Date(resource.expiryDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
    F = Math.max(10, Math.min(100, Math.round((daysLeft / 30) * 100)));
  }
  if (resource.transportAvailable) {
    F = Math.min(100, F + 15);
  }

  // Prototype business rule weights from specification: S = 0.40U + 0.30D + 0.20Q + 0.10F
  const matchScore = Math.round((0.4 * U + 0.3 * D + 0.2 * Q + 0.1 * F) * 10) / 10;

  return {
    matchScore,
    distanceKm,
    breakdown: {
      urgencyScore: U,
      proximityScore: Math.round(D * 10) / 10,
      quantityScore: Q,
      freshnessScore: F,
    },
  };
}

async function findMatchesForNeed(needId, { sort = 'score', limit = 10 } = {}) {
  const need = await Need.findById(needId)
    .populate('incidentId', 'title incidentCode')
    .lean();
  if (!need) throw new ApiError(404, 'Need not found');

  const metrics = calculateNeedMetrics(need);
  if (metrics.unallocatedQuantity <= 0 || ['FULFILLED', 'CANCELLED'].includes(need.status)) {
    return {
      need: { ...need, ...metrics },
      matches: [],
    };
  }

  const compatibleCategories = getCompatibleCategories(need.category);
  const now = new Date();

  const resources = await Resource.find({
    category: { $in: compatibleCategories },
    availabilityStatus: { $in: ['AVAILABLE', 'PARTIAL'] },
    $or: [{ expiryDate: null }, { expiryDate: { $gt: now } }],
  }).lean();

  const matches = resources
    .map((resource) => {
      const availableQuantity = calculateResourceAvailable(resource);
      if (availableQuantity <= 0) return null;

      const scoring = scoreMatch(need, resource, metrics.unallocatedQuantity, availableQuantity);
      const suggestedQuantity = Math.min(metrics.unallocatedQuantity, availableQuantity);
      const isSameIncident =
        resource.incidentId && String(resource.incidentId) === String(need.incidentId?._id || need.incidentId);

      return {
        resourceId: resource._id,
        itemName: resource.itemName,
        category: resource.category,
        providerName: resource.providerName,
        organization: resource.organization,
        unit: resource.unit,
        availableQuantity,
        suggestedQuantity,
        remainingShortageAfterMatch: Math.max(0, metrics.unallocatedQuantity - suggestedQuantity),
        isPartialMatch: suggestedQuantity < metrics.unallocatedQuantity,
        isSameIncident,
        transportAvailable: resource.transportAvailable,
        locationAddress: resource.location?.address || '',
        ...scoring,
      };
    })
    .filter(Boolean);

  if (sort === 'distance') {
    matches.sort((a, b) => (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999));
  } else {
    matches.sort((a, b) => b.matchScore - a.matchScore);
  }

  return {
    need: { ...need, ...metrics },
    matches: matches.slice(0, Math.min(50, Number(limit) || 10)),
  };
}

async function generateSuggestions(query = {}) {
  const filter = { status: { $in: ['OPEN', 'PARTIAL'] } };
  if (query.incidentId) filter.incidentId = query.incidentId;
  if (query.category) filter.category = String(query.category).toUpperCase();

  const needs = await Need.find(filter)
    .populate('incidentId', 'title incidentCode severity')
    .sort({ createdAt: -1 })
    .limit(25)
    .lean();

  const suggestions = [];
  for (const need of needs) {
    const metrics = calculateNeedMetrics(need);
    if (metrics.unallocatedQuantity <= 0) continue;

    const { matches } = await findMatchesForNeed(need._id, {
      sort: query.sort || 'score',
      limit: 5,
    });

    suggestions.push({
      need: { ...need, ...metrics },
      topMatches: matches,
    });
  }

  suggestions.sort(
    (a, b) => (URGENCY_SCORE[b.need.urgency] || 50) - (URGENCY_SCORE[a.need.urgency] || 50)
  );

  return suggestions;
}

module.exports = {
  findMatchesForNeed,
  generateSuggestions,
  scoreMatch,
};
