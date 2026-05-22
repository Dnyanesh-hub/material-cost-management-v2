const express  = require('express');
const router   = express.Router();
const { body } = require('express-validator');
const ctrl     = require('../controllers/usageController');
const { protect, authorize } = require('../middleware/auth');
const auditLog = require('../middleware/auditLog'); // ✅ FIX: was used but never imported

// ✅ protect applied ONCE for all routes below
router.use(protect);

// ─── Read ─────────────────────────────────────────────────────────
router.get('/project/:projectId', ctrl.getProjectUsage);

// ─── Write (merged into single definitions — no duplicates) ───────
// ✅ FIX 1: Routes were defined TWICE — removed duplicates, merged auditLog in.
// ✅ FIX 2: Bare function names (addUsage, deleteUsage) replaced with ctrl.addUsage etc.
//           Previously these were undefined variables — would throw ReferenceError at startup.

router.post(
  '/',
  [
    body('projectId').notEmpty(),
    body('materialId').notEmpty(),
    body('yearUsed').isInt({ min: 2000 }),
    body('quantity').isFloat({ min: 0 }),
  ],
  auditLog('CREATE', 'ProjectUsage'),
  ctrl.addUsage
);

router.put(
  '/:id',
  ctrl.updateUsage  // no audit on update in original — kept as-is; add auditLog here if needed
);

router.delete(
  '/:id',
  auditLog('DELETE', 'ProjectUsage'),
  ctrl.deleteUsage
);

module.exports = router;
