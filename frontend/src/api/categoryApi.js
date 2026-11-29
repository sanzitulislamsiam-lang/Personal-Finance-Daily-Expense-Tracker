import API from './axiosInstance';

// R6: Get categories (supports ?type=Expense or ?type=Income)
export const getCategories = async (params = {}) => {
  const { data } = await API.get('/categories', { params });
  return data;
};

// R6: Create custom category or subcategory
export const createCategory = async (categoryData) => {
  const { data } = await API.post('/categories', categoryData);
  return data;
};

// R6: Update custom category
export const updateCategory = async (id, categoryData) => {
  const { data } = await API.put(`/categories/${id}`, categoryData);
  return data;
};

// R6: Delete custom category
export const deleteCategory = async (id) => {
  const { data } = await API.delete(`/categories/${id}`);
  return data;
};
