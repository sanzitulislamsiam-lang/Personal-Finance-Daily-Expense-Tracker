import API from './axiosInstance';

// ==========================================
// FEATURE R13: LEND & BORROW TRACKER API
// ==========================================

export const getDebts = async (params = {}) => {
  const { data } = await API.get('/debts', { params });
  return data;
};

export const getDebtById = async (id) => {
  const { data } = await API.get(`/debts/${id}`);
  return data;
};

export const createDebt = async (debtData) => {
  const { data } = await API.post('/debts', debtData);
  return data;
};

export const updateDebt = async (id, debtData) => {
  const { data } = await API.put(`/debts/${id}`, debtData);
  return data;
};

export const recordDebtPayment = async (id, paymentData) => {
  const { data } = await API.post(`/debts/${id}/payments`, paymentData);
  return data;
};

export const settleDebt = async (id, payload = {}) => {
  const { data } = await API.patch(`/debts/${id}/settle`, payload);
  return data;
};

export const deleteDebt = async (id) => {
  const { data } = await API.delete(`/debts/${id}`);
  return data;
};
