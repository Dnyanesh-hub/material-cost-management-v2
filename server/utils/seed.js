require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const User = require('../models/User');
const Department = require('../models/Department');
const Material = require('../models/Material');
const MaterialRate = require('../models/MaterialRate');
const Project = require('../models/Project');

const connectDB = async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('MongoDB connected for seeding...');
};

const seed = async () => {
  await connectDB();

  // Clear collections
  await Promise.all([
    User.deleteMany({}),
    Department.deleteMany({}),
    Material.deleteMany({}),
    MaterialRate.deleteMany({}),
    Project.deleteMany({}),
  ]);

  console.log('Collections cleared...');

  // Departments
  const [pwdDept, irrigDept] = await Department.create([
    { name: 'Public Works Department', code: 'PWD', description: 'Handles public infrastructure' },
    { name: 'Irrigation Department', code: 'IRRIG', description: 'Water resource projects' },
    { name: 'Urban Development', code: 'UDEPT', description: 'Urban infrastructure' },
  ]);

  // Users
  const [superAdmin, deptAdmin, engineer] = await User.create([
    { name: 'Super Administrator', email: 'superadmin@gov.in', password: 'Admin@123', role: 'superadmin' },
    { name: 'PWD Admin', email: 'pwdadmin@gov.in', password: 'Admin@123', role: 'departmentadmin', departmentId: pwdDept._id },
    { name: 'Site Engineer', email: 'engineer@gov.in', password: 'Admin@123', role: 'engineer', departmentId: pwdDept._id },
  ]);

  // Materials
  const materials = await Material.create([
    { name: 'Cement (OPC 53 Grade)', unit: 'bag', category: 'Civil' },
    { name: 'Steel TMT Bar (Fe 500)', unit: 'ton', category: 'Structural' },
    { name: 'Coarse Aggregate (20mm)', unit: 'm3', category: 'Civil' },
    { name: 'Fine Aggregate (Sand)', unit: 'm3', category: 'Civil' },
    { name: 'Bricks (First Class)', unit: 'piece', category: 'Civil' },
    { name: 'Structural Steel', unit: 'ton', category: 'Structural' },
    { name: 'PVC Pipe (110mm)', unit: 'rmt', category: 'Plumbing' },
    { name: 'Paint (Exterior)', unit: 'liter', category: 'Finishing' },
  ]);

  // Year-wise rates for PWD department (2021-2024)
  const rateData = [];
  const baseRates = {
    [materials[0]._id]: 380, // Cement
    [materials[1]._id]: 58000, // Steel
    [materials[2]._id]: 950, // Coarse Aggregate
    [materials[3]._id]: 750, // Fine Aggregate
    [materials[4]._id]: 8, // Bricks
    [materials[5]._id]: 62000, // Structural Steel
    [materials[6]._id]: 320, // PVC Pipe
    [materials[7]._id]: 220, // Paint
  };

  const escalationFactors = { 2021: 1.0, 2022: 1.08, 2023: 1.15, 2024: 1.22 };

  for (const [matId, baseRate] of Object.entries(baseRates)) {
    for (const [year, factor] of Object.entries(escalationFactors)) {
      rateData.push({
        materialId: matId,
        year: parseInt(year),
        rate: Math.round(baseRate * factor),
        departmentId: pwdDept._id,
        uploadedBy: deptAdmin._id,
      });
      // Also for irrigation dept
      rateData.push({
        materialId: matId,
        year: parseInt(year),
        rate: Math.round(baseRate * factor * 1.03), // Slightly different rates
        departmentId: irrigDept._id,
        uploadedBy: superAdmin._id,
      });
    }
  }

  await MaterialRate.insertMany(rateData);

  // Projects
  await Project.create([
    {
      name: 'NH-44 Bridge Construction',
      departmentId: pwdDept._id,
      startYear: 2021,
      endYear: 2024,
      tenderAmount: 15000000,
      status: 'active',
      description: 'Construction of highway bridge at NH-44',
      createdBy: deptAdmin._id,
    },
    {
      name: 'District Road Widening Phase 1',
      departmentId: pwdDept._id,
      startYear: 2022,
      endYear: 2024,
      tenderAmount: 8500000,
      status: 'active',
      description: 'Road widening project for district connectivity',
      createdBy: deptAdmin._id,
    },
    {
      name: 'Canal Lining Project',
      departmentId: irrigDept._id,
      startYear: 2021,
      endYear: 2023,
      tenderAmount: 12000000,
      status: 'completed',
      description: 'Lining of major irrigation canals',
      createdBy: superAdmin._id,
    },
  ]);

  console.log('✅ Seed data inserted successfully!');
  console.log('\n🔐 Login Credentials:');
  console.log('  Super Admin: superadmin@gov.in / Admin@123');
  console.log('  Dept Admin:  pwdadmin@gov.in / Admin@123');
  console.log('  Engineer:    engineer@gov.in / Admin@123');

  process.exit(0);
};

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
