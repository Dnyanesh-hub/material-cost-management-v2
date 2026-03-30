const { validationResult } = require('express-validator');
const Project = require('../models/Project');
const ProjectMaterialUsage = require('../models/ProjectMaterialUsage');

// @desc    Create project
// @route   POST /api/projects
// @access  Private (superadmin, departmentadmin)
exports.createProject = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty())
      return res.status(400).json({ success: false, message: errors.array()[0].msg });

    const departmentId =
      req.user.role === 'departmentadmin' ? req.user.departmentId._id : req.body.departmentId;

    const project = await Project.create({ ...req.body, departmentId, createdBy: req.user._id });
    res.status(201).json({ success: true, data: project });
  } catch (err) {
    next(err);
  }
};

// @desc    Get all projects
// @route   GET /api/projects
// @access  Private
exports.getProjects = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role === 'departmentadmin' || req.user.role === 'engineer') {
      filter.departmentId = req.user.departmentId?._id;
    }
    if (req.query.departmentId) filter.departmentId = req.query.departmentId;
    if (req.query.status) filter.status = req.query.status;
    if (req.query.search) filter.name = { $regex: req.query.search, $options: 'i' };

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const [projects, total] = await Promise.all([
      Project.find(filter)
        .populate('departmentId', 'name code')
        .populate('createdBy', 'name email')
        .skip(skip)
        .limit(limit)
        .sort('-createdAt'),
      Project.countDocuments(filter),
    ]);

    res.json({ success: true, data: projects, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (err) {
    next(err);
  }
};

// @desc    Get single project with cost summary
// @route   GET /api/projects/:id
// @access  Private
exports.getProject = async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.id)
      .populate('departmentId', 'name code')
      .populate('createdBy', 'name email');

    if (!project) return res.status(404).json({ success: false, message: 'Project not found' });

    // Aggregate actual cost
    const costAgg = await ProjectMaterialUsage.aggregate([
      { $match: { projectId: project._id, deletedAt: null } },
      { $group: { _id: null, totalActualCost: { $sum: '$totalCost' } } },
    ]);

    const totalActualCost = costAgg[0]?.totalActualCost || 0;
    const escalation = totalActualCost - project.tenderAmount;
    const escalationPercent = project.tenderAmount
      ? ((escalation / project.tenderAmount) * 100).toFixed(2)
      : 0;

    res.json({
      success: true,
      data: {
        ...project.toObject(),
        totalActualCost,
        escalation,
        escalationPercent,
      },
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Update project
// @route   PUT /api/projects/:id
// @access  Private (superadmin, departmentadmin)
exports.updateProject = async (req, res, next) => {
  try {
    const project = await Project.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!project) return res.status(404).json({ success: false, message: 'Project not found' });
    res.json({ success: true, data: project });
  } catch (err) {
    next(err);
  }
};

// @desc    Soft delete project
// @route   DELETE /api/projects/:id
// @access  Private (superadmin)
exports.deleteProject = async (req, res, next) => {
  try {
    const project = await Project.findByIdAndUpdate(req.params.id, { deletedAt: new Date() }, { new: true });
    if (!project) return res.status(404).json({ success: false, message: 'Project not found' });
    res.json({ success: true, message: 'Project deleted' });
  } catch (err) {
    next(err);
  }
};

// @desc    Get year-wise cost breakdown for a project
// @route   GET /api/projects/:id/yearly-breakdown
// @access  Private
exports.getYearlyBreakdown = async (req, res, next) => {
  try {
    const breakdown = await ProjectMaterialUsage.aggregate([
      { $match: { projectId: require('mongoose').Types.ObjectId.createFromHexString(req.params.id), deletedAt: null } },
      {
        $group: {
          _id: '$yearUsed',
          totalCost: { $sum: '$totalCost' },
          itemCount: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    res.json({ success: true, data: breakdown });
  } catch (err) {
    next(err);
  }
};
