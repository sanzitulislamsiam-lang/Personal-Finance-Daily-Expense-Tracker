const mongoose = require('mongoose');

const participantSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Participant name is required'],
      trim: true,
      maxlength: [80, 'Participant name cannot exceed 80 characters'],
    },
    contactInfo: {
      type: String,
      trim: true,
      default: '',
      maxlength: [120, 'Contact info cannot exceed 120 characters'],
    },
    isOwner: {
      type: Boolean,
      default: false,
    },
    shareAmount: {
      type: Number,
      required: true,
      min: [0, 'Share amount cannot be negative'],
    },
    percentage: {
      type: Number,
      default: 0,
      min: [0, 'Percentage cannot be negative'],
      max: [100, 'Percentage cannot exceed 100'],
    },
    paidAmount: {
      type: Number,
      default: 0,
      min: [0, 'Paid amount cannot be negative'],
    },
    status: {
      type: String,
      enum: ['Pending', 'Partial', 'Settled'],
      default: 'Pending',
    },
    settledAt: {
      type: Date,
      default: null,
    },
  },
  { _id: true }
);

const splitBillSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Please provide a bill title'],
      trim: true,
      maxlength: [120, 'Title cannot exceed 120 characters'],
    },
    totalAmount: {
      type: Number,
      required: [true, 'Please enter the total bill amount'],
      min: [0.01, 'Total amount must be greater than zero'],
    },
    currency: {
      type: String,
      enum: ['BDT', 'USD'],
      default: 'BDT',
    },
    splitMethod: {
      type: String,
      enum: {
        values: ['Equal', 'Exact', 'Percentage'],
        message: '{VALUE} is not a valid split method',
      },
      default: 'Equal',
    },
    paidBy: {
      type: String,
      trim: true,
      default: 'Me',
      maxlength: [80, 'Payer name cannot exceed 80 characters'],
    },
    account: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Account',
      default: null,
    },
    category: {
      type: String,
      trim: true,
      default: 'Shared Expense',
      maxlength: [60, 'Category cannot exceed 60 characters'],
    },
    date: {
      type: Date,
      default: Date.now,
      index: true,
    },
    dueDate: {
      type: Date,
      default: null,
    },
    note: {
      type: String,
      trim: true,
      default: '',
      maxlength: [500, 'Note cannot exceed 500 characters'],
    },
    participants: {
      type: [participantSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length >= 1,
        message: 'At least one participant is required',
      },
    },
    status: {
      type: String,
      enum: ['Pending', 'Partial', 'Settled'],
      default: 'Pending',
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

splitBillSchema.index({ user: 1, status: 1, date: -1 });

module.exports = mongoose.model('SplitBill', splitBillSchema);
