import API from './axiosInstance';

// ==========================================
// FEATURE R18: SPLIT BILL & SHARED EXPENSES
// ==========================================

export const getSplitBills = async (params = {}) => {
  const { data } = await API.get('/split-bills', { params });
  return data;
};

export const getSplitBillById = async (id) => {
  const { data } = await API.get(`/split-bills/${id}`);
  return data;
};

export const createSplitBill = async (billData) => {
  const { data } = await API.post('/split-bills', billData);
  return data;
};

export const updateSplitBill = async (id, billData) => {
  const { data } = await API.put(`/split-bills/${id}`, billData);
  return data;
};

export const recordParticipantPayment = async (billId, participantId, amount) => {
  const { data } = await API.post(`/split-bills/${billId}/participants/${participantId}/pay`, {
    amount,
  });
  return data;
};

export const settleParticipant = async (billId, participantId) => {
  const { data } = await API.patch(`/split-bills/${billId}/participants/${participantId}/settle`);
  return data;
};

export const settleSplitBill = async (billId) => {
  const { data } = await API.patch(`/split-bills/${billId}/settle`);
  return data;
};

export const deleteSplitBill = async (billId) => {
  const { data } = await API.delete(`/split-bills/${billId}`);
  return data;
};
