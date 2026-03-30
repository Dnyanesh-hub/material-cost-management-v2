const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const ctrl = require('../controllers/materialController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);

router.get('/', ctrl.getMaterials);
router.get('/:id', ctrl.getMaterial);
router.post('/', authorize('superadmin', 'departmentadmin'), [body('name').notEmpty(), body('unit').notEmpty(), body('category').notEmpty()], ctrl.createMaterial);
router.put('/:id', authorize('superadmin', 'departmentadmin'), ctrl.updateMaterial);
router.delete('/:id', authorize('superadmin'), ctrl.deleteMaterial);

module.exports = router;
