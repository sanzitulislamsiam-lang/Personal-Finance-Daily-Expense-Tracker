import API from './axiosInstance';

export const getExportPreview = async (params = {}) => {
  const { data } = await API.get('/export/preview', { params });
  return data;
};

export const downloadExportFile = async (dataset, format, params = {}) => {
  const response = await API.get(`/export/${dataset}`, {
    params: { ...params, format },
    responseType: 'blob',
  });

  const ext = format.toLowerCase();
  const filename =
    dataset === 'summary' ? `financial-summary.${ext}` : `${dataset}-export.${ext}`;

  const url = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);

  return filename;
};
