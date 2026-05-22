const express  = require('express');
const router   = express.Router();
const { body } = require('express-validator');
const { register, login, getMe, getUsers, deleteUser } = require('../controllers/authController');
const { protect, authorize } = require('../middleware/auth');
const AuditLog = require('../models/AuditLog'); // ✅ FIX: was missing, caused ReferenceError on GET /logs

// ─── Public ──────────────────────────────────────────────────────
router.post(
  '/login',
  [body('email').isEmail(), body('password').notEmpty()],
  login
);

// ─── Protected ───────────────────────────────────────────────────
router.post(
  '/register',
  protect,
  authorize('superadmin', 'departmentadmin'),
  [
    body('name').notEmpty(),
    body('email').isEmail(),
    body('password').isLength({ min: 6 }),
  ],
  register
);

router.get('/me',    protect, getMe);

router.get('/users', protect, authorize('superadmin', 'departmentadmin'), getUsers);

router.delete('/users/:id', protect, authorize('superadmin'), deleteUser);

// ✅ FIX: AuditLog is now imported above
router.get(
  '/logs',
  protect,
  authorize('superadmin'),
  async (req, res, next) => {
    try {
      const logs = await AuditLog
        .find()
        .sort({ createdAt: -1 })                    // newest first
        .populate('userId', 'name email role')       // show who did it
        .lean();

      res.json({ success: true, data: logs, total: logs.length });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
