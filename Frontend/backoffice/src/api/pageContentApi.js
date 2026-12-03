import apiClient from './apiClient'

/** Contenu des pages du Front Office (Apparence → Pages). */
export const pageContentApi = {
  getAll: () => apiClient.get('/admin/pages').then((r) => r.data || {}),
  save: (pageKey, data) => apiClient.put(`/admin/pages/${pageKey}`, data).then((r) => r.data),
}
