import API from './axiosInstance';

// ==========================================
// FEATURE R14: VISUAL ANALYTICS DASHBOARD API
// ==========================================

export const getAnalyticsDashboard = async (params = {}) => {
  const { data } = await API.get('/analytics/dashboard', { params });
  return data;
};

export const getCategoryBreakdown = async (params = {}) => {
  const { data } = await API.get('/analytics/category-breakdown', { params });
  return data;
};

export const getSpendingTrends = async (params = {}) => {
  const { data } = await API.get('/analytics/trends', { params });
  return data;
};
