const dotenv = require('dotenv');
const connectDB = require('./config/db');
const { initCronScheduler, startCronJobs } = require('./services/cronService');

// Load environment variables
dotenv.config();

// Connect to MongoDB, then start the reminder scheduler (R19)
connectDB().then(startCronJobs);

// Initialize Cron Scheduler for recurring transactions (R8)
initCronScheduler();

const app = require('./app');

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
});
