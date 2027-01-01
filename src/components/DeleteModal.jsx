import { useEffect, useRef } from 'react'
import { Trash2 } from 'lucide-react'

export default function DeleteModal({ item, permanent, deleting, onClose, onDelete }) {
  const dialogRef = useRef(null)
  const cancelRef = useRef(null)

  useEffect(() => {
    const dialog = dialogRef.current
    dialog.showModal()
    cancelRef.current.focus()
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="delete-title"
      aria-describedby="delete-description"
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          if (!deleting) onClose()
        }
      }}
      onCancel={(event) => {
        event.preventDefault()
        if (!deleting) onClose()
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-xl border border-slate-200 bg-white p-5 text-slate-900 shadow-xl backdrop:bg-slate-950/30"
    >
      <div className="flex items-start gap-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600">
          <Trash2 size={18} aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <h2 id="delete-title" className="text-sm font-semibold">{permanent ? 'Delete permanently?' : `Move ${item.type === 'folder' ? 'folder' : 'file'} to Trash?`}</h2>
          <p id="delete-description" className="mt-1 break-words text-xs leading-relaxed text-slate-500">
            {permanent && '1 item: '}<span className="font-medium text-slate-700">{item.name}</span> will be {permanent ? 'permanently deleted' : 'moved to Trash'}
            {item.type === 'folder' ? ' along with its contents' : ''}. {permanent ? 'This cannot be undone.' : 'You can restore it later.'}
          </p>
        </div>
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <button ref={cancelRef} type="button" disabled={deleting} onClick={onClose} className="h-8 rounded-md border border-slate-200 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50">
          Cancel
        </button>
        <button type="button" disabled={deleting} onClick={onDelete} className="h-8 rounded-md bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50">
          {deleting ? (permanent ? 'Deleting...' : 'Moving...') : (permanent ? 'Delete permanently' : 'Move to Trash')}
        </button>
      </div>
    </dialog>
  )
}
