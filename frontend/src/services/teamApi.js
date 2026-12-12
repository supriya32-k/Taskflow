import api from './api.js';

export const teamApi = {
  list: () => api.get('/team').then((r) => r.data.data.members),
  getById: (id) => api.get(`/team/${id}`).then((r) => r.data.data),
  create: (payload) => api.post('/team', payload).then((r) => r.data.data.member),
  update: (id, payload) => api.put(`/team/${id}`, payload).then((r) => r.data.data.member),
  remove: (id) => api.delete(`/team/${id}`).then((r) => r.data.data),
};
