const jwt = require('jsonwebtoken');
const { validationResult } = require('express-validator');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog'); // ✅ FIX: was missing, caused ReferenceError on login

const generateToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRE || '7d' });

// @desc    Register user
// @route   POST /api/auth/register
// @access  Private (superadmin, departmentadmin)
exports.register = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty())
      return res.status(400).json({ success: false, message: errors.array()[0].msg });

    const { name, email, password, role, departmentId } = req.body;

    // Department admins can only create engineers in their department
    if (req.user.role === 'departmentadmin') {
      if (role !== 'engineer')
        return res.status(403).json({ success: false, message: 'Department admin can only create engineers' });
      if (String(departmentId) !== String(req.user.departmentId._id))
        return res.status(403).json({ success: false, message: 'Can only create users in your department' });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser)
      return res.status(400).json({ success: false, message: 'Email already registered' });

    const user = await User.create({ name, email, password, role, departmentId });

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      data: { _id: user._id, name: user.name, email: user.email, role: user.role },
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
exports.login = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty())
      return res.status(400).json({ success: false, message: errors.array()[0].msg });

    const { email, password } = req.body;

    const user = await User.findOne({ email }).select('+password').populate('departmentId', 'name code');

    if (!user || !(await user.matchPassword(password)))
      return res.status(401).json({ success: false, message: 'Invalid email or password' });

    if (!user.isActive)
      return res.status(401).json({ success: false, message: 'Account is deactivated' });

    const token = generateToken(user._id);

    // ✅ CORRECT: AuditLog is now imported above, so this works
    setImmediate(() => {
      AuditLog.addLog({
        userId:    user._id,
        action:    'LOGIN',
        entity:    'Auth',
        ipAddress: req.ip,
        details: {
          email:     user.email,
          role:      user.role,
          userAgent: req.headers['user-agent']?.slice(0, 100),
        },
      });
    });

    res.json({
      success: true,
      token,
      data: {
        _id:        user._id,
        name:       user.name,
        email:      user.email,
        role:       user.role,
        department: user.departmentId,
      },
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get current logged-in user
// @route   GET /api/auth/me
// @access  Private
exports.getMe = async (req, res) => {
  res.json({ success: true, data: req.user });
};

// @desc    Get all users
// @route   GET /api/auth/users
// @access  Private (superadmin, departmentadmin)
exports.getUsers = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role === 'departmentadmin') {
      filter.departmentId = req.user.departmentId._id;
    }

    const page  = parseInt(req.query.page)  || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip  = (page - 1) * limit;

    const [users, total] = await Promise.all([
      User.find(filter)
        .populate('departmentId', 'name code')
        .skip(skip)
        .limit(limit)
        .sort('-createdAt'),
      User.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: users,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Soft delete user
// @route   DELETE /api/auth/users/:id
// @access  Private (superadmin)
exports.deleteUser = async (req, res, next) => {
  try {
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { deletedAt: new Date(), isActive: false },
      { new: true }
    );
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    res.json({ success: true, message: 'User deleted successfully' });
  } catch (err) {
    next(err);
  }
};
