const { validationResult } = require('express-validator');
const ProjectMaterialUsage = require('../models/ProjectMaterialUsage');
const MaterialRate = require('../models/MaterialRate');
const Project = require('../models/Project');

// =============================================
// CORE COST CALCULATION LOGIC
// 1. Find the material rate for (materialId, yearUsed, departmentId)
// 2. totalCost = quantity × rate
// 3. Store calculatedRate and totalCost for audit trail
// =============================================
const calculateCost = async (materialId, yearUsed, quantity, departmentId) => {
  const rateDoc = await MaterialRate.findOne({ materialId, year: yearUsed, departmentId });
  if (!rateDoc) {
    throw new Error(`No rate found for material in year ${yearUsed} for this department`);
  }
  const calculatedRate = rateDoc.rate;
  const totalCost = quantity * calculatedRate;
  return { calculatedRate, totalCost };
};

// @desc    Add material usage to project
// @route   POST /api/usage
// @access  Private
exports.addUsage = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty())
      return res.status(400).json({ success: false, message: errors.array()[0].msg });

    const { projectId, materialId, yearUsed, quantity, remarks } = req.body;

    // Fetch the project to get departmentId
    const project = await Project.findById(projectId);
    if (!project) return res.status(404).json({ success: false, message: 'Project not found' });

    // Authorization: engineer must belong to same department
    if (req.user.role === 'engineer') {
      if (String(req.user.departmentId?._id) !== String(project.departmentId)) {
        return res.status(403).json({ success: false, message: 'Not authorized for this project' });
      }
    }

    // Validate yearUsed is within project duration
    if (yearUsed < project.startYear || yearUsed > project.endYear) {
      return res.status(400).json({
        success: false,
        message: `Year ${yearUsed} is outside project duration (${project.startYear}–${project.endYear})`,
      });
    }

    // Core calculation
    const { calculatedRate, totalCost } = await calculateCost(
      materialId,
      yearUsed,
      quantity,
      project.departmentId
    );

    const usage = await ProjectMaterialUsage.create({
      projectId,
      materialId,
      yearUsed,
      quantity,
      calculatedRate,
      totalCost,
      remarks,
      addedBy: req.user._id,
    });

    const populated = await usage.populate([
      { path: 'materialId', select: 'name unit category' },
      { path: 'projectId', select: 'name tenderAmount' },
    ]);

    res.status(201).json({ success: true, data: populated });
  } catch (err) {
    next(err);
  }
};

// @desc    Get usage for a project (cost sheet)
// @route   GET /api/usage/project/:projectId
// @access  Private
exports.getProjectUsage = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    const filter = { projectId: req.params.projectId };
    if (req.query.year) filter.yearUsed = parseInt(req.query.year);
    if (req.query.materialId) filter.materialId = req.query.materialId;

    const [usage, total] = await Promise.all([
      ProjectMaterialUsage.find(filter)
        .populate('materialId', 'name unit category')
        .populate('addedBy', 'name')
        .skip(skip)
        .limit(limit)
        .sort('-createdAt'),
      ProjectMaterialUsage.countDocuments(filter),
    ]);

    // Calculate totals for this project
    const totals = await ProjectMaterialUsage.aggregate([
      { $match: { projectId: require('mongoose').Types.ObjectId.createFromHexString(req.params.projectId), deletedAt: null } },
      {
        $group: {
          _id: null,
          grandTotal: { $sum: '$totalCost' },
        },
      },
    ]);

    res.json({
      success: true,
      data: usage,
      totals: totals[0] || { grandTotal: 0 },
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Update usage entry
// @route   PUT /api/usage/:id
// @access  Private
exports.updateUsage = async (req, res, next) => {
  try {
    const existing = await ProjectMaterialUsage.findById(req.params.id).populate('projectId');
    if (!existing) return res.status(404).json({ success: false, message: 'Entry not found' });

    const quantity = req.body.quantity || existing.quantity;

    // Recalculate cost if quantity changed
    let calculatedRate = existing.calculatedRate;
    let totalCost = existing.totalCost;

    if (req.body.quantity && req.body.quantity !== existing.quantity) {
      const result = await calculateCost(
        existing.materialId,
        existing.yearUsed,
        quantity,
        existing.projectId.departmentId
      );
      calculatedRate = result.calculatedRate;
      totalCost = result.totalCost;
    }

    const updated = await ProjectMaterialUsage.findByIdAndUpdate(
      req.params.id,
      { quantity, calculatedRate, totalCost, remarks: req.body.remarks },
      { new: true }
    ).populate('materialId', 'name unit');

    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
};

// @desc    Soft delete usage entry
// @route   DELETE /api/usage/:id
// @access  Private
exports.deleteUsage = async (req, res, next) => {
  try {
    const usage = await ProjectMaterialUsage.findByIdAndUpdate(
      req.params.id,
      { deletedAt: new Date() },
      { new: true }
    );
    if (!usage) return res.status(404).json({ success: false, message: 'Entry not found' });
    res.json({ success: true, message: 'Entry deleted' });
  } catch (err) {
    next(err);
  }
};
