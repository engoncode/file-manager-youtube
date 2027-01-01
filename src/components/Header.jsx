import { ArrowLeft, ArrowRight, ArrowUp, ChevronRight, Grid2X2, Home, List, PanelLeft, Search, Vault } from 'lucide-react'

export function ActionButtons({ actions, menu = false, onDone }) {
  return actions.map(({ id, label, icon: Icon, disabled, onClick, danger }) => (
    <button key={id} type="button" disabled={disabled} onClick={() => { onClick(); onDone?.() }} className={`flex h-7 shrink-0 items-center gap-1.5 rounded px-2 text-xs disabled:cursor-default disabled:opacity-40 ${menu ? 'w-full text-left' : ''} ${danger ? 'text-red-700 hover:bg-red-50' : 'text-slate-700 hover:bg-slate-100'}`}>
      <Icon size={16} aria-hidden="true" />{label}
    </button>
  ))
}

export default function Header({ search, onSearch, view, onView, onToggleSidebar }) {
  return (
    <header className="flex h-10 shrink-0 items-center gap-2 border-b border-slate-200 bg-white px-2">
      <button type="button" aria-label="Toggle sidebar" onClick={onToggleSidebar} className="flex size-7 items-center justify-center rounded text-slate-500 hover:bg-slate-100"><PanelLeft size={16} /></button>
      <div className="mr-2 flex shrink-0 items-center gap-2 font-semibold"><Vault size={16} /><span>Media Vault</span></div>
      <label className="flex h-7 min-w-0 max-w-md flex-1 items-center gap-2 rounded border border-slate-200 px-2">
        <Search size={16} className="shrink-0 text-slate-400" />
        <input aria-label="Search files & folders" value={search} onChange={(event) => onSearch(event.target.value)} placeholder="Search files & folders..." className="min-w-0 w-full bg-transparent text-[13px] outline-none placeholder:text-slate-400" />
      </label>
      <div className="ml-auto flex h-7 shrink-0 items-center rounded border border-slate-200">
        {[['grid', Grid2X2, 'Grid view'], ['list', List, 'List view']].map(([mode, Icon, label]) => (
          <button key={mode} type="button" aria-label={label} aria-pressed={view === mode} onClick={() => onView(mode)} className={`flex h-full w-7 items-center justify-center rounded ${view === mode ? 'bg-slate-100 text-slate-900' : 'text-slate-400'}`}><Icon size={16} /></button>
        ))}
      </div>
    </header>
  )
}

export function ExplorerToolbar({ actions, busy }) {
  return <div aria-label="File actions" role="toolbar" className="flex h-9 shrink-0 items-center gap-0.5 overflow-x-auto border-b border-slate-200 bg-slate-50 px-1"><ActionButtons actions={actions} />{busy && <span role="status" className="px-2 text-xs text-slate-500">Processing...</span>}</div>
}

export function PathBar({ path, activeNav, onNavigate, onUp, onBack, onForward, canBack, canForward }) {
  const parts = path.split('/').filter(Boolean)
  const buttonClass = 'flex size-7 shrink-0 items-center justify-center rounded text-slate-600 hover:bg-slate-100 disabled:opacity-30'
  return (
    <nav aria-label="Folder path" className="flex h-8 shrink-0 items-center gap-0.5 overflow-hidden border-b border-slate-200 bg-white px-1">
      <button type="button" aria-label="Home" onClick={() => onNavigate('All Files', '')} className={buttonClass}><Home size={16} /></button>
      <button type="button" aria-label="Up" disabled={!path} onClick={onUp} className={buttonClass}><ArrowUp size={16} /></button>
      <button type="button" aria-label="Back" disabled={!canBack} onClick={onBack} className={buttonClass}><ArrowLeft size={16} /></button>
      <button type="button" aria-label="Forward" disabled={!canForward} onClick={onForward} className={buttonClass}><ArrowRight size={16} /></button>
      <div className="ml-1 flex min-w-0 items-center overflow-x-auto whitespace-nowrap text-xs">
        <button type="button" onClick={() => onNavigate(activeNav, '')} className="shrink-0 rounded px-1 hover:bg-slate-100">{activeNav}</button>
        {parts.map((part, index) => <span key={`${part}-${index}`} className="flex min-w-0 items-center"><ChevronRight size={14} className="shrink-0 text-slate-400" /><button type="button" title={part} onClick={() => onNavigate('All Files', parts.slice(0, index + 1).join('/'))} className="max-w-64 truncate rounded px-1 hover:bg-slate-100">{part}</button></span>)}
      </div>
    </nav>
  )
}
