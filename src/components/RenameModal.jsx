import { useEffect, useState } from 'react'
import { X } from 'lucide-react'

export default function RenameModal({ item, onClose, onRename }) {
  const [name, setName] = useState(item?.name || '')
  const [error, setError] = useState('')

  useEffect(() => setName(item?.name || ''), [item])

  const submit = (event) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) return setError('Name cannot be empty.')
    if (trimmed.includes('/') || trimmed.includes('\\')) return setError('Name contains a forbidden character.')
    onRename(trimmed)
  }

  if (!item) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/20 p-4" role="dialog" aria-modal="true">
      <form onSubmit={submit} className="w-full max-w-sm rounded border border-slate-200 bg-white p-3">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">Rename {item.type === 'folder' ? 'folder' : 'file'}</h2>
          <button type="button" aria-label="Close rename" onClick={onClose} className="flex size-7 items-center justify-center text-slate-400 hover:text-slate-900"><X size={16} /></button>
        </div>
        <input aria-label="New name" autoFocus value={name} onChange={(event) => { setName(event.target.value); setError('') }} onKeyDown={(event) => { if (event.key === 'Escape') onClose() }} className="h-7 w-full rounded border border-slate-300 px-2 text-[13px] outline-none focus:border-slate-900" />
        {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
        <div className="mt-3 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="h-7 rounded border border-slate-200 px-2 text-xs font-medium">Cancel</button>
          <button type="submit" className="h-7 rounded bg-slate-900 px-2 text-xs font-semibold text-white">Save</button>
        </div>
      </form>
    </div>
  )
}
