const cron = require('node-cron');
const RecurringTransaction = require('../models/RecurringTransaction');
const Transaction = require('../models/Transaction');
const Account = require('../models/Account');
const { runReminderCycle } = require('./reminderService');

/**
 * Calculates the next due date given the current date and frequency interval
 * @param {Date|string} currentDate
 * @param {'Daily'|'Weekly'|'Monthly'|'Yearly'} frequency
 * @returns {Date}
 */
const calculateNextDueDate = (currentDate, frequency) => {
  const next = new Date(currentDate);

  switch (frequency) {
    case 'Daily':
      next.setDate(next.getDate() + 1);
      break;
    case 'Weekly':
      next.setDate(next.getDate() + 7);
      break;
    case 'Monthly': {
      const currentMonth = next.getMonth();
      const currentDay = next.getDate();
      next.setMonth(currentMonth + 1);
      // Handle end of month rollover (e.g. Jan 31 -> Feb 28)
      if (next.getDate() !== currentDay) {
        next.setDate(0);
      }
      break;
    }
    case 'Yearly':
      next.setFullYear(next.getFullYear() + 1);
      break;
    default:
      next.setMonth(next.getMonth() + 1);
      break;
  }

  return next;
};

/**
 * Executes a single recurring transaction schedule
 * Updates account balance, logs transaction with isRecurring=true, and updates schedule nextDueDate
 * @param {Object} schedule Mongoose RecurringTransaction document
 * @returns {Promise<{success: boolean, transaction?: Object, error?: string}>}
 */
const executeRecurringSchedule = async (schedule) => {
  try {
    const account = await Account.findById(schedule.account);
    if (!account) {
      throw new Error(`Account associated with recurring schedule "${schedule.title}" not found`);
    }

    const numAmount = Number(schedule.amount);

    // Balance update per transaction type (matches R4 expense deduction / R5 income crediting)
    if (schedule.type === 'Expense') {
      account.balance = Number((account.balance - numAmount).toFixed(2));
    } else {
      account.balance = Number((account.balance + numAmount).toFixed(2));
    }
    await account.save();

    // Create real transaction record
    const now = new Date();
    const currentTime = now.toTimeString().substring(0, 5);

    const transaction = await Transaction.create({
      user: schedule.user,
      account: account._id,
      amount: numAmount,
      type: schedule.type,
      category: schedule.category,
      date: now,
      time: currentTime,
      note: `[Recurring: ${schedule.frequency}] ${schedule.title}${schedule.note ? ` - ${schedule.note}` : ''}`,
      isRecurring: true,
      tags: ['recurring', schedule.frequency.toLowerCase()],
    });

    // Advance schedule nextDueDate
    const nextDate = calculateNextDueDate(schedule.nextDueDate || now, schedule.frequency);
    schedule.lastProcessedDate = now;

    // Check if schedule has passed its optional expiration date
    if (schedule.endDate && nextDate > new Date(schedule.endDate)) {
      schedule.status = 'Completed';
    } else {
      schedule.nextDueDate = nextDate;
    }

    // Append to execution history log
    schedule.executionHistory.push({
      processedDate: now,
      transaction: transaction._id,
      amount: numAmount,
      status: 'Success',
      message: `Successfully executed recurring ${schedule.type.toLowerCase()} of ${numAmount} on ${account.name}`,
    });

    await schedule.save();

    return { success: true, transaction, schedule };
  } catch (error) {
    // Record failed execution attempt in schedule history
    schedule.executionHistory.push({
      processedDate: new Date(),
      amount: schedule.amount,
      status: 'Failed',
      message: error.message,
    });
    await schedule.save().catch(() => {});

    return { success: false, error: error.message };
  }
};

/**
 * Scans database for all active auto-process recurring schedules that are due or overdue
 * @param {string|null} userId Optional filter to process for a specific user
 * @returns {Promise<{processedCount: number, successCount: number, failedCount: number, results: Array}>}
 */
const processAllDueRecurring = async (userId = null) => {
  try {
    const now = new Date();
    const query = {
      status: 'Active',
      autoProcess: true,
      nextDueDate: { $lte: now },
    };

    if (userId) {
      query.user = userId;
    }

    const dueSchedules = await RecurringTransaction.find(query);
    const results = [];
    let successCount = 0;
    let failedCount = 0;

    for (const schedule of dueSchedules) {
      const outcome = await executeRecurringSchedule(schedule);
      results.push({
        scheduleId: schedule._id,
        title: schedule.title,
        amount: schedule.amount,
        type: schedule.type,
        ...outcome,
      });

      if (outcome.success) {
        successCount++;
      } else {
        failedCount++;
      }
    }

    return {
      processedCount: dueSchedules.length,
      successCount,
      failedCount,
      results,
    };
  } catch (error) {
    console.error('Error during scheduled recurring execution:', error.message);
    return {
      processedCount: 0,
      successCount: 0,
      failedCount: 0,
      results: [],
      error: error.message,
    };
  }
};

/**
 * Initializes background cron scheduler to scan and execute due recurring schedules
 * Runs at minute 0 of every hour (0 * * * *)
 */
const initCronScheduler = () => {
  try {
    // Run at top of every hour
    cron.schedule('0 * * * *', async () => {
      console.log('[Cron Job] Checking for due recurring transactions...');
      const summary = await processAllDueRecurring();
      if (summary.processedCount > 0) {
        console.log(
          `[Cron Job] Processed ${summary.processedCount} recurring transactions (${summary.successCount} succeeded, ${summary.failedCount} failed)`
        );
      }
    });

    console.log('✓ Recurring transactions cron scheduler initialized (runs hourly)');
  } catch (err) {
    console.warn('Could not initialize cron scheduler:', err.message);
  }
};

/**
 * R19: runs the reminder check once every minute (daily "log your expenses" + bill-due reminders).
 * Started from server.js only (never from app.js), so tests do not start timers.
 */
const startCronJobs = () => {
  cron.schedule('* * * * *', async () => {
    try {
      const summary = await runReminderCycle();
      if (summary.daily || summary.bills) {
        console.log(`[cron] reminders sent: ${summary.daily} daily, ${summary.bills} bill`);
      }
    } catch (error) {
      console.error('[cron] reminder cycle failed:', error.message);
    }
  });
  console.log('[cron] reminder scheduler started (every minute)');
};

module.exports = {
  calculateNextDueDate,
  executeRecurringSchedule,
  processAllDueRecurring,
  initCronScheduler,
  startCronJobs,
};
