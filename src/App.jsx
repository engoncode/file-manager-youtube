import { useEffect, useMemo, useRef, useState } from 'react'
import { Download, FolderInput, FolderPlus, Heart, Pencil, RefreshCw, RotateCcw, Trash2, Upload, X } from 'lucide-react'
import Sidebar from './components/Sidebar'
import Header, { ExplorerToolbar, PathBar } from './components/Header'
import FileExplorer, { itemKey, sortExplorerItems } from './components/FileExplorer'
import RenameModal from './components/RenameModal'
import AudioPlayerBar from './components/AudioPlayerBar'
import VideoPlayerModal from './components/VideoPlayerModal'
import ImageModal from './components/ImageModal'
import TextModal from './components/TextModal'
import MoveModal from './components/MoveModal'
import BulkConfirmModal from './components/BulkConfirmModal'
import { createFolder, deleteItem, downloadItems, getFavorites, getFiles, getStorage, getStreamUrl, getTrash, moveItem, permanentlyDeleteItem, renameItem, restoreItem, setFavorite, uploadFile } from './api/api'

export default function App() {
  const [items, setItems] = useState([])
  const [path, setPath] = useState('')
  const [search, setSearch] = useState('')
  const [view, setView] = useState('list')
  const [activeNav, setActiveNav] = useState('All Files')
  const [renameTarget, setRenameTarget] = useState(null)
  const [audioItem, setAudioItem] = useState(null)
  const [playing, setPlaying] = useState(false)
  const [videoItem, setVideoItem] = useState(null)
  const [imageItem, setImageItem] = useState(null)
  const [textItem, setTextItem] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [revision, setRevision] = useState(0)
  const [storage, setStorage] = useState(null)
  const [storageError, setStorageError] = useState('')
  const [error, setError] = useState('')
  const [selected, setSelected] = useState(() => new Set())
  const [bulkBusy, setBulkBusy] = useState(false)
  const [moveOpen, setMoveOpen] = useState(false)
  const [bulkDelete, setBulkDelete] = useState(null)
  const [sort, setSort] = useState({ key: 'modified', direction: 'desc' })
  const [sidebarOpen, setSidebarOpen] = useState(() => window.innerWidth >= 768)
  const [history, setHistory] = useState([{ nav: 'All Files', path: '' }])
  const [historyIndex, setHistoryIndex] = useState(0)
  const uploadRef = useRef(null)
  const audioRef = useRef(null)
  const anchorRef = useRef(null)
  const busyRef = useRef(false)
  const contextRef = useRef('')
  const context = JSON.stringify([activeNav, path, search])
  contextRef.current = context

  const visibleItems = useMemo(() => {
    const filtered = items.filter((item) => item.name.toLowerCase().includes(search.trim().toLowerCase()))
    return sortExplorerItems(filtered, sort)
  }, [items, search, sort])
  const selectedItems = visibleItems.filter((item) => selected.has(itemKey(item)))

  useEffect(() => {
    setSelected(new Set())
    anchorRef.current = null
    setError('')
  }, [path, activeNav, search])

  useEffect(() => {
    let active = true
    const updateStorage = () => {
      getStorage().then((data) => {
        if (active) {
          setStorage(data)
          setStorageError('')
        }
      }).catch((requestError) => {
        if (active) {
          setStorage(null)
          setStorageError(requestError.response?.data?.error || requestError.message || 'Could not load storage usage.')
        }
      })
    }
    updateStorage()
    const timer = setInterval(updateStorage, 60000)
    return () => { active = false; clearInterval(timer) }
  }, [revision])

  useEffect(() => {
    let active = true
    setLoading(true)
    setLoadError(false)
    const request = activeNav === 'Favorites' ? getFavorites()
      : activeNav === 'Trash' ? getTrash()
        : getFiles(path, '', activeNav === 'Music' ? 'audio' : activeNav === 'Videos' ? 'video' : '')
    request.then((data) => {
      if (active) {
        setItems(data.map((item) => ({ ...item, url: ['audio', 'video', 'image'].includes(item.type) && activeNav !== 'Trash' ? getStreamUrl(item.path) : undefined })))
        const keys = new Set(data.map(itemKey))
        setSelected((previous) => new Set([...previous].filter((key) => keys.has(key))))
      }
    }).catch((requestError) => {
      if (active) {
        setItems([])
        setLoadError(true)
        setError(requestError.response?.data?.error || 'Could not load files. Check the backend connection.')
      }
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [path, activeNav, revision])

  const refresh = () => setRevision((value) => value + 1)

  const navigate = (nav, destination = '') => {
    if (nav !== activeNav || destination !== path) {
      const next = [...history.slice(0, historyIndex + 1), { nav, path: destination }]
      setHistory(next)
      setHistoryIndex(next.length - 1)
    }
    setPath(destination)
    setActiveNav(nav)
    setSearch('')
    if (window.innerWidth < 768) setSidebarOpen(false)
  }
  const changeNav = (nav) => navigate(nav)
  const goHistory = (direction) => {
    const index = historyIndex + direction
    if (index < 0 || index >= history.length) return
    const entry = history[index]
    setHistoryIndex(index)
    setActiveNav(entry.nav)
    setPath(entry.path)
    setSearch('')
  }
  const goUp = () => { if (path) navigate('All Files', path.split('/').slice(0, -1).join('/')) }

  const openItem = (item) => {
    if (item.type === 'folder') {
      navigate('All Files', item.path)
    }
    if (item.type === 'audio') {
      if (audioItem?.path === item.path) toggleAudio()
      else {
        setPlaying(false)
        setAudioItem(item)
      }
    }
    if (item.type === 'video') setVideoItem(item)
    if (item.type === 'image') setImageItem(item)
    if (item.type !== 'folder' && item.name.toLowerCase().endsWith('.txt')) setTextItem(item)
  }

  const toggleAudio = () => {
    const audio = audioRef.current
    if (!audio) return
    if (audio.paused) audio.play().catch(() => setError('Could not play audio.'))
    else audio.pause()
  }

  const selectItem = (item, shift = false, additive = true) => {
    const key = itemKey(item)
    const index = visibleItems.findIndex((entry) => itemKey(entry) === key)
    const anchorIndex = visibleItems.findIndex((entry) => itemKey(entry) === anchorRef.current)
    setSelected((previous) => {
      const next = new Set(additive ? previous : [])
      if (shift && anchorIndex !== -1) {
        visibleItems.slice(Math.min(index, anchorIndex), Math.max(index, anchorIndex) + 1).forEach((entry) => next.add(itemKey(entry)))
      } else if (additive && previous.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
    if (!shift || anchorIndex === -1) anchorRef.current = key
  }

  const selectAll = (checked) => {
    setSelected(checked ? new Set(visibleItems.map(itemKey)) : new Set())
    anchorRef.current = null
  }

  const runBulk = async (action, targets, destination) => {
    if (busyRef.current || !targets.length) return
    if ((action === 'move' || action === 'trash') && targets.some((item) => targets.some((parent) => parent !== item && parent.type === 'folder' && item.path.startsWith(`${parent.path}/`)))) {
      setError('Select either a folder or its contents, not both.')
      setMoveOpen(false)
      setBulkDelete(null)
      return
    }
    const requestContext = contextRef.current
    busyRef.current = true
    setBulkBusy(true)
    setError('')
    const failures = []
    try {
      for (const item of targets) {
        try {
          if (action === 'move') await moveItem(item.path, destination)
          else if (action === 'favorite' || action === 'unfavorite') await setFavorite(item.path, action === 'favorite')
          else if (action === 'trash') await deleteItem(item.path)
          else if (action === 'restore') await restoreItem(item.id)
          else if (action === 'permanent') await permanentlyDeleteItem(item.id)
        } catch (requestError) {
          failures.push({ item, message: requestError.response?.data?.error || requestError.message || 'Request failed.' })
        }
      }
      if (contextRef.current === requestContext) {
        setSelected(new Set(failures.map(({ item }) => itemKey(item))))
        if (failures.length) setError(`${failures.length} of ${targets.length} items failed: ${failures.map(({ item, message }) => `${item.name}: ${message}`).join('; ')}`)
      }
      refresh()
    } finally {
      busyRef.current = false
      setBulkBusy(false)
      setMoveOpen(false)
      setBulkDelete(null)
    }
  }

  const handleDownload = async () => {
    if (busyRef.current || !selectedItems.length) return
    busyRef.current = true
    setBulkBusy(true)
    setError('')
    try {
      const blob = await downloadItems(selectedItems.map((item) => item.path))
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'media-vault.zip'
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 60000)
    } catch (requestError) {
      let message = requestError.message || 'Could not download items.'
      if (requestError.response?.data instanceof Blob) {
        try {
          message = JSON.parse(await requestError.response.data.text()).error || message
        } catch (parseError) {
          console.error('Could not read download error response:', parseError)
        }
      }
      setError(`Could not download items: ${message}`)
    } finally {
      busyRef.current = false
      setBulkBusy(false)
    }
  }

  const handleNewFolder = async () => {
    const name = window.prompt('Folder name')
    if (!name?.trim()) return
    try {
      await createFolder(path, name.trim())
      refresh()
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not create folder.')
    }
  }

  const handleRename = async (newName) => {
    try {
      await renameItem(renameTarget.path, newName)
      setRenameTarget(null)
      refresh()
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not rename item.')
    }
  }

  const handleUpload = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    try {
      await uploadFile(file, path)
      refresh()
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not upload file.')
    } finally {
      event.target.value = ''
    }
  }

  const audioPlaylist = visibleItems.filter((item) => item.type === 'audio')
  const trash = activeNav === 'Trash'
  const unavailable = bulkBusy || loading || loadError
  const noSelection = unavailable || !selectedItems.length
  const allFavorites = selectedItems.length > 0 && selectedItems.every((item) => item.favorite)
  const actions = [
    ...(!trash ? [
      { id: 'new-folder', label: 'New Folder', icon: FolderPlus, disabled: unavailable, onClick: handleNewFolder },
      { id: 'upload', label: 'Upload', icon: Upload, disabled: unavailable, onClick: () => uploadRef.current?.click() },
      { id: 'download', label: 'Download', icon: Download, disabled: noSelection, onClick: handleDownload },
      { id: 'rename', label: 'Rename', icon: Pencil, disabled: unavailable || selectedItems.length !== 1, onClick: () => setRenameTarget(selectedItems[0]) },
      { id: 'move', label: 'Move', icon: FolderInput, disabled: noSelection, onClick: () => setMoveOpen(true) },
      { id: 'delete', label: 'Delete', icon: Trash2, danger: true, disabled: noSelection, onClick: () => setBulkDelete({ items: [...selectedItems], permanent: false }) },
      { id: 'favorite', label: allFavorites ? 'Unfavorite' : 'Favorite', icon: Heart, disabled: noSelection, onClick: () => runBulk(allFavorites ? 'unfavorite' : 'favorite', selectedItems) },
    ] : [
      { id: 'restore', label: 'Restore', icon: RotateCcw, disabled: noSelection, onClick: () => runBulk('restore', selectedItems) },
      { id: 'delete', label: 'Delete permanently', icon: Trash2, danger: true, disabled: noSelection, onClick: () => setBulkDelete({ items: [...selectedItems], permanent: true }) },
      { id: 'empty-trash', label: 'Empty Trash', icon: Trash2, danger: true, disabled: unavailable || !items.length, onClick: () => setBulkDelete({ items: [...items], permanent: true }) },
    ]),
    { id: 'refresh', label: 'Refresh', icon: RefreshCw, disabled: bulkBusy, onClick: refresh },
    { id: 'cancel', label: 'Cancel', icon: X, disabled: noSelection, onClick: () => { setSelected(new Set()); anchorRef.current = null } },
  ]
  const totalTracks = visibleItems.reduce((count, item) => count + (item.type === 'audio' ? 1 : item.type === 'folder' && Number.isInteger(item.music_count) && item.music_count >= 0 ? item.music_count : 0), 0)

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-white text-[13px]">
      <Header search={search} onSearch={setSearch} view={view} onView={setView} onToggleSidebar={() => setSidebarOpen((value) => !value)} />
      <div className="relative flex min-h-0 flex-1">
      <Sidebar active={activeNav} path={path} onChange={changeNav} onOpen={(destination) => navigate('All Files', destination)} storage={storage} storageError={storageError} revision={revision} open={sidebarOpen} />
      <main className="flex min-h-0 min-w-0 flex-1 flex-col">
        <ExplorerToolbar actions={actions} busy={bulkBusy} />
        <PathBar path={path} activeNav={activeNav} onNavigate={navigate} onUp={goUp} onBack={() => goHistory(-1)} onForward={() => goHistory(1)} canBack={historyIndex > 0} canForward={historyIndex < history.length - 1} />
        <input ref={uploadRef} type="file" accept="audio/*,video/*,image/jpeg,image/png,image/gif,image/webp,.txt,text/plain" onChange={handleUpload} className="hidden" />
        {error && <div role="alert" className="shrink-0 border-b border-red-200 bg-red-50 px-2 py-1 text-xs text-red-700">{error}</div>}
        <div className="min-h-0 flex-1 overflow-auto">
          {loading ? <p role="status" className="py-8 text-center text-xs text-slate-400">Loading files...</p> : !loadError && <FileExplorer items={visibleItems} view={view} trash={trash} showPath={activeNav !== 'All Files'} onOpen={openItem} selected={selected} onSelect={selectItem} onSelectAll={selectAll} audioPath={audioItem?.path} playing={playing} sort={sort} onSort={setSort} actions={actions} onUp={goUp} />}
        </div>
        <AudioPlayerBar item={audioItem} playlist={audioPlaylist} onSelect={setAudioItem} audioRef={audioRef} playing={playing} onPlayingChange={setPlaying} onToggle={toggleAudio} onError={() => setError('Could not load audio.')} />
        <footer aria-label="File status" className="flex h-6 shrink-0 items-center gap-4 border-t border-slate-200 bg-slate-50 px-2 text-xs tabular-nums text-slate-600"><span>{loading ? 'Loading...' : `${visibleItems.length} items`}</span><span>{selectedItems.length} selected</span><span>{totalTracks} tracks</span></footer>
      </main>
      </div>
      <RenameModal item={renameTarget} onClose={() => setRenameTarget(null)} onRename={handleRename} />
      <VideoPlayerModal item={videoItem} onClose={() => setVideoItem(null)} />
      {imageItem && <ImageModal item={imageItem} onClose={() => setImageItem(null)} />}
      {textItem && <TextModal item={textItem} onClose={() => setTextItem(null)} />}
      {moveOpen && <MoveModal count={selectedItems.length} busy={bulkBusy} onClose={() => setMoveOpen(false)} onMove={(destination) => runBulk('move', selectedItems, destination)} />}
      {bulkDelete && <BulkConfirmModal count={bulkDelete.items.length} permanent={bulkDelete.permanent} busy={bulkBusy} onClose={() => setBulkDelete(null)} onConfirm={() => runBulk(bulkDelete.permanent ? 'permanent' : 'trash', bulkDelete.items)} />}
    </div>
  )
}
