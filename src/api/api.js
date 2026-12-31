import axios from 'axios'

export const api = axios.create({
  baseURL: '/api',
  timeout: 10000,
})

export async function getFiles(path = '', search = '') {
  const { data } = await api.get('/files', { params: { path, search } })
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

export async function uploadFile(file, path = '') {
  const form = new FormData()
  form.append('file', file)
  form.append('path', path)
  const { data } = await api.post('/upload', form)
  return data
}

export async function deleteItem(path) {
  const { data } = await api.delete('/files', { params: { path } })
  return data
}

export function getStreamUrl(path) {
  return `/api/stream?path=${encodeURIComponent(path)}`
}
