import { ChevronRight, Grid2X2, List, Plus, Search, Upload } from 'lucide-react'

export default function Header({ path, search, onSearch, view, onView, onNewFolder, onUpload }) {
  const crumbs = ['Home', ...path.split('/').filter(Boolean)]

  return (
    <header className="sticky top-0 z-10 h-12 border-b border-slate-200 bg-white/95 px-4 backdrop-blur md:px-5">
      <div className="flex h-full items-center gap-2">
        <div className="hidden min-w-0 flex-1 items-center overflow-hidden lg:flex">
          {crumbs.map((crumb, index) => (
            <div key={`${crumb}-${index}`} className="flex min-w-0 items-center">
              {index > 0 && <ChevronRight size={14} className="mx-1 text-slate-400" />}
              <button className={`truncate text-xs ${index === crumbs.length - 1 ? 'font-semibold text-slate-900' : 'text-slate-500'}`}>
                {crumb}
              </button>
            </div>
          ))}
        </div>
        <label className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-md border border-slate-200 px-3 lg:max-w-56">
          <Search size={14} className="shrink-0 text-slate-400" />
          <input
            value={search}
            onChange={(event) => onSearch(event.target.value)}
            placeholder="Search files & folders..."
            className="w-full bg-transparent text-xs outline-none placeholder:text-slate-400"
          />
        </label>
        <div className="flex h-8 items-center rounded-md border border-slate-200 p-0.5">
          <button aria-label="Grid view" aria-pressed={view === 'grid'} onClick={() => onView('grid')} className={`rounded p-1.5 ${view === 'grid' ? 'bg-slate-100 text-slate-900' : 'text-slate-400'}`}>
            <Grid2X2 size={14} />
          </button>
          <button aria-label="List view" aria-pressed={view === 'list'} onClick={() => onView('list')} className={`rounded p-1.5 ${view === 'list' ? 'bg-slate-100 text-slate-900' : 'text-slate-400'}`}>
            <List size={14} />
          </button>
        </div>
        <button onClick={onNewFolder} aria-label="New Folder" className="flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-slate-200 px-2 text-xs font-medium hover:bg-slate-50 sm:px-3">
          <Plus size={14} /> <span className="hidden sm:inline">New Folder</span>
        </button>
        <button onClick={onUpload} aria-label="Upload" className="flex h-8 shrink-0 items-center gap-1.5 rounded-md bg-slate-900 px-2 text-xs font-semibold text-white hover:bg-slate-800 sm:px-3">
          <Upload size={14} /> <span className="hidden sm:inline">Upload</span>
        </button>
      </div>
    </header>
  )
}
