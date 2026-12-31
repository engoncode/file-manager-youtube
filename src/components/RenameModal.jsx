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
      <form onSubmit={submit} className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-semibold">Rename {item.type === 'folder' ? 'folder' : 'file'}</h2>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-900"><X size={18} /></button>
        </div>
        <input autoFocus value={name} onChange={(event) => { setName(event.target.value); setError('') }} onKeyDown={(event) => { if (event.key === 'Escape') onClose() }} className="h-11 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-slate-900" />
        {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="h-10 rounded-lg border border-slate-200 px-4 text-sm font-medium">Cancel</button>
          <button type="submit" className="h-10 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white">Save</button>
        </div>
      </form>
    </div>
  )
}
