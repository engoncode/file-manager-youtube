import { useEffect, useMemo, useRef, useState } from 'react'
import Sidebar from './components/Sidebar'
import Header from './components/Header'
import FileExplorer, { itemKey } from './components/FileExplorer'
import RenameModal from './components/RenameModal'
import DeleteModal from './components/DeleteModal'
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
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)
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
  const uploadRef = useRef(null)
  const audioRef = useRef(null)
  const anchorRef = useRef(null)
  const busyRef = useRef(false)
  const contextRef = useRef('')
  const context = JSON.stringify([activeNav, path, search])
  contextRef.current = context

  const visibleItems = useMemo(() => {
    const filtered = items.filter((item) => item.name.toLowerCase().includes(search.trim().toLowerCase()))
    if (activeNav === 'All Files' && !path) {
      filtered.sort((a, b) => {
        const aTime = Date.parse(a.modified_at)
        const bTime = Date.parse(b.modified_at)
        const aValid = Number.isFinite(aTime)
        const bValid = Number.isFinite(bTime)
        if (aValid && bValid) return bTime - aTime
        return Number(bValid) - Number(aValid)
      })
    }
    return filtered
  }, [items, search, activeNav, path])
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

  const changeNav = (nav) => {
    setPath('')
    setActiveNav(nav)
    setSearch('')
  }

  const openItem = (item) => {
    if (item.type === 'folder') {
      setActiveNav('All Files')
      setPath(item.path)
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

  const selectItem = (item, shift) => {
    const key = itemKey(item)
    const index = visibleItems.findIndex((entry) => itemKey(entry) === key)
    const anchorIndex = visibleItems.findIndex((entry) => itemKey(entry) === anchorRef.current)
    setSelected((previous) => {
      const next = new Set(previous)
      const range = shift && anchorIndex !== -1 ? visibleItems.slice(Math.min(index, anchorIndex), Math.max(index, anchorIndex) + 1) : [item]
      const add = !previous.has(key)
      range.forEach((entry) => add ? next.add(itemKey(entry)) : next.delete(itemKey(entry)))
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
          else if (action === 'favorite') await setFavorite(item.path, true)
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

  const handleDelete = async () => {
    if (!deleteTarget || deleting) return
    setDeleting(true)
    try {
      if (deleteTarget.permanent) await permanentlyDeleteItem(deleteTarget.item.id)
      else await deleteItem(deleteTarget.item.path)
      refresh()
    } catch (requestError) {
      setError(requestError.response?.data?.error || (deleteTarget.permanent ? 'Could not permanently delete item.' : 'Could not move item to Trash.'))
    } finally {
      setDeleting(false)
      setDeleteTarget(null)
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

  const handleFavorite = async (item) => {
    try {
      await setFavorite(item.path, !item.favorite)
      refresh()
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not update favorite.')
    }
  }

  const handleRestore = async (item) => {
    try {
      await restoreItem(item.id)
      refresh()
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Could not restore item.')
    }
  }

  const audioPlaylist = visibleItems.filter((item) => item.type === 'audio')

  return (
    <div className="min-h-screen bg-[#FAFAFA]">
      <Sidebar active={activeNav} onChange={changeNav} storage={storage} storageError={storageError} />
      <main className="md:ml-56">
        <Header path={path} search={search} onSearch={setSearch} view={view} onView={setView} onNewFolder={handleNewFolder} onUpload={() => uploadRef.current?.click()} />
        <input ref={uploadRef} type="file" accept="audio/*,video/*,image/jpeg,image/png,image/gif,image/webp,.txt,text/plain" onChange={handleUpload} className="hidden" />
        <div className="p-4 pb-28 md:p-5 md:pb-28">
          {error && <div className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</div>}
          <div className="mb-3 flex items-end justify-between">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">{activeNav}</p>
              <h1 className="mt-1 text-base font-semibold tracking-tight text-slate-900">{path ? path.split('/').pop() : activeNav}</h1>
            </div>
            <div className="flex items-center gap-3">
              {activeNav === 'Trash' && <button type="button" disabled={bulkBusy || loading || loadError || !items.length} onClick={() => setBulkDelete({ items: [...items], permanent: true })} className="text-xs font-medium text-red-600 hover:text-red-700 disabled:opacity-50">Empty Trash</button>}
              {path && <button onClick={() => setPath(path.split('/').slice(0, -1).join('/'))} className="text-xs text-slate-500 hover:text-slate-900">Back</button>}
            </div>
          </div>
          {selectedItems.length > 0 && <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-white p-2 text-xs">
            <span className="px-1 font-semibold text-slate-700">{selectedItems.length} selected</span>
            {activeNav === 'Trash' ? <>
              <button type="button" disabled={bulkBusy} onClick={() => runBulk('restore', selectedItems)} className="rounded-md px-2 py-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-50">Restore</button>
              <button type="button" disabled={bulkBusy} onClick={() => setBulkDelete({ items: [...selectedItems], permanent: true })} className="rounded-md px-2 py-1.5 text-red-600 hover:bg-red-50 disabled:opacity-50">Delete permanently</button>
            </> : <>
              <button type="button" disabled={bulkBusy} onClick={() => setMoveOpen(true)} className="rounded-md px-2 py-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-50">Move</button>
              <button type="button" disabled={bulkBusy} onClick={handleDownload} className="rounded-md px-2 py-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-50">Download</button>
              <button type="button" disabled={bulkBusy} onClick={() => runBulk('favorite', selectedItems)} className="rounded-md px-2 py-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-50">Favorite</button>
              <button type="button" disabled={bulkBusy} onClick={() => setBulkDelete({ items: [...selectedItems], permanent: false })} className="rounded-md px-2 py-1.5 text-red-600 hover:bg-red-50 disabled:opacity-50">Move to Trash</button>
            </>}
            <button type="button" disabled={bulkBusy} onClick={() => { setSelected(new Set()); anchorRef.current = null }} className="ml-auto rounded-md px-2 py-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-50">Cancel</button>
            {bulkBusy && <span role="status" className="text-slate-400">Processing...</span>}
          </div>}
          {loading ? <p className="py-8 text-center text-xs text-slate-400">Loading files...</p> : !loadError && <FileExplorer items={visibleItems} view={view} trash={activeNav === 'Trash'} showPath={activeNav !== 'All Files'} onOpen={openItem} onRename={setRenameTarget} onDelete={(item) => setDeleteTarget({ item, permanent: false })} onPermanentDelete={(item) => setDeleteTarget({ item, permanent: true })} onFavorite={handleFavorite} onRestore={handleRestore} selected={selected} onSelect={selectItem} onSelectAll={selectAll} audioPath={audioItem?.path} playing={playing} />}
        </div>
      </main>
      <RenameModal item={renameTarget} onClose={() => setRenameTarget(null)} onRename={handleRename} />
      {deleteTarget && <DeleteModal item={deleteTarget.item} permanent={deleteTarget.permanent} deleting={deleting} onClose={() => setDeleteTarget(null)} onDelete={handleDelete} />}
      <VideoPlayerModal item={videoItem} onClose={() => setVideoItem(null)} />
      {imageItem && <ImageModal item={imageItem} onClose={() => setImageItem(null)} />}
      {textItem && <TextModal item={textItem} onClose={() => setTextItem(null)} />}
      {moveOpen && <MoveModal count={selectedItems.length} busy={bulkBusy} onClose={() => setMoveOpen(false)} onMove={(destination) => runBulk('move', selectedItems, destination)} />}
      {bulkDelete && <BulkConfirmModal count={bulkDelete.items.length} permanent={bulkDelete.permanent} busy={bulkBusy} onClose={() => setBulkDelete(null)} onConfirm={() => runBulk(bulkDelete.permanent ? 'permanent' : 'trash', bulkDelete.items)} />}
      <AudioPlayerBar item={audioItem} playlist={audioPlaylist} onSelect={setAudioItem} audioRef={audioRef} playing={playing} onPlayingChange={setPlaying} onToggle={toggleAudio} onError={() => setError('Could not load audio.')} />
    </div>
  )
}
