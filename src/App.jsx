import { useEffect, useMemo, useRef, useState } from 'react'
import Sidebar from './components/Sidebar'
import Header from './components/Header'
import FileExplorer from './components/FileExplorer'
import RenameModal from './components/RenameModal'
import DeleteModal from './components/DeleteModal'
import AudioPlayerBar from './components/AudioPlayerBar'
import VideoPlayerModal from './components/VideoPlayerModal'
import ImageModal from './components/ImageModal'
import TextModal from './components/TextModal'
import { createFolder, deleteItem, getFavorites, getFiles, getStorage, getStreamUrl, getTrash, permanentlyDeleteItem, renameItem, restoreItem, setFavorite, uploadFile } from './api/api'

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
  const [videoItem, setVideoItem] = useState(null)
  const [imageItem, setImageItem] = useState(null)
  const [textItem, setTextItem] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [revision, setRevision] = useState(0)
  const [storage, setStorage] = useState(null)
  const [storageError, setStorageError] = useState('')
  const [error, setError] = useState('')
  const uploadRef = useRef(null)

  const visibleItems = useMemo(() => {
    return items.filter((item) => item.name.toLowerCase().includes(search.trim().toLowerCase()))
  }, [items, search])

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
    setError('')
    const request = activeNav === 'Favorites' ? getFavorites()
      : activeNav === 'Trash' ? getTrash()
        : getFiles(path, '', activeNav === 'Music' ? 'audio' : activeNav === 'Videos' ? 'video' : '')
    request.then((data) => {
      if (active) setItems(data.map((item) => ({ ...item, url: ['audio', 'video', 'image'].includes(item.type) && activeNav !== 'Trash' ? getStreamUrl(item.path) : undefined })))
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
    if (item.type === 'audio') setAudioItem(item)
    if (item.type === 'video') setVideoItem(item)
    if (item.type === 'image') setImageItem(item)
    if (item.type !== 'folder' && item.name.toLowerCase().endsWith('.txt')) setTextItem(item)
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
            {path && <button onClick={() => setPath(path.split('/').slice(0, -1).join('/'))} className="text-xs text-slate-500 hover:text-slate-900">Back</button>}
          </div>
          {loading ? <p className="py-8 text-center text-xs text-slate-400">Loading files...</p> : !loadError && <FileExplorer items={visibleItems} view={view} trash={activeNav === 'Trash'} showPath={activeNav !== 'All Files'} onOpen={openItem} onRename={setRenameTarget} onDelete={(item) => setDeleteTarget({ item, permanent: false })} onPermanentDelete={(item) => setDeleteTarget({ item, permanent: true })} onFavorite={handleFavorite} onRestore={handleRestore} />}
        </div>
      </main>
      <RenameModal item={renameTarget} onClose={() => setRenameTarget(null)} onRename={handleRename} />
      {deleteTarget && <DeleteModal item={deleteTarget.item} permanent={deleteTarget.permanent} deleting={deleting} onClose={() => setDeleteTarget(null)} onDelete={handleDelete} />}
      <VideoPlayerModal item={videoItem} onClose={() => setVideoItem(null)} />
      {imageItem && <ImageModal item={imageItem} onClose={() => setImageItem(null)} />}
      {textItem && <TextModal item={textItem} onClose={() => setTextItem(null)} />}
      <AudioPlayerBar item={audioItem} playlist={audioPlaylist} onSelect={setAudioItem} />
    </div>
  )
}
