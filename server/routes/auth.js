// server/routes/auth.js
const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const { register, login, getMe, getUsers, deleteUser } = require('../controllers/authController');
const { protect, authorize } = require('../middleware/auth');

router.post('/login', [body('email').isEmail(), body('password').notEmpty()], login);
router.post(
  '/register',
  protect,
  authorize('superadmin', 'departmentadmin'),
  [body('name').notEmpty(), body('email').isEmail(), body('password').isLength({ min: 6 })],
  register
);
router.get('/me', protect, getMe);
router.get('/users', protect, authorize('superadmin', 'departmentadmin'), getUsers);
router.delete('/users/:id', protect, authorize('superadmin'), deleteUser);

module.exports = router;
