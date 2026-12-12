import api from './api.js';

export const taskApi = {
  list: (params = {}) => api.get('/tasks', { params }).then((r) => r.data.data.tasks),
  getById: (id) => api.get(`/tasks/${id}`).then((r) => r.data.data.task),
  getOverdue: (params = {}) =>
    api.get('/tasks/overdue', { params }).then((r) => r.data.data.tasks),
  create: (payload) => api.post('/tasks', payload).then((r) => r.data.data.task),
  update: (id, payload) => api.put(`/tasks/${id}`, payload).then((r) => r.data.data.task),
  updateStatus: (id, status) =>
    api.patch(`/tasks/${id}/status`, { status }).then((r) => r.data.data.task),
  assign: (id, assigneeId) =>
    api.patch(`/tasks/${id}/assign`, { assigneeId }).then((r) => r.data.data.task),
  remove: (id) => api.delete(`/tasks/${id}`).then((r) => r.data.data),
};
