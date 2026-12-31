import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'

export default function ImageModal({ item, onClose }) {
  const dialogRef = useRef(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const dialog = dialogRef.current
    dialog.showModal()
    return () => dialog.close()
  }, [])

  return (
    <dialog ref={dialogRef} aria-labelledby="image-title" onCancel={(event) => { event.preventDefault(); onClose() }} className="m-auto w-[calc(100%-2rem)] max-w-5xl rounded-lg bg-slate-950 p-4 text-white backdrop:bg-slate-950/85">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 id="image-title" className="truncate text-xs font-medium">{item.name}</h2>
        <button autoFocus type="button" aria-label="Close image" onClick={onClose} className="rounded-md p-1.5 hover:bg-white/10"><X size={18} /></button>
      </div>
      {failed ? <p className="p-8 text-center text-xs text-slate-300">Could not load image.</p> : <img src={item.url} alt={item.name} onError={() => setFailed(true)} className="mx-auto max-h-[75vh] max-w-full object-contain" />}
    </dialog>
  )
}
