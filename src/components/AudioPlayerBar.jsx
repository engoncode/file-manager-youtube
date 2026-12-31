import { useEffect, useRef, useState } from 'react'
import { Pause, Play, SkipBack, SkipForward, Volume2 } from 'lucide-react'

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '0:00'
  const minutes = Math.floor(seconds / 60)
  return `${minutes}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`
}

export default function AudioPlayerBar({ item, playlist, onSelect }) {
  const audioRef = useRef(null)
  const [playing, setPlaying] = useState(false)
  const [current, setCurrent] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(0.8)

  useEffect(() => {
    if (!item) return
    setCurrent(0)
    setPlaying(true)
  }, [item])

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume
  }, [volume])

  if (!item) return null

  const move = (direction) => {
    if (!playlist.length) return
    const index = playlist.findIndex((file) => file.path === item.path)
    onSelect(playlist[(index + direction + playlist.length) % playlist.length])
  }

  return (
    <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white px-4 py-2 md:left-56 md:px-5">
      <audio
        ref={audioRef}
        src={item.url}
        autoPlay
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(event) => setCurrent(event.currentTarget.currentTime)}
        onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
        onEnded={() => move(1)}
      />
      <div className="grid h-14 grid-cols-[minmax(0,220px)_1fr_minmax(0,180px)] items-center gap-4">
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold">{item.name.replace(/\.[^.]+$/, '')}</p>
          <p className="truncate text-[11px] text-slate-400">Media Library</p>
        </div>
        <div className="flex min-w-0 items-center gap-2">
          <button onClick={() => move(-1)} aria-label="Previous" className="text-slate-500"><SkipBack size={18} /></button>
          <button onClick={() => playing ? audioRef.current?.pause() : audioRef.current?.play()} aria-label={playing ? 'Pause' : 'Play'} className="flex size-9 shrink-0 items-center justify-center rounded-full bg-slate-900 text-white">
            {playing ? <Pause size={16} /> : <Play size={16} />}
          </button>
          <button onClick={() => move(1)} aria-label="Next" className="text-slate-500"><SkipForward size={18} /></button>
          <span className="ml-2 hidden text-xs text-slate-500 sm:block">{formatTime(current)}</span>
          <input aria-label="Seek" type="range" min="0" max={duration || 0} step="0.1" value={current} onChange={(event) => { const value = Number(event.target.value); audioRef.current.currentTime = value; setCurrent(value) }} className="h-1 min-w-16 flex-1 accent-slate-900" />
          <span className="hidden text-xs text-slate-500 sm:block">{formatTime(duration)}</span>
        </div>
        <div className="hidden items-center justify-end gap-2 sm:flex">
          <Volume2 size={17} className="text-slate-400" />
          <input aria-label="Volume" type="range" min="0" max="1" step="0.05" value={volume} onChange={(event) => setVolume(Number(event.target.value))} className="w-24 accent-slate-900" />
        </div>
      </div>
    </div>
  )
}
