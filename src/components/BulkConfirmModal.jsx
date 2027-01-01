import { useEffect, useRef } from 'react'
import { Trash2 } from 'lucide-react'

export default function BulkConfirmModal({ count, permanent, busy, onClose, onConfirm }) {
  const dialogRef = useRef(null)
  useEffect(() => {
    const dialog = dialogRef.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog ref={dialogRef} aria-labelledby="bulk-delete-title" aria-describedby="bulk-delete-description" onCancel={(event) => { event.preventDefault(); if (!busy) onClose() }} className="m-auto w-[calc(100%-2rem)] max-w-sm rounded border border-slate-200 bg-white p-3 text-slate-900 backdrop:bg-slate-950/30">
      <div className="flex items-start gap-3">
        <div className="flex size-7 shrink-0 items-center justify-center rounded bg-red-50 text-red-600"><Trash2 size={16} /></div>
        <div>
          <h2 id="bulk-delete-title" className="text-sm font-semibold">{permanent ? 'Delete permanently?' : 'Move to Trash?'}</h2>
          <p id="bulk-delete-description" className="mt-1 text-xs leading-relaxed text-slate-500">{count} {count === 1 ? 'item' : 'items'} will be {permanent ? 'permanently deleted. This cannot be undone.' : 'moved to Trash. You can restore them later.'}</p>
        </div>
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <button type="button" autoFocus disabled={busy} onClick={onClose} className="h-7 rounded border border-slate-200 px-2 text-xs text-slate-700 disabled:opacity-50">Cancel</button>
        <button type="button" disabled={busy} onClick={onConfirm} className="h-7 rounded bg-red-600 px-2 text-xs font-semibold text-white disabled:opacity-50">{busy ? 'Deleting...' : permanent ? 'Delete permanently' : 'Move to Trash'}</button>
      </div>
    </dialog>
  )
}
