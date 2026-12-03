import API from './axiosInstance';

// R9: month-end spending projection (daily velocity + upcoming recurring bills)
export const getForecast = async () => {
  const { data } = await API.get('/forecast');
  return data;
};
