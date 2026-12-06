import API from './axiosInstance';

// R15: search + filter transactions (expense & income together)
// params: q, type, startDate, endDate, categoryId, accountId, paymentType,
//         minAmount, maxAmount, sortBy, sortOrder, page, limit
export const searchTransactions = async (params = {}) => {
  const { data } = await API.get('/search/transactions', { params });
  return data;
};

// R15: options for the filter form (payment types etc.)
export const getSearchOptions = async () => {
  const { data } = await API.get('/search/options');
  return data;
};
