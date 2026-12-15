function calculateNeedMetrics(need) {
  const required = Number(need?.requiredQuantity || 0);
  const allocated = Number(need?.allocatedQuantity || 0);
  const received = Number(need?.receivedQuantity || 0);

  return {
    requiredQuantity: required,
    allocatedQuantity: allocated,
    receivedQuantity: received,
    outstandingQuantity: Math.max(0, required - received),
    unallocatedQuantity: Math.max(0, required - allocated),
    fulfilmentPercentage: required > 0 ? Math.min(100, Math.round((received / required) * 100)) : 0,
  };
}

function calculateResourceAvailable(resource) {
  const verified = Number(resource?.verifiedQuantity || 0);
  const reserved = Number(resource?.reservedQuantity || 0);
  const allocated = Number(resource?.allocatedQuantity || 0);
  return Math.max(0, verified - reserved - allocated);
}

module.exports = {
  calculateNeedMetrics,
  calculateResourceAvailable,
};
