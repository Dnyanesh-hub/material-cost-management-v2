const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const ctrl = require('../controllers/projectController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);

router.get('/', ctrl.getProjects);
router.get('/:id', ctrl.getProject);
router.get('/:id/yearly-breakdown', ctrl.getYearlyBreakdown);
router.post('/', authorize('superadmin', 'departmentadmin'), [body('name').notEmpty(), body('startYear').isInt({ min: 2000 }), body('endYear').isInt(), body('tenderAmount').isFloat({ min: 0 })], ctrl.createProject);
router.put('/:id', authorize('superadmin', 'departmentadmin'), ctrl.updateProject);
router.delete('/:id', authorize('superadmin'), ctrl.deleteProject);

module.exports = router;
