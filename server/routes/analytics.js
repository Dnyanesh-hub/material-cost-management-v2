const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/analyticsController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);

router.get('/summary', ctrl.getSummary);
router.get('/yearly-expenditure', ctrl.getYearlyExpenditure);
router.get('/dept-expenditure', authorize('superadmin'), ctrl.getDeptExpenditure);
router.get('/material-trend', ctrl.getMaterialTrend);
router.get('/escalation', ctrl.getEscalation);

module.exports = router;
