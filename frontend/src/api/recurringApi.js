import API from './axiosInstance';

// ==========================================
// FEATURE R8: RECURRING TRANSACTIONS API
// ==========================================

// Get all recurring transactions with optional filtering and commitment metrics
export const getRecurringTransactions = async (params = {}) => {
  const { data } = await API.get('/recurring', { params });
  return data;
};

// Get single recurring schedule by ID
export const getRecurringById = async (id) => {
  const { data } = await API.get(`/recurring/${id}`);
  return data;
};

// Create new recurring transaction schedule
export const createRecurringTransaction = async (scheduleData) => {
  const { data } = await API.post('/recurring', scheduleData);
  return data;
};

// Update existing recurring schedule
export const updateRecurringTransaction = async (id, scheduleData) => {
  const { data } = await API.put(`/recurring/${id}`, scheduleData);
  return data;
};

// Toggle status between Active and Paused
export const toggleRecurringStatus = async (id) => {
  const { data } = await API.patch(`/recurring/${id}/status`);
  return data;
};

// Trigger immediate manual execution of a specific recurring schedule
export const processSingleRecurring = async (id) => {
  const { data } = await API.post(`/recurring/${id}/process`);
  return data;
};

// Process all currently due recurring schedules for current user
export const processDueRecurring = async () => {
  const { data } = await API.post('/recurring/process-due');
  return data;
};

// Delete recurring schedule
export const deleteRecurringTransaction = async (id) => {
  const { data } = await API.delete(`/recurring/${id}`);
  return data;
};
