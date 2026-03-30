const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const ctrl = require('../controllers/usageController');
const { protect } = require('../middleware/auth');

router.use(protect);

router.get('/project/:projectId', ctrl.getProjectUsage);
router.post('/', [body('projectId').notEmpty(), body('materialId').notEmpty(), body('yearUsed').isInt({ min: 2000 }), body('quantity').isFloat({ min: 0 })], ctrl.addUsage);
router.put('/:id', ctrl.updateUsage);
router.delete('/:id', ctrl.deleteUsage);

module.exports = router;
