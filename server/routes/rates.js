const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const { body } = require('express-validator');
const ctrl = require('../controllers/rateController');
const { protect, authorize } = require('../middleware/auth');

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename: (req, file, cb) => cb(null, `csv-${Date.now()}${path.extname(file.originalname)}`),
});
const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'text/csv' || file.originalname.endsWith('.csv')) cb(null, true);
    else cb(new Error('Only CSV files allowed'));
  },
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
});

router.use(protect);

router.get('/', ctrl.getRates);
router.get('/trends/:materialId', ctrl.getMaterialTrend);
router.post(
  '/',
  authorize('superadmin', 'departmentadmin'),
  [body('materialId').notEmpty(), body('year').isInt({ min: 2000 }), body('rate').isFloat({ min: 0 })],
  ctrl.createRate
);
router.post('/upload-csv', authorize('superadmin', 'departmentadmin'), upload.single('csv'), ctrl.uploadCSV);
router.put('/:id', authorize('superadmin', 'departmentadmin'), ctrl.updateRate);
router.delete('/:id', authorize('superadmin', 'departmentadmin'), ctrl.deleteRate);

module.exports = router;
