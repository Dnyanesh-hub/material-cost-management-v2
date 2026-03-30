const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const ctrl = require('../controllers/departmentController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);

router.get('/', ctrl.getDepartments);
router.get('/:id', ctrl.getDepartment);
router.post('/', authorize('superadmin'), [body('name').notEmpty(), body('code').notEmpty()], ctrl.createDepartment);
router.put('/:id', authorize('superadmin'), ctrl.updateDepartment);
router.delete('/:id', authorize('superadmin'), ctrl.deleteDepartment);

module.exports = router;
