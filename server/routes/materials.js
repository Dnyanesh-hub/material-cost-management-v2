const express  = require('express');
const router   = express.Router();
const { body } = require('express-validator');
const ctrl     = require('../controllers/materialController');
const { protect, authorize } = require('../middleware/auth');
const auditLog = require('../middleware/auditLog'); // ✅ already imported correctly

// ✅ protect applied ONCE for all routes below — no need to repeat it per-route
router.use(protect);

// ─── Read (no audit needed for reads) ────────────────────────────
router.get('/',    ctrl.getMaterials);
router.get('/:id', ctrl.getMaterial);

// ─── Write (merged into single definitions — no duplicates) ──────
// ✅ FIX: Previously these were defined TWICE (once without auditLog, once with).
//         Express only matches the FIRST definition, so audit never fired.
//         Solution: merge auditLog into the single route definition.

router.post(
  '/',
  authorize('superadmin', 'departmentadmin'),
  [
    body('name').notEmpty(),
    body('unit').notEmpty(),
    body('category').notEmpty(),
  ],
  auditLog('CREATE', 'Material'),   // ✅ logs after controller responds
  ctrl.createMaterial
);

router.put(
  '/:id',
  authorize('superadmin', 'departmentadmin'),
  auditLog('UPDATE', 'Material'),
  ctrl.updateMaterial
);

router.delete(
  '/:id',
  authorize('superadmin'),
  auditLog('DELETE', 'Material'),
  ctrl.deleteMaterial
);

module.exports = router;
