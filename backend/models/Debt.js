const mongoose = require('mongoose');

const debtPaymentSchema = new mongoose.Schema(
  {
    amount: {
      type: Number,
      required: [true, 'Payment amount is required'],
      min: [0.01, 'Payment amount must be greater than zero'],
    },
    date: {
      type: Date,
      default: Date.now,
    },
    account: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Account',
      default: null,
    },
    note: {
      type: String,
      trim: true,
      default: '',
      maxlength: [200, 'Payment note cannot exceed 200 characters'],
    },
  },
  { _id: true }
);

const debtSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
      index: true,
    },
    type: {
      type: String,
      enum: {
        values: ['Lent', 'Borrowed'],
        message: '{VALUE} is not a valid debt type (must be Lent or Borrowed)',
      },
      required: [true, 'Debt type is required'],
      default: 'Lent',
      index: true,
    },
    personName: {
      type: String,
      required: [true, 'Please provide the person or institution name'],
      trim: true,
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },
    contactInfo: {
      type: String,
      trim: true,
      default: '',
      maxlength: [120, 'Contact info cannot exceed 120 characters'],
    },
    amount: {
      type: Number,
      required: [true, 'Please enter the total amount'],
      min: [0.01, 'Amount must be greater than zero'],
    },
    paidAmount: {
      type: Number,
      default: 0,
      min: [0, 'Paid amount cannot be negative'],
    },
    account: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Account',
      default: null,
    },
    date: {
      type: Date,
      required: [true, 'Transaction date is required'],
      default: Date.now,
    },
    dueDate: {
      type: Date,
      default: null,
      index: true,
    },
    status: {
      type: String,
      enum: ['Pending', 'Partial', 'Settled'],
      default: 'Pending',
      index: true,
    },
    note: {
      type: String,
      trim: true,
      default: '',
      maxlength: [500, 'Note cannot exceed 500 characters'],
    },
    payments: [debtPaymentSchema],
  },
  {
    timestamps: true,
  }
);

debtSchema.index({ user: 1, type: 1, status: 1 });
debtSchema.index({ user: 1, dueDate: 1 });

module.exports = mongoose.model('Debt', debtSchema);
