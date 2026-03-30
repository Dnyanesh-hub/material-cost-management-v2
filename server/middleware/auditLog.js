const AuditLog = require('../models/AuditLog');

const auditLog = (action, entity) => async (req, res, next) => {
  const originalJson = res.json.bind(res);
  res.json = async (data) => {
    if (data.success !== false) {
      try {
        await AuditLog.create({
          userId: req.user?._id,
          action,
          entity,
          entityId: data.data?._id || req.params.id,
          details: { method: req.method, path: req.path },
          ipAddress: req.ip,
        });
      } catch (e) {
        // Non-blocking - don't fail request if audit log fails
      }
    }
    originalJson(data);
  };
  next();
};

module.exports = auditLog;
