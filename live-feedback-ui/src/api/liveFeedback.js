import api from './client';

export const submitFeedback = (text, extra = {}) =>
  api.post('/live-feedback', { text, ...extra });

export const listFeedback = (limit = 100) =>
  api.get('/live-feedback', { params: { limit } });