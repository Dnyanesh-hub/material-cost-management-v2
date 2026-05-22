const AuditLog = require('../models/AuditLog');

// ─────────────────────────────────────────────────────────────────
// Usage: router.post('/materials', protect, auditLog('CREATE','Material'), createMaterial)
//
// action — what happened : 'CREATE' | 'UPDATE' | 'DELETE' | 'UPLOAD' | 'VIEW' etc.
// entity — what it happened to : 'Material' | 'Project' | 'MaterialRate' etc.
// ─────────────────────────────────────────────────────────────────
const auditLog = (action, entity) => async (req, res, next) => {

  // Intercept res.json so we can inspect the response AFTER the controller runs
  const originalJson = res.json.bind(res);

  res.json = async (responseData) => {
    // Only log successful operations — don't log 400/401/500 failures
    if (responseData && responseData.success !== false) {

      const logEntry = {
        userId:    req.user?._id,
        action,
        entity,
        entityId:  responseData.data?._id || req.params.id || null,
        ipAddress: req.ip || req.headers['x-forwarded-for'],
        details: {
          method:    req.method,
          path:      req.path,
          userAgent: req.headers['user-agent']?.slice(0, 100),

          // Snapshot of what was sent (passwords stripped)
          body: sanitizeBody(req.body),

          // Snapshot of what was affected
          entitySnapshot: responseData.data
            ? extractSnapshot(responseData.data)
            : null,
        },
      };

      // setImmediate: fire after response is sent, never blocks the HTTP response
      setImmediate(() => {
        AuditLog.addLog(logEntry);
      });
    }

    // Always send the original response — nothing is blocked
    return originalJson(responseData);
  };

  next();
};

// ── Remove sensitive fields before storing in logs ────────────────
function sanitizeBody(body) {
  if (!body) return null;
  const safe = { ...body };
  delete safe.password;
  delete safe.newPassword;
  delete safe.confirmPassword;
  delete safe.token;
  return Object.keys(safe).length > 0 ? safe : null;
}

// ── Store only identifying fields, not the whole document ─────────
function extractSnapshot(data) {
  if (!data || typeof data !== 'object') return null;
  return {
    _id:  data._id,
    name: data.name,
    type: data.type || data.role || data.status,
  };
}

module.exports = auditLog;
