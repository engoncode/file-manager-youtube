import { Folder, Heart, Music2, Trash2, Video, Vault } from 'lucide-react'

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

export default function Sidebar({ active, onChange, storage, storageError }) {
  const percentage = storage ? Math.round((storage.used / storage.total) * 1000) / 10 : null
  return (
    <>
    <nav aria-label="Library" className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-white px-3 py-2 md:hidden">
      {items.map(({ label, icon: Icon }) => (
        <button key={label} onClick={() => onChange(label)} className={`flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs ${active === label ? 'bg-slate-100 font-semibold text-slate-900' : 'text-slate-500'}`}>
          <Icon size={15} />{label}
        </button>
      ))}
    </nav>
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-56 flex-col border-r border-slate-200 bg-white md:flex">
      <div className="flex h-12 items-center gap-2 border-b border-slate-100 px-4">
        <div className="flex size-7 items-center justify-center rounded-md bg-slate-900 text-white">
          <Vault size={15} />
        </div>
        <span className="text-[13px] font-semibold tracking-tight">Media Vault</span>
      </div>
      <nav className="flex-1 space-y-1 px-3 pt-3">
        {items.map(({ label, icon: Icon }) => (
          <div key={label} className={label === 'Trash' ? 'mt-3 border-t border-slate-200 pt-3' : ''}>
          <button
            onClick={() => onChange(label)}
            className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] transition-colors ${
              active === label
                ? 'bg-slate-100 font-semibold text-slate-900'
                : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Icon size={16} />
            {label}
          </button>
          </div>
        ))}
      </nav>
      <div className="m-3 rounded-lg border border-slate-200 p-3">
        <div className="mb-2 flex justify-between text-[11px]">
          <span className="font-medium text-slate-700">Disk storage</span>
          {storage && <span className="text-slate-500">{percentage}%</span>}
        </div>
        {storage ? (
          <>
            <progress aria-label="Disk storage used" aria-valuetext={`${formatBytes(storage.used)} of ${formatBytes(storage.total)} used`} value={storage.used} max={storage.total} className="block h-1.5 w-full overflow-hidden rounded-full accent-slate-900 [&::-webkit-progress-bar]:rounded-full [&::-webkit-progress-bar]:bg-slate-100 [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-slate-900" />
            <p className="mt-2 text-[11px] text-slate-500">{formatBytes(storage.used)} of {formatBytes(storage.total)} used</p>
            <p className="mt-1 text-[11px] text-slate-400">Includes other files and Trash</p>
          </>
        ) : <p className="text-[11px] text-slate-400" role={storageError ? 'alert' : 'status'}>{storageError ? `Storage unavailable: ${storageError}` : 'Loading storage...'}</p>}
      </div>
    </aside>
    </>
  )
}
