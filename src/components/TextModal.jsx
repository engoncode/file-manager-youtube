import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { getTextFile } from '../api/api'

export default function TextModal({ item, onClose }) {
  const dialogRef = useRef(null)
  const [content, setContent] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const dialog = dialogRef.current
    const controller = new AbortController()
    dialog.showModal()
    getTextFile(item.path, controller.signal).then(setContent).catch((requestError) => {
      if (!controller.signal.aborted) setError(requestError.message || 'Could not load text file.')
    })
    return () => {
      controller.abort()
      dialog.close()
    }
  }, [item.path])

  return (
    <dialog ref={dialogRef} aria-labelledby="text-title" onCancel={(event) => { event.preventDefault(); onClose() }} className="m-auto w-[calc(100%-2rem)] max-w-3xl rounded-lg border border-slate-200 bg-white p-4 text-slate-900 shadow-xl backdrop:bg-slate-950/30">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 id="text-title" className="truncate text-xs font-semibold">{item.name}</h2>
        <button autoFocus type="button" aria-label="Close text preview" onClick={onClose} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100"><X size={18} /></button>
      </div>
      {error ? <p role="alert" className="py-8 text-center text-xs text-red-600">Could not load text file: {error}</p>
        : content === null ? <p className="py-8 text-center text-xs text-slate-400">Loading text file...</p>
          : content === '' ? <p className="py-8 text-center text-xs text-slate-400">This file is empty.</p>
            : <pre className="max-h-[70vh] overflow-auto whitespace-pre-wrap break-words rounded-md bg-slate-50 p-3 font-mono text-xs leading-relaxed text-slate-700">{content}</pre>}
    </dialog>
  )
}
