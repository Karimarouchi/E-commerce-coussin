import apiClient from './apiClient'

export const homeContentApi = {
  get: () => apiClient.get('/admin/home-content').then((r) => r.data),
  update: (data) => apiClient.put('/admin/home-content', data).then((r) => r.data),
}
