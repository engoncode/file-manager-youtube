import { Folder, Heart, Music2, Trash2, Video, Vault } from 'lucide-react'

const items = [
  { label: 'All Files', icon: Folder },
  { label: 'Music', icon: Music2 },
  { label: 'Videos', icon: Video },
  { label: 'Favorites', icon: Heart },
  { label: 'Trash', icon: Trash2 },
]

export default function Sidebar({ active, onChange }) {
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
          <button
            key={label}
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
        ))}
      </nav>
      <div className="m-3 rounded-lg border border-slate-200 p-3">
        <div className="mb-2 flex justify-between text-[11px]">
          <span className="font-medium text-slate-700">Storage</span>
          <span className="text-slate-500">62%</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full w-[62%] rounded-full bg-slate-900" />
        </div>
        <p className="mt-2 text-[11px] text-slate-400">62 GB of 100 GB</p>
      </div>
    </aside>
    </>
  )
}
