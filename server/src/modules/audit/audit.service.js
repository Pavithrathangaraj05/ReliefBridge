const AuditLog = require('./audit.model');
const { parsePagination } = require('../../utils/pagination');

async function recordAudit(
  {
    actorId = null,
    actorType = 'SYSTEM',
    action,
    entityType,
    entityId = null,
    before = null,
    after = null,
    reason = '',
    ipAddress = '',
    requestId = '',
  },
  session = null
) {
  const doc = {
    actorId,
    actorType,
    action,
    entityType,
    entityId,
    before,
    after,
    reason,
    ipAddress,
    requestId,
  };
  if (session) {
    const [created] = await AuditLog.create([doc], { session });
    return created;
  }
  return AuditLog.create(doc);
}

async function listAuditLogs(query = {}) {
  const { page, limit, skip } = parsePagination(query);
  const filter = {};
  if (query.entityType) filter.entityType = String(query.entityType);
  if (query.action) filter.action = new RegExp(String(query.action), 'i');
  if (query.actorType) filter.actorType = String(query.actorType);

  const [items, total] = await Promise.all([
    AuditLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    AuditLog.countDocuments(filter),
  ]);

  return {
    items,
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
  };
}

module.exports = { recordAudit, listAuditLogs };
