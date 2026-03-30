const { validationResult } = require('express-validator');
const csv = require('csv-parser');
const fs = require('fs');
const MaterialRate = require('../models/MaterialRate');
const Material = require('../models/Material');
const Department = require('../models/Department');

// @desc    Add material rate
// @route   POST /api/rates
// @access  Private (superadmin, departmentadmin)
exports.createRate = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty())
      return res.status(400).json({ success: false, message: errors.array()[0].msg });

    const { materialId, year, rate, departmentId } = req.body;

    // Department admins can only add rates for their department
    const targetDeptId =
      req.user.role === 'departmentadmin' ? req.user.departmentId._id : departmentId;

    const existing = await MaterialRate.findOne({ materialId, year, departmentId: targetDeptId });
    if (existing)
      return res.status(400).json({
        success: false,
        message: 'Rate already exists for this material, year, and department',
      });

    const newRate = await MaterialRate.create({
      materialId,
      year,
      rate,
      departmentId: targetDeptId,
      uploadedBy: req.user._id,
    });

    const populated = await newRate.populate([
      { path: 'materialId', select: 'name unit category' },
      { path: 'departmentId', select: 'name code' },
    ]);

    res.status(201).json({ success: true, data: populated });
  } catch (err) {
    next(err);
  }
};

// @desc    Upload rates via CSV
// @route   POST /api/rates/upload-csv
// @access  Private (superadmin, departmentadmin)
exports.uploadCSV = async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'No CSV file uploaded' });

    const departmentId =
      req.user.role === 'departmentadmin'
        ? req.user.departmentId._id
        : req.body.departmentId;

    const results = [];
    const errors = [];

    await new Promise((resolve) => {
      fs.createReadStream(req.file.path)
        .pipe(csv())
        .on('data', (row) => results.push(row))
        .on('end', resolve);
    });

    let inserted = 0;
    let skipped = 0;

    for (const row of results) {
      try {
        const material = await Material.findOne({ name: { $regex: row.material_name, $options: 'i' } });
        if (!material) { errors.push(`Material not found: ${row.material_name}`); skipped++; continue; }

        const existing = await MaterialRate.findOne({
          materialId: material._id,
          year: parseInt(row.year),
          departmentId,
        });

        if (existing) { skipped++; continue; }

        await MaterialRate.create({
          materialId: material._id,
          year: parseInt(row.year),
          rate: parseFloat(row.rate),
          departmentId,
          uploadedBy: req.user._id,
        });
        inserted++;
      } catch (e) {
        errors.push(`Row error: ${e.message}`);
        skipped++;
      }
    }

    fs.unlinkSync(req.file.path); // Clean up temp file

    res.json({
      success: true,
      message: `CSV processed: ${inserted} inserted, ${skipped} skipped`,
      errors: errors.slice(0, 10), // Return first 10 errors
    });
  } catch (err) {
    if (req.file?.path && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    next(err);
  }
};

// @desc    Get rates with filters
// @route   GET /api/rates
// @access  Private
exports.getRates = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    const filter = {};
    if (req.query.year) filter.year = parseInt(req.query.year);
    if (req.query.materialId) filter.materialId = req.query.materialId;
    if (req.query.departmentId) filter.departmentId = req.query.departmentId;
    if (req.user.role === 'departmentadmin') filter.departmentId = req.user.departmentId._id;

    const [rates, total] = await Promise.all([
      MaterialRate.find(filter)
        .populate('materialId', 'name unit category')
        .populate('departmentId', 'name code')
        .skip(skip)
        .limit(limit)
        .sort('-year'),
      MaterialRate.countDocuments(filter),
    ]);

    res.json({ success: true, data: rates, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (err) {
    next(err);
  }
};

// @desc    Update rate
// @route   PUT /api/rates/:id
// @access  Private (superadmin, departmentadmin)
exports.updateRate = async (req, res, next) => {
  try {
    const rate = await MaterialRate.findByIdAndUpdate(req.params.id, { rate: req.body.rate }, { new: true, runValidators: true });
    if (!rate) return res.status(404).json({ success: false, message: 'Rate not found' });
    res.json({ success: true, data: rate });
  } catch (err) {
    next(err);
  }
};

// @desc    Soft delete rate
// @route   DELETE /api/rates/:id
// @access  Private (superadmin, departmentadmin)
exports.deleteRate = async (req, res, next) => {
  try {
    const rate = await MaterialRate.findByIdAndUpdate(req.params.id, { deletedAt: new Date() }, { new: true });
    if (!rate) return res.status(404).json({ success: false, message: 'Rate not found' });
    res.json({ success: true, message: 'Rate deleted' });
  } catch (err) {
    next(err);
  }
};

// @desc    Get rate trends for a material across years
// @route   GET /api/rates/trends/:materialId
// @access  Private
exports.getMaterialTrend = async (req, res, next) => {
  try {
    const filter = { materialId: req.params.materialId };
    if (req.query.departmentId) filter.departmentId = req.query.departmentId;

    const rates = await MaterialRate.find(filter)
      .populate('departmentId', 'name code')
      .sort('year');

    res.json({ success: true, data: rates });
  } catch (err) {
    next(err);
  }
};
