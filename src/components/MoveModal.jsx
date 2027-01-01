import { useEffect, useRef, useState } from 'react'
import { Folder } from 'lucide-react'
import { getFiles } from '../api/api'

export default function MoveModal({ count, busy, onClose, onMove }) {
  const dialogRef = useRef(null)
  const [path, setPath] = useState('')
  const [folders, setFolders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const dialog = dialogRef.current
    dialog.showModal()
    return () => dialog.close()
  }, [])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    getFiles(path).then((items) => {
      if (active) setFolders(items.filter((item) => item.type === 'folder'))
    }).catch((requestError) => {
      if (active) setError(requestError.response?.data?.error || 'Could not load folders.')
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [path])

  return (
    <dialog ref={dialogRef} aria-labelledby="move-title" onCancel={(event) => { event.preventDefault(); if (!busy) onClose() }} className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-slate-200 bg-white p-5 text-slate-900 shadow-xl backdrop:bg-slate-950/30">
      <h2 id="move-title" className="text-sm font-semibold">Move {count} {count === 1 ? 'item' : 'items'}</h2>
      <p className="mt-1 break-all text-xs text-slate-500">Destination: /{path}</p>
      <div className="mt-3 h-48 overflow-auto rounded-md border border-slate-200 p-1">
        {path && <button type="button" disabled={busy} onClick={() => setPath(path.split('/').slice(0, -1).join('/'))} className="block w-full rounded-md px-2 py-2 text-left text-xs text-slate-600 hover:bg-slate-50">.. (parent folder)</button>}
        {loading ? <p className="p-2 text-xs text-slate-400">Loading folders...</p> : error ? <p role="alert" className="p-2 text-xs text-red-600">{error}</p> : !folders.length ? <p className="p-2 text-xs text-slate-400">No subfolders.</p> : folders.map((folder) => (
          <button key={folder.path} type="button" disabled={busy} onClick={() => setPath(folder.path)} className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-xs text-slate-700 hover:bg-slate-50"><Folder size={16} /><span className="truncate">{folder.name}</span></button>
        ))}
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" autoFocus disabled={busy} onClick={onClose} className="h-8 rounded-md border border-slate-200 px-3 text-xs text-slate-700 disabled:opacity-50">Cancel</button>
        <button type="button" disabled={busy || loading || !!error} onClick={() => onMove(path)} className="h-8 rounded-md bg-slate-900 px-3 text-xs font-semibold text-white disabled:opacity-50">{busy ? 'Moving...' : 'Move here'}</button>
      </div>
    </dialog>
  )
}
