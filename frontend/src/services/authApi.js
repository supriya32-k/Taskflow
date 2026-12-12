import api from './api.js';

export const authApi = {
  register: (payload) => api.post('/auth/register', payload).then((r) => r.data.data),
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data.data),
  getMe: () => api.get('/auth/me').then((r) => r.data.data.user),
  updateMe: (payload) => api.patch('/auth/me', payload).then((r) => r.data.data.user),
  updatePassword: (payload) => api.put('/auth/password', payload).then((r) => r.data.data),
  generateMcpToken: () => api.post('/auth/mcp-token').then((r) => r.data.data),
  revokeMcpToken: () => api.delete('/auth/mcp-token').then((r) => r.data.data.user),
};
