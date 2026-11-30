const mongoose = require('mongoose');

const recurringTransactionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Please provide a schedule title (e.g., Netflix, House Rent, Salary)'],
      trim: true,
      maxlength: [100, 'Title cannot exceed 100 characters'],
    },
    type: {
      type: String,
      enum: {
        values: ['Expense', 'Income'],
        message: '{VALUE} is not a valid transaction type',
      },
      required: [true, 'Type is required (Expense or Income)'],
      default: 'Expense',
      index: true,
    },
    amount: {
      type: Number,
      required: [true, 'Please enter a recurring amount'],
      min: [0.01, 'Amount must be greater than zero'],
    },
    account: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Account',
      required: [true, 'Please select a payment/deposit account'],
      index: true,
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Please select a category'],
    },
    frequency: {
      type: String,
      enum: {
        values: ['Daily', 'Weekly', 'Monthly', 'Yearly'],
        message: '{VALUE} is not a valid frequency',
      },
      required: [true, 'Frequency is required'],
      default: 'Monthly',
      index: true,
    },
    startDate: {
      type: Date,
      required: [true, 'Start date is required'],
      default: Date.now,
    },
    nextDueDate: {
      type: Date,
      required: [true, 'Next due date is required'],
      index: true,
    },
    endDate: {
      type: Date,
      default: null,
    },
    autoProcess: {
      type: Boolean,
      default: true,
      description: 'Whether background scheduler auto-executes this on due date',
    },
    status: {
      type: String,
      enum: ['Active', 'Paused', 'Completed'],
      default: 'Active',
      index: true,
    },
    note: {
      type: String,
      trim: true,
      default: '',
      maxlength: [500, 'Note cannot exceed 500 characters'],
    },
    lastProcessedDate: {
      type: Date,
      default: null,
    },
    executionHistory: [
      {
        processedDate: {
          type: Date,
          default: Date.now,
        },
        transaction: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Transaction',
        },
        amount: Number,
        status: {
          type: String,
          enum: ['Success', 'Failed'],
          default: 'Success',
        },
        message: {
          type: String,
          default: '',
        },
      },
    ],
  },
  {
    timestamps: true,
  }
);

// Compound index for scheduler queries
recurringTransactionSchema.index({ status: 1, autoProcess: 1, nextDueDate: 1 });
recurringTransactionSchema.index({ user: 1, status: 1 });

module.exports = mongoose.model('RecurringTransaction', recurringTransactionSchema);
