import API from './axiosInstance';

// ==========================================
// FEATURE R16: MONTHLY SUMMARY REPORTS API
// ==========================================

export const getMonthlyReport = async ({ month, year } = {}) => {
  const { data } = await API.get('/reports/monthly', { params: { month, year } });
  return data;
};

export const getMonthlyHistory = async ({ months = 6, endMonth, endYear } = {}) => {
  const { data } = await API.get('/reports/history', {
    params: { months, endMonth, endYear },
  });
  return data;
};
