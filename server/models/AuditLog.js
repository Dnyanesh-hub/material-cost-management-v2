const mongoose = require('mongoose');

// ✅ Increase this if you need more history.
//    Currently keeps only the 15 most recent unique logs (circular buffer).
const MAX_LOGS = 15;

const auditLogSchema = new mongoose.Schema(
  {
    userId:    { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    action:    {
      type:     String,
      required: true,
      // Every possible action is enumerated here — no mystery strings
      enum: ['CREATE', 'UPDATE', 'DELETE', 'LOGIN', 'LOGOUT', 'VIEW', 'UPLOAD', 'DOWNLOAD'],
    },
    entity:    {
      type:     String,
      required: true,
      enum: ['Material', 'MaterialRate', 'Project', 'ProjectUsage', 'Department', 'User', 'Auth'],
    },
    entityId:  { type: mongoose.Schema.Types.ObjectId },
    details:   { type: mongoose.Schema.Types.Mixed },
    ipAddress: { type: String },
  },
  { timestamps: true } // gives createdAt + updatedAt automatically
);

// ─── Index: speeds up the duplicate-check query ──────────────────
auditLogSchema.index({ userId: 1, action: 1, entity: 1 });

// ─── Index: speeds up finding the oldest log ─────────────────────
auditLogSchema.index({ createdAt: 1 });


// ────────────────────────────────────────────────────────────────────
// AuditLog.addLog(logData)
//
// The ONLY way to insert a log. Never call AuditLog.create() directly.
// Handles:
//   1. Deduplication — removes recent duplicate before inserting
//   2. Circular buffer — evicts oldest log when MAX_LOGS is reached
// ────────────────────────────────────────────────────────────────────
auditLogSchema.statics.addLog = async function (logData) {
  try {
    // ── Step 1: Remove recent exact duplicate ─────────────────────
    // "Exact duplicate" = same user + same action + same entity type
    // within the last hour. Prevents spam like 100 "VIEW Material" logs.
    if (logData.userId) {
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

      await this.deleteOne({
        userId:    logData.userId,
        action:    logData.action,
        entity:    logData.entity,
        createdAt: { $gte: oneHourAgo }, // only deduplicate recent ones
      });
    }

    // ── Step 2: Enforce circular buffer ───────────────────────────
    const totalCount = await this.countDocuments();

    if (totalCount >= MAX_LOGS) {
      // Find the oldest log and delete it to make room
      const oldest = await this.findOne()
        .sort({ createdAt: 1 }) // ascending = oldest first
        .select('_id');          // only fetch _id for speed

      if (oldest) {
        await this.deleteOne({ _id: oldest._id });
      }
    }

    // ── Step 3: Insert the new log ────────────────────────────────
    const newLog = await this.create(logData);
    return newLog;

  } catch (err) {
    // Logging must NEVER crash the app.
    // The user's request already succeeded — silently swallow this error.
    console.error('AuditLog.addLog failed:', err.message);
    return null;
  }
};

module.exports = mongoose.model('AuditLog', auditLogSchema);
