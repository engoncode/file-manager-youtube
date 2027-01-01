import axios from 'axios'

export const api = axios.create({
  baseURL: '/api',
  timeout: 10000,
})

export async function getStorage() {
  const { data } = await api.get('/storage')
  if (!Number.isFinite(data?.total) || data.total <= 0 ||
      !Number.isFinite(data?.used) || data.used < 0 || data.used > data.total ||
      !Number.isFinite(data?.free) || data.free < 0 || data.free > data.total) {
    throw new Error('Invalid storage data.')
  }
  return data
}

export async function getFiles(path = '', search = '', type = '') {
  const { data } = await api.get('/files', { params: { path, search, type } })
  return data
}

export async function createFolder(parentPath, name) {
  const { data } = await api.post('/folders', { parent_path: parentPath, name })
  return data
}

export async function renameItem(oldPath, newName) {
  const { data } = await api.patch('/rename', { old_path: oldPath, new_name: newName })
  return data
}

export async function moveItem(path, destination) {
  const { data } = await api.post('/move', { path, destination })
  return data
}

export async function downloadItems(paths) {
  const { data } = await api.post('/download', { paths }, { responseType: 'blob', timeout: 0 })
  return data
}

export async function uploadFile(file, path = '') {
  const form = new FormData()
  form.append('file', file)
  form.append('path', path)
  const { data } = await api.post('/upload', form)
  return data
}

export async function deleteItem(path) {
  const { data } = await api.post('/trash', { path })
  return data
}

export async function getFavorites() {
  const { data } = await api.get('/favorites')
  return data
}

export async function setFavorite(path, favorite) {
  const { data } = await api.put('/favorites', { path, favorite })
  return data
}

export async function getTrash() {
  const { data } = await api.get('/trash')
  return data
}

export async function restoreItem(id) {
  const { data } = await api.post(`/trash/${encodeURIComponent(id)}/restore`)
  return data
}

export async function permanentlyDeleteItem(id) {
  const { data } = await api.delete(`/trash/${encodeURIComponent(id)}`)
  return data
}

export function getStreamUrl(path) {
  return `/api/stream?path=${encodeURIComponent(path)}`
}

export async function getTextFile(path, signal) {
  const { data } = await api.get('/stream', {
    params: { path },
    responseType: 'text',
    transformResponse: [(value) => value],
    signal,
  })
  return data
}
