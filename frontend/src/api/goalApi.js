import API from './axiosInstance';

export const getGoals = async () => {
  const { data } = await API.get('/goals');
  return data;
};

export const createGoal = async (goalData) => {
  const { data } = await API.post('/goals', goalData);
  return data;
};

export const updateGoal = async (id, goalData) => {
  const { data } = await API.put(`/goals/${id}`, goalData);
  return data;
};

export const deleteGoal = async (id) => {
  const { data } = await API.delete(`/goals/${id}`);
  return data;
};

export const addGoalContribution = async (id, contributionData) => {
  const { data } = await API.post(`/goals/${id}/contribute`, contributionData);
  return data;
};

export const deleteGoalContribution = async (goalId, contributionId) => {
  const { data } = await API.delete(`/goals/${goalId}/contributions/${contributionId}`);
  return data;
};
