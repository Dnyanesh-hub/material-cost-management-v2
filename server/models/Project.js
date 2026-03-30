const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Project name is required'],
      trim: true,
    },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      required: [true, 'Department is required'],
    },
    startYear: {
      type: Number,
      required: [true, 'Start year is required'],
      min: 2000,
    },
    endYear: {
      type: Number,
      required: [true, 'End year is required'],
    },
    tenderAmount: {
      type: Number,
      required: [true, 'Tender amount is required'],
      min: [0, 'Tender amount cannot be negative'],
    },
    description: { type: String, trim: true },
    status: {
      type: String,
      enum: ['active', 'completed', 'suspended'],
      default: 'active',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    isActive: { type: Boolean, default: true },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

projectSchema.pre(/^find/, function (next) {
  this.find({ deletedAt: null });
  next();
});

// Validate endYear >= startYear
projectSchema.pre('save', function (next) {
  if (this.endYear < this.startYear) {
    return next(new Error('End year must be greater than or equal to start year'));
  }
  next();
});

module.exports = mongoose.model('Project', projectSchema);
