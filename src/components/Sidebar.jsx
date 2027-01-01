import { useEffect, useState } from 'react'
import { ChevronDown, ChevronRight, Folder, Heart, Music2, Trash2, Video } from 'lucide-react'
import { getFiles } from '../api/api'

const items = [
  { label: 'All Files', icon: Folder },
  { label: 'Music', icon: Music2 },
  { label: 'Videos', icon: Video },
  { label: 'Favorites', icon: Heart },
  { label: 'Trash', icon: Trash2 },
]

function formatBytes(bytes) {
  if (bytes === 0) return '0 B'
  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB']
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  return `${(bytes / 1024 ** index).toFixed(index ? 1 : 0)} ${units[index]}`
}

function FolderTree({ path, currentPath, active, onOpen, revision }) {
  const [folders, setFolders] = useState([])
  const [expanded, setExpanded] = useState(() => new Set())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    let activeRequest = true
    setLoading(true)
    setError('')
    getFiles(path).then((data) => {
      if (activeRequest) setFolders(data.filter((item) => item.type === 'folder').sort((a, b) => a.name.localeCompare(b.name)))
    }).catch((requestError) => {
      if (activeRequest) setError(requestError.response?.data?.error || 'Could not load folders.')
    }).finally(() => { if (activeRequest) setLoading(false) })
    return () => { activeRequest = false }
  }, [path, revision, retry])
  if (loading) return <p role="status" className="px-2 py-1 text-xs text-slate-400">Loading folders...</p>
  if (error) return <div className="px-2 py-1 text-xs text-red-700"><p role="alert">{error}</p><button type="button" onClick={() => setRetry((value) => value + 1)} className="underline">Retry</button></div>
  return (
    <ul role="group">
      {folders.map((folder) => {
        const open = expanded.has(folder.path)
        return (
          <li key={folder.path}>
            <div className={`flex h-7 items-center rounded ${active && currentPath === folder.path ? 'bg-indigo-100 text-indigo-900' : 'text-slate-600 hover:bg-slate-100'}`}>
              <button type="button" aria-label={`${open ? 'Collapse' : 'Expand'} ${folder.name}`} aria-expanded={open} onClick={() => setExpanded((previous) => { const next = new Set(previous); if (open) next.delete(folder.path); else next.add(folder.path); return next })} className="flex size-6 shrink-0 items-center justify-center">{open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</button>
              <button type="button" title={folder.name} onClick={() => onOpen(folder.path)} className="flex h-7 min-w-0 flex-1 items-center gap-1.5 pr-2 text-left"><Folder size={16} className="shrink-0 fill-indigo-50 text-indigo-500" /><span className="truncate">{folder.name}</span></button>
            </div>
            {open && <div className="ml-3 border-l border-slate-200 pl-1"><FolderTree path={folder.path} currentPath={currentPath} active={active} onOpen={onOpen} revision={revision} /></div>}
          </li>
        )
      })}
    </ul>
  )
}

export default function Sidebar({ active, path, onChange, onOpen, storage, storageError, revision, open }) {
  const [width, setWidth] = useState(200)
  const percentage = storage ? Math.round((storage.used / storage.total) * 1000) / 10 : null
  const resize = (event) => {
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  return (
    <aside aria-label="Library sidebar" style={{ width }} className={`${open ? 'flex' : 'hidden'} relative shrink-0 flex-col border-r border-slate-200 bg-slate-50 max-md:absolute max-md:inset-y-0 max-md:left-0 max-md:z-20`}>
      <div className="min-h-0 flex-1 overflow-auto p-1">
        <nav aria-label="Library">
          {items.map(({ label, icon: Icon }) => <div key={label} className={label === 'Trash' ? 'mt-1 border-t border-slate-200 pt-1' : ''}><button type="button" onClick={() => onChange(label)} className={`flex h-7 w-full items-center gap-2 rounded px-2 text-left ${active === label && !path ? 'bg-indigo-100 font-medium text-indigo-900' : 'text-slate-600 hover:bg-slate-100'}`}><Icon size={16} />{label}</button></div>)}
        </nav>
        <div className="mb-1 mt-2 border-t border-slate-200 px-2 pt-2 text-xs font-semibold text-slate-500">Folders</div>
        <FolderTree path="" currentPath={path} active={active === 'All Files'} onOpen={onOpen} revision={revision} />
      </div>
      <div className="border-t border-slate-200 p-2 text-xs text-slate-500">
        <div className="mb-1 flex justify-between"><span>Disk storage</span>{storage && <span className="tabular-nums">{percentage}%</span>}</div>
        {storage ? <><progress aria-label="Disk storage used" aria-valuetext={`${formatBytes(storage.used)} of ${formatBytes(storage.total)} used`} value={storage.used} max={storage.total} className="block h-1 w-full accent-slate-600" /><p className="mt-1 truncate" title="Filesystem usage includes other files and Trash">{formatBytes(storage.used)} / {formatBytes(storage.total)}</p></> : <p role={storageError ? 'alert' : 'status'}>{storageError ? `Storage unavailable: ${storageError}` : 'Loading storage...'}</p>}
      </div>
      <div role="separator" aria-label="Resize sidebar" aria-orientation="vertical" aria-valuemin={160} aria-valuemax={360} aria-valuenow={width} tabIndex={0} onPointerDown={resize} onPointerMove={(event) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) setWidth(Math.max(160, Math.min(360, event.clientX))) }} onPointerUp={(event) => event.currentTarget.releasePointerCapture(event.pointerId)} onKeyDown={(event) => { if (['ArrowLeft', 'ArrowRight'].includes(event.key)) { event.preventDefault(); setWidth((value) => Math.max(160, Math.min(360, value + (event.key === 'ArrowRight' ? 10 : -10)))) } }} className="absolute -right-1 top-0 z-10 h-full w-2 cursor-col-resize touch-none hover:bg-indigo-200/60 focus:bg-indigo-200/60" />
    </aside>
  )
}
