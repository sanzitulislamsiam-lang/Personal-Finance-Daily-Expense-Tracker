const { getMonthlyForecast } = require('../services/forecastService');

// @desc    Predict this month's total spending from daily spending velocity + upcoming recurring bills
// @route   GET /api/forecast
// @access  Private
const getForecast = async (req, res) => {
  try {
    const forecast = await getMonthlyForecast(req.user._id, new Date());
    res.json(forecast);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { getForecast };
