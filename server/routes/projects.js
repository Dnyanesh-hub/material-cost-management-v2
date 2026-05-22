const express  = require('express');
const router   = express.Router();
const { body } = require('express-validator');
const ctrl     = require('../controllers/projectController');
const { protect, authorize } = require('../middleware/auth');
const auditLog = require('../middleware/auditLog'); // ✅ FIX: was used but never imported

// ✅ protect applied ONCE for all routes below
router.use(protect);

// ─── Read ─────────────────────────────────────────────────────────
router.get('/',    ctrl.getProjects);
router.get('/:id', ctrl.getProject);
router.get('/:id/yearly-breakdown', ctrl.getYearlyBreakdown);

// ─── Write ────────────────────────────────────────────────────────
// ✅ FIX: Removed duplicate protect calls (router.use(protect) already covers these)

router.post(
  '/',
  authorize('superadmin', 'departmentadmin'),
  [
    body('name').notEmpty(),
    body('startYear').isInt({ min: 2000 }),
    body('endYear').isInt(),
    body('tenderAmount').isFloat({ min: 0 }),
  ],
  auditLog('CREATE', 'Project'),
  ctrl.createProject
);

router.put(
  '/:id',
  authorize('superadmin', 'departmentadmin'),
  auditLog('UPDATE', 'Project'),
  ctrl.updateProject
);

router.delete(
  '/:id',
  authorize('superadmin'),
  auditLog('DELETE', 'Project'),
  ctrl.deleteProject
);

module.exports = router;
