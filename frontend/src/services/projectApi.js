import api from './api.js';

export const projectApi = {
  list: (params = {}) => api.get('/projects', { params }).then((r) => r.data.data.projects),
  getById: (id) => api.get(`/projects/${id}`).then((r) => r.data.data),
  create: (payload) => api.post('/projects', payload).then((r) => r.data.data.project),
  update: (id, payload) => api.put(`/projects/${id}`, payload).then((r) => r.data.data.project),
  remove: (id) => api.delete(`/projects/${id}`).then((r) => r.data.data),
};
