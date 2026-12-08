const mongoose = require('mongoose');
const AuditLog = require('../models/AuditLog');

// Names shown to the user in descriptions
const ENTITY_LABELS = { SplitBill: 'split bill', Reminder: 'bill reminder' };
const VERBS = { CREATE: 'Created', UPDATE: 'Updated', DELETE: 'Deleted', LOGIN: 'Logged in' };

// Some controllers answer { message, expense: {...} } instead of the record itself.
// This finds the record inside the response so we can read its _id and name.
const RECORD_KEYS = ['expense', 'income', 'transaction', 'budget', 'recurring', 'category', 'account'];
const isRecord = (v) => v && typeof v === 'object' && !Array.isArray(v) && v._id;
const findRecord = (body) => {
  if (isRecord(body)) return body;
  const key = RECORD_KEYS.find((k) => isRecord(body[k]));
  return key ? body[key] : {};
};

// Core function: write one audit row.
// NEVER throws - a problem in the audit log must not break the user's real request.
// data: { action, entityType, entityId?, description?, changedFields?, transactionId?, user? }
const logActivity = async (req, data) => {
  try {
    const userId = data.user || (req.user && req.user._id);
    if (!userId) return null;
    return await AuditLog.create({
      user: userId,
      action: data.action,
      entityType: data.entityType,
      entityId: data.entityId ? String(data.entityId) : undefined,
      description: String(data.description || `${VERBS[data.action]} ${data.entityType}`).slice(0, 300),
      changedFields: data.changedFields || [],
      transactionId: mongoose.isValidObjectId(data.transactionId) ? data.transactionId : undefined,
      ipAddress: req.ip,
    });
  } catch (error) {
    console.error('[audit] could not write audit log:', error.message);
    return null;
  }
};

// Route-level helper, e.g.   router.post('/', audit('CREATE', 'Account'), createAccount)
// After the controller answers with a 2xx status it automatically logs the action.
// Entity id  = _id of the record in the JSON response, or :id from the URL.
// Label      = res.locals.auditLabel (set by the controller) or name / title / category name of the record.
// options.name = wording used in the description, e.g. audit('CREATE', 'Transaction', { name: 'expense' })
//                -> "Created expense ..." (defaults to the entity type).
const audit = (action, entityType, options = {}) => (req, res, next) => {
  let responseBody;
  const originalJson = res.json.bind(res);
  res.json = (body) => {
    responseBody = body;
    return originalJson(body);
  };

  res.on('finish', () => {
    if (res.statusCode >= 400) return; // failed requests are not activity

    const body = responseBody && typeof responseBody === 'object' ? responseBody : {};
    const record = findRecord(body);
    const label = res.locals.auditLabel || record.name || record.title || (record.category && record.category.name);
    const entityName = options.name || ENTITY_LABELS[entityType] || entityType.toLowerCase();
    const entityId = record._id || body._id || body.id || req.params.id;

    logActivity(req, {
      action,
      entityType,
      entityId,
      description: `${VERBS[action]} ${entityName}${label ? ` "${label}"` : ''}`,
      changedFields: action === 'UPDATE' ? Object.keys(req.body || {}) : [],
      transactionId: entityType === 'Transaction' ? entityId : undefined,
    });
  });

  next();
};

module.exports = { logActivity, audit };
