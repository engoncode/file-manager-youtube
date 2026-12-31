import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'

export default function VideoPlayerModal({ item, onClose }) {
  const ref = useRef(null)

  useEffect(() => {
    const handleKey = (event) => event.key === 'Escape' && onClose()
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [onClose])

  if (!item) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-5xl">
        <div className="mb-3 flex items-center justify-between text-white">
          <p className="truncate text-sm font-medium">{item.name}</p>
          <button onClick={onClose} aria-label="Close video" className="rounded-lg p-2 hover:bg-white/10"><X size={20} /></button>
        </div>
        <video ref={ref} src={item.url} controls autoPlay className="aspect-video w-full rounded-xl bg-black" />
      </div>
    </div>
  )
}
