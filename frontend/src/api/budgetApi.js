import API from './axiosInstance';

export const getBudgets = async (params = {}) => {
  const { data } = await API.get('/budgets', { params });
  return data;
};

export const getBudgetAlerts = async (params = {}) => {
  const { data } = await API.get('/budgets/alerts', { params });
  return data;
};

export const saveBudget = async (budgetData) => {
  const { data } = await API.post('/budgets', budgetData);
  return data;
};

export const updateBudget = async (id, budgetData) => {
  const { data } = await API.put(`/budgets/${id}`, budgetData);
  return data;
};

export const deleteBudget = async (id) => {
  const { data } = await API.delete(`/budgets/${id}`);
  return data;
};
