import api from './api.js';

export const analyticsApi = {
  getDashboard: () => api.get('/analytics/dashboard').then((r) => r.data.data),
  getReport: () => api.get('/analytics/report').then((r) => r.data.data),
  getActivities: (params = {}) =>
    api.get('/activities', { params }).then((r) => r.data.data.activities),
};
