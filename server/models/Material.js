const mongoose = require('mongoose');

const materialSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Material name is required'],
      trim: true,
      unique: true,
    },
    unit: {
      type: String,
      required: [true, 'Unit is required'],
      enum: ['kg', 'ton', 'bag', 'm3', 'liter', 'piece', 'sqm', 'rmt', 'quintal'],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: ['Civil', 'Electrical', 'Mechanical', 'Plumbing', 'Finishing', 'Structural', 'Other'],
    },
    description: { type: String, trim: true },
    isActive: { type: Boolean, default: true },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

materialSchema.pre(/^find/, function (next) {
  this.find({ deletedAt: null });
  next();
});

module.exports = mongoose.model('Material', materialSchema);
