import { useEffect, useMemo, useRef, useState } from 'react'
import Sidebar from './components/Sidebar'
import Header from './components/Header'
import FileExplorer from './components/FileExplorer'
import RenameModal from './components/RenameModal'
import AudioPlayerBar from './components/AudioPlayerBar'
import VideoPlayerModal from './components/VideoPlayerModal'
import { createFolder, deleteItem, getFiles, getStreamUrl, renameItem, uploadFile } from './api/api'

const mockItems = [
  { name: 'Music', path: 'Music', type: 'folder', size: 0, modified_at: '2026-12-28T10:00:00Z' },
  { name: 'Videos', path: 'Videos', type: 'folder', size: 0, modified_at: '2026-12-27T10:00:00Z' },
  { name: 'Projects', path: 'Projects', type: 'folder', size: 0, modified_at: '2026-12-26T10:00:00Z' },
  { name: 'Afterglow.mp3', path: 'Afterglow.mp3', type: 'audio', size: 8421120, modified_at: '2026-12-30T10:00:00Z', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3' },
  { name: 'Night Drive.wav', path: 'Night Drive.wav', type: 'audio', size: 22441020, modified_at: '2026-12-29T10:00:00Z', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3' },
  { name: 'Studio Session.mp4', path: 'Studio Session.mp4', type: 'video', size: 46842500, modified_at: '2026-12-25T10:00:00Z', url: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4' },
]

export default function App() {
  const [items, setItems] = useState(mockItems)
  const [path, setPath] = useState('')
  const [search, setSearch] = useState('')
  const [view, setView] = useState('grid')
  const [activeNav, setActiveNav] = useState('All Files')
  const [renameTarget, setRenameTarget] = useState(null)
  const [audioItem, setAudioItem] = useState(null)
  const [videoItem, setVideoItem] = useState(null)
  const [error, setError] = useState('')
  const uploadRef = useRef(null)

  const visibleItems = useMemo(() => {
    let next = items
    if (activeNav === 'Music') next = items.filter((item) => item.type === 'folder' || item.type === 'audio')
    if (activeNav === 'Videos') next = items.filter((item) => item.type === 'folder' || item.type === 'video')
    if (search.trim()) next = next.filter((item) => item.name.toLowerCase().includes(search.toLowerCase()))
    return next
  }, [items, activeNav, search])

  useEffect(() => {
    let active = true
    getFiles(path, '').then((data) => {
      if (active) setItems(data.map((item) => ({ ...item, url: item.type === 'audio' || item.type === 'video' ? getStreamUrl(item.path) : undefined })))
      setError('')
    }).catch(() => {
      if (active) setError('')
    })
    return () => { active = false }
  }, [path])

  const openItem = (item) => {
    if (item.type === 'folder') setPath(item.path)
    if (item.type === 'audio') setAudioItem(item)
    if (item.type === 'video') setVideoItem(item)
  }

  const handleNewFolder = async () => {
    const name = window.prompt('Folder name')
    if (!name?.trim()) return
    try {
      await createFolder(path, name.trim())
      const data = await getFiles(path, '')
      setItems(data.map((item) => ({ ...item, url: item.type === 'audio' || item.type === 'video' ? getStreamUrl(item.path) : undefined })))
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not create folder.')
    }
  }

  const handleRename = async (newName) => {
    try {
      await renameItem(renameTarget.path, newName)
      setRenameTarget(null)
      const data = await getFiles(path, '')
      setItems(data.map((item) => ({ ...item, url: item.type === 'audio' || item.type === 'video' ? getStreamUrl(item.path) : undefined })))
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not rename item.')
    }
  }

  const handleDelete = async (item) => {
    if (!window.confirm(`Delete "${item.name}"?`)) return
    try {
      await deleteItem(item.path)
      setItems((current) => current.filter((entry) => entry.path !== item.path))
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not delete item.')
    }
  }

  const handleUpload = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    try {
      await uploadFile(file, path)
      const data = await getFiles(path, '')
      setItems(data.map((item) => ({ ...item, url: item.type === 'audio' || item.type === 'video' ? getStreamUrl(item.path) : undefined })))
    } catch (requestError) {
      const localUrl = URL.createObjectURL(file)
      const extension = file.name.split('.').pop()?.toLowerCase()
      const type = ['mp3', 'wav', 'flac', 'ogg', 'm4a'].includes(extension) ? 'audio'
        : ['mp4', 'webm', 'mkv', 'mov'].includes(extension) ? 'video' : 'other'
      setItems((current) => [...current, { name: file.name, path: file.name, type, size: file.size, modified_at: new Date().toISOString(), url: localUrl }])
    } finally {
      event.target.value = ''
    }
  }

  const audioPlaylist = visibleItems.filter((item) => item.type === 'audio')

  return (
    <div className="min-h-screen bg-[#FAFAFA]">
      <Sidebar active={activeNav} onChange={setActiveNav} />
      <main className="md:ml-56">
        <Header path={path} search={search} onSearch={setSearch} view={view} onView={setView} onNewFolder={handleNewFolder} onUpload={() => uploadRef.current?.click()} />
        <input ref={uploadRef} type="file" accept="audio/*,video/*" onChange={handleUpload} className="hidden" />
        <div className="p-4 pb-28 md:p-5 md:pb-28">
          {error && <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</div>}
          <div className="mb-3 flex items-end justify-between">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">{activeNav}</p>
              <h1 className="mt-1 text-base font-semibold tracking-tight text-slate-900">{path ? path.split('/').pop() : activeNav}</h1>
            </div>
            {path && <button onClick={() => setPath(path.split('/').slice(0, -1).join('/'))} className="text-xs text-slate-500 hover:text-slate-900">Back</button>}
          </div>
          <FileExplorer items={visibleItems} view={view} onOpen={openItem} onRename={setRenameTarget} onDelete={handleDelete} />
        </div>
      </main>
      <RenameModal item={renameTarget} onClose={() => setRenameTarget(null)} onRename={handleRename} />
      <VideoPlayerModal item={videoItem} onClose={() => setVideoItem(null)} />
      <AudioPlayerBar item={audioItem} playlist={audioPlaylist} onSelect={setAudioItem} />
    </div>
  )
}
