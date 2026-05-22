const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const { body } = require('express-validator');
const ctrl = require('../controllers/rateController');
const { protect, authorize } = require('../middleware/auth');
const auditLog = require('../middleware/auditLog'); // ✅ ADDED — was missing

// ── Multer config ─────────────────────────────────────────────────
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, 'uploads/'),
  filename: (req, file, cb) =>
    cb(null, `csv-${Date.now()}${path.extname(file.originalname)}`),
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'text/csv' || file.originalname.endsWith('.csv'))
      cb(null, true);
    else cb(new Error('Only CSV files allowed'));
  },
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
});

router.use(protect); // ✅ covers all routes below

// ── READ ──────────────────────────────────────────────────────────
router.get('/', ctrl.getRates);
router.get('/trends/:materialId', ctrl.getMaterialTrend);

// ── WRITE (single definition each, auditLog merged in) ───────────
// FIX: duplicate routes removed; authorize(...) replaced with actual roles;
//      auditLog merged into one chain; ctrl. prefix used on handler

router.post(
  '/',
  authorize('superadmin', 'departmentadmin'), // ✅ FIX: was authorize(...)
  [
    body('materialId').notEmpty().withMessage('Material ID is required'),
    body('year').isInt({ min: 2000 }).withMessage('Valid year required'),
    body('rate').isFloat({ min: 0 }).withMessage('Rate must be non-negative'),
  ],
  auditLog('CREATE', 'MaterialRate'),
  ctrl.createRate // ✅ FIX: was bare `createRate` (undefined)
);

// FIX: /upload-csv must come BEFORE /:id to avoid Express matching 'upload-csv' as an id
router.post(
  '/upload-csv',
  authorize('superadmin', 'departmentadmin'), // ✅ FIX: was authorize(...)
  upload.single('csv'),
  auditLog('UPLOAD', 'MaterialRate'),
  ctrl.uploadCSV // ✅ FIX: was bare `uploadCSV` (undefined)
);

router.put(
  '/:id',
  authorize('superadmin', 'departmentadmin'), // ✅ FIX: was authorize(...)
  auditLog('UPDATE', 'MaterialRate'),
  ctrl.updateRate // ✅ FIX: was bare `updateRate` (undefined)
);

router.delete(
  '/:id',
  authorize('superadmin', 'departmentadmin'), // ✅ FIX: was authorize(...)
  auditLog('DELETE', 'MaterialRate'),
  ctrl.deleteRate // ✅ FIX: was bare `deleteRate` (undefined)
);

module.exports = router;