const mongoose = require('mongoose');

const contributionSchema = new mongoose.Schema(
  {
    amount: {
      type: Number,
      required: [true, 'Contribution amount is required'],
      min: [0.01, 'Contribution amount must be greater than zero'],
    },
    account: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Account',
      default: null,
    },
    date: {
      type: Date,
      default: Date.now,
    },
    note: {
      type: String,
      trim: true,
      default: '',
      maxlength: [200, 'Contribution note cannot exceed 200 characters'],
    },
  },
  { _id: true }
);

const goalSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Goal name is required'],
      trim: true,
      maxlength: [100, 'Goal name cannot exceed 100 characters'],
    },
    targetAmount: {
      type: Number,
      required: [true, 'Target savings amount is required'],
      min: [1, 'Target amount must be greater than zero'],
    },
    currentAmount: {
      type: Number,
      default: 0,
      min: [0, 'Saved amount cannot be negative'],
    },
    targetDate: {
      type: Date,
      default: null,
    },
    category: {
      type: String,
      enum: ['Emergency Fund', 'Travel', 'Gadget', 'Education', 'Home', 'Investment', 'Other'],
      default: 'Other',
    },
    notes: {
      type: String,
      trim: true,
      default: '',
      maxlength: [250, 'Notes cannot exceed 250 characters'],
    },
    status: {
      type: String,
      enum: ['active', 'completed'],
      default: 'active',
    },
    contributions: [contributionSchema],
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Goal', goalSchema);
