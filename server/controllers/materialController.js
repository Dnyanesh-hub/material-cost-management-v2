const { validationResult } = require('express-validator');
const Material = require('../models/Material');

// @desc    Create material
// @route   POST /api/materials
// @access  Private (superadmin, departmentadmin)
exports.createMaterial = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty())
      return res.status(400).json({ success: false, message: errors.array()[0].msg });

    const material = await Material.create(req.body);
    res.status(201).json({ success: true, data: material });
  } catch (err) {
    next(err);
  }
};

// @desc    Get all materials
// @route   GET /api/materials
// @access  Private
exports.getMaterials = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    const filter = {};
    if (req.query.search) filter.name = { $regex: req.query.search, $options: 'i' };
    if (req.query.category) filter.category = req.query.category;
    if (req.query.unit) filter.unit = req.query.unit;

    const [materials, total] = await Promise.all([
      Material.find(filter).skip(skip).limit(limit).sort('name'),
      Material.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: materials,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get single material
// @route   GET /api/materials/:id
// @access  Private
exports.getMaterial = async (req, res, next) => {
  try {
    const material = await Material.findById(req.params.id);
    if (!material) return res.status(404).json({ success: false, message: 'Material not found' });
    res.json({ success: true, data: material });
  } catch (err) {
    next(err);
  }
};

// @desc    Update material
// @route   PUT /api/materials/:id
// @access  Private (superadmin, departmentadmin)
exports.updateMaterial = async (req, res, next) => {
  try {
    const material = await Material.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!material) return res.status(404).json({ success: false, message: 'Material not found' });
    res.json({ success: true, data: material });
  } catch (err) {
    next(err);
  }
};

// @desc    Soft delete material
// @route   DELETE /api/materials/:id
// @access  Private (superadmin)
exports.deleteMaterial = async (req, res, next) => {
  try {
    const material = await Material.findByIdAndUpdate(
      req.params.id,
      { deletedAt: new Date(), isActive: false },
      { new: true }
    );
    if (!material) return res.status(404).json({ success: false, message: 'Material not found' });
    res.json({ success: true, message: 'Material deleted' });
  } catch (err) {
    next(err);
  }
};
