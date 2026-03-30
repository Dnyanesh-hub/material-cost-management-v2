const Project = require('../models/Project');
const ProjectMaterialUsage = require('../models/ProjectMaterialUsage');
const Material = require('../models/Material');
const MaterialRate = require('../models/MaterialRate');
const Department = require('../models/Department');
const mongoose = require('mongoose');

// @desc    Dashboard summary stats
// @route   GET /api/analytics/summary
// @access  Private
exports.getSummary = async (req, res, next) => {
  try {
    const deptFilter = {};
    if (req.user.role !== 'superadmin' && req.user.departmentId) {
      deptFilter.departmentId = req.user.departmentId._id;
    }

    const [totalProjects, activeProjects, totalMaterials, totalDepts] = await Promise.all([
      Project.countDocuments(deptFilter),
      Project.countDocuments({ ...deptFilter, status: 'active' }),
      Material.countDocuments(),
      Department.countDocuments(),
    ]);

    // Total expenditure across all projects
    const matchFilter = deptFilter.departmentId
      ? [
          {
            $lookup: {
              from: 'projects',
              localField: 'projectId',
              foreignField: '_id',
              as: 'project',
            },
          },
          { $unwind: '$project' },
          { $match: { 'project.departmentId': deptFilter.departmentId, deletedAt: null } },
        ]
      : [{ $match: { deletedAt: null } }];

    const expendAgg = await ProjectMaterialUsage.aggregate([
      ...matchFilter,
      { $group: { _id: null, totalExpenditure: { $sum: '$totalCost' } } },
    ]);

    // Total tender vs actual
    const projectsData = await Project.find(deptFilter);
    const totalTender = projectsData.reduce((sum, p) => sum + p.tenderAmount, 0);
    const totalActual = expendAgg[0]?.totalExpenditure || 0;

    res.json({
      success: true,
      data: {
        totalProjects,
        activeProjects,
        totalMaterials,
        totalDepts,
        totalTender,
        totalActual,
        escalation: totalActual - totalTender,
        escalationPercent: totalTender ? (((totalActual - totalTender) / totalTender) * 100).toFixed(2) : 0,
      },
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Year-wise expenditure across all projects
// @route   GET /api/analytics/yearly-expenditure
// @access  Private
exports.getYearlyExpenditure = async (req, res, next) => {
  try {
    const data = await ProjectMaterialUsage.aggregate([
      { $match: { deletedAt: null } },
      {
        $group: {
          _id: '$yearUsed',
          totalCost: { $sum: '$totalCost' },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
      { $project: { year: '$_id', totalCost: 1, count: 1, _id: 0 } },
    ]);

    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

// @desc    Department-wise expenditure
// @route   GET /api/analytics/dept-expenditure
// @access  Private (superadmin)
exports.getDeptExpenditure = async (req, res, next) => {
  try {
    const data = await ProjectMaterialUsage.aggregate([
      { $match: { deletedAt: null } },
      {
        $lookup: {
          from: 'projects',
          localField: 'projectId',
          foreignField: '_id',
          as: 'project',
        },
      },
      { $unwind: '$project' },
      {
        $lookup: {
          from: 'departments',
          localField: 'project.departmentId',
          foreignField: '_id',
          as: 'dept',
        },
      },
      { $unwind: '$dept' },
      {
        $group: {
          _id: '$dept._id',
          name: { $first: '$dept.name' },
          code: { $first: '$dept.code' },
          totalCost: { $sum: '$totalCost' },
        },
      },
      { $sort: { totalCost: -1 } },
    ]);

    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

// @desc    Material price trend
// @route   GET /api/analytics/material-trend
// @access  Private
exports.getMaterialTrend = async (req, res, next) => {
  try {
    const materialIds = req.query.materialIds?.split(',') || [];
    const filter = materialIds.length ? { materialId: { $in: materialIds.map(id => mongoose.Types.ObjectId.createFromHexString(id)) } } : {};

    const rates = await MaterialRate.aggregate([
      { $match: { ...filter, deletedAt: null } },
      {
        $lookup: {
          from: 'materials',
          localField: 'materialId',
          foreignField: '_id',
          as: 'material',
        },
      },
      { $unwind: '$material' },
      {
        $group: {
          _id: { materialId: '$materialId', year: '$year' },
          name: { $first: '$material.name' },
          unit: { $first: '$material.unit' },
          avgRate: { $avg: '$rate' },
        },
      },
      { $sort: { '_id.year': 1 } },
    ]);

    // Transform for chart: group by material
    const trendMap = {};
    rates.forEach(({ _id, name, unit, avgRate }) => {
      const key = String(_id.materialId);
      if (!trendMap[key]) trendMap[key] = { name, unit, data: [] };
      trendMap[key].data.push({ year: _id.year, rate: avgRate });
    });

    res.json({ success: true, data: Object.values(trendMap) });
  } catch (err) {
    next(err);
  }
};

// @desc    Escalation comparison across projects
// @route   GET /api/analytics/escalation
// @access  Private
exports.getEscalation = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role !== 'superadmin' && req.user.departmentId) {
      filter.departmentId = req.user.departmentId._id;
    }

    const projects = await Project.find(filter).populate('departmentId', 'name code');

    const result = await Promise.all(
      projects.map(async (p) => {
        const agg = await ProjectMaterialUsage.aggregate([
          { $match: { projectId: p._id, deletedAt: null } },
          { $group: { _id: null, actualCost: { $sum: '$totalCost' } } },
        ]);
        const actualCost = agg[0]?.actualCost || 0;
        const escalation = actualCost - p.tenderAmount;
        return {
          projectId: p._id,
          name: p.name,
          department: p.departmentId?.name,
          tenderAmount: p.tenderAmount,
          actualCost,
          escalation,
          escalationPercent: p.tenderAmount ? ((escalation / p.tenderAmount) * 100).toFixed(2) : 0,
        };
      })
    );

    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};
