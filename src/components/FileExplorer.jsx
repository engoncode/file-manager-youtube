import { useState } from 'react'
import { File, FileText, Folder, Heart, Image as ImageIcon, MoreVertical, Music2, Video } from 'lucide-react'

function FileIcon({ item }) {
  if (item.type === 'folder') return <Folder size={18} className="shrink-0 text-slate-600" />
  if (item.type === 'audio') return <Music2 size={18} className="shrink-0 text-indigo-600" />
  if (item.type === 'video') return <Video size={18} className="shrink-0 text-slate-600" />
  if (item.type === 'image') return <ImageIcon size={18} className="shrink-0 text-slate-600" />
  if (item.name.toLowerCase().endsWith('.txt')) return <FileText size={18} className="shrink-0 text-slate-600" />
  return <File size={18} className="shrink-0 text-slate-400" />
}

function FilePreview({ item }) {
  const [failed, setFailed] = useState(false)
  if (item.type === 'image' && item.url && !failed) {
    return <img src={item.url} alt="" loading="lazy" onError={() => setFailed(true)} className="size-9 shrink-0 rounded-md bg-slate-100 object-cover" />
  }
  return <FileIcon item={item} />
}

export default function FileExplorer({ items, view, trash, showPath, onOpen, onRename, onDelete, onPermanentDelete, onFavorite, onRestore }) {
  const [menu, setMenu] = useState(null)
  const listColumns = trash
    ? 'grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1fr)_80px_120px_auto]'
    : 'grid-cols-[minmax(0,1fr)_32px] sm:grid-cols-[minmax(0,1fr)_80px_120px_32px]'

  if (!items.length) {
    return (
      <div className="flex min-h-56 flex-col items-center justify-center text-center">
        <Folder size={28} className="mb-3 text-slate-300" />
        <p className="text-xs font-semibold">{trash ? 'Trash is empty' : 'No files found'}</p>
      </div>
    )
  }

  if (view === 'list') {
    return (
      <div className="rounded-lg border border-slate-200/80 bg-white">
        <div className={`grid ${listColumns} border-b border-slate-200 px-3 py-2 text-[11px] font-medium text-slate-400`}>
          <span>Name</span><span className="hidden sm:block">Size</span><span className="hidden sm:block">Modified</span><span />
        </div>
        {items.map((item) => (
          <div key={item.id || item.path} className={`group grid ${listColumns} items-center border-b border-slate-100 px-3 py-2 last:border-0 hover:bg-slate-50`}>
            <button disabled={trash} onClick={() => onOpen(item)} className="flex min-w-0 items-center gap-2.5 text-left">
              <FilePreview item={item} />
              <span className="min-w-0">
                <span className="flex min-w-0 items-center gap-1"><span className="truncate text-xs font-medium text-slate-800">{item.name}</span>{item.favorite && <Heart size={12} className="shrink-0 fill-current text-rose-500" aria-label="Favorite" />}</span>
                {showPath && <span className="block truncate text-[11px] text-slate-400">{item.path}</span>}
              </span>
            </button>
            <span className="hidden text-[11px] text-slate-400 sm:block">{item.type === 'folder' ? '—' : formatSize(item.size)}</span>
            <span className="hidden text-[11px] text-slate-400 sm:block">{formatDate(item.modified_at)}</span>
            {trash ? <TrashActions item={item} onRestore={onRestore} onPermanentDelete={onPermanentDelete} /> : <Menu item={item} menu={menu} setMenu={setMenu} onRename={onRename} onDelete={onDelete} onFavorite={onFavorite} />}
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7">
      {items.map((item) => (
        <div key={item.id || item.path} className="group relative min-w-0 rounded-lg border border-slate-200/80 bg-white transition-colors hover:border-slate-300 hover:bg-slate-50/70">
          <button disabled={trash} onClick={() => onOpen(item)} className="flex min-h-24 w-full min-w-0 flex-col items-start p-3 text-left">
            <FilePreview item={item} />
            <span className="mt-4 flex w-full min-w-0 items-center gap-1 text-xs font-medium text-slate-800" title={item.name}><span className="truncate">{item.name}</span>{item.favorite && <Heart size={12} className="shrink-0 fill-current text-rose-500" aria-label="Favorite" />}</span>
            <span className="mt-1 w-full truncate text-[11px] text-slate-400">{formatMetadata(item)}</span>
            {showPath && <span className="mt-1 w-full truncate text-[11px] text-slate-400">{item.path}</span>}
          </button>
          {trash ? <div className="border-t border-slate-100 p-2"><TrashActions item={item} onRestore={onRestore} onPermanentDelete={onPermanentDelete} /></div> : (
            <div className="absolute right-2 top-2">
              <Menu item={item} menu={menu} setMenu={setMenu} onRename={onRename} onDelete={onDelete} onFavorite={onFavorite} />
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

function TrashActions({ item, onRestore, onPermanentDelete }) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      <button type="button" aria-label={`Restore ${item.name}`} onClick={() => onRestore(item)} className="rounded-md px-2 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100">Restore</button>
      <button type="button" aria-label={`Delete ${item.name} permanently`} onClick={() => onPermanentDelete(item)} className="rounded-md px-2 py-1.5 text-[11px] font-medium text-red-600 hover:bg-red-50">Delete permanently</button>
    </div>
  )
}

function Menu({ item, menu, setMenu, onRename, onDelete, onFavorite }) {
  const key = item.id || item.path
  return (
    <div className="relative">
      <button aria-label={`Actions for ${item.name}`} aria-expanded={menu === key} onClick={() => setMenu(menu === key ? null : key)} className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-900">
        <MoreVertical size={16} />
      </button>
      {menu === key && (
        <div className="absolute right-0 top-7 z-20 w-40 rounded-lg border border-slate-200 bg-white p-1 text-xs">
          <button onClick={() => { onFavorite(item); setMenu(null) }} className="w-full rounded-md px-2.5 py-1.5 text-left hover:bg-slate-50">{item.favorite ? 'Remove favorite' : 'Add to favorites'}</button>
          <button onClick={() => { onRename(item); setMenu(null) }} className="w-full rounded-md px-2.5 py-1.5 text-left hover:bg-slate-50">Rename</button>
          <button onClick={() => { onDelete(item); setMenu(null) }} className="w-full rounded-md px-2.5 py-1.5 text-left text-red-600 hover:bg-red-50">Move to Trash</button>
        </div>
      )}
    </div>
  )
}

function formatMetadata(item) {
  if (item.type === 'folder') return `Modified ${formatDate(item.modified_at)}`
  const extension = item.name.includes('.') ? item.name.split('.').pop().toUpperCase() : ''
  return [formatSize(item.size), extension].filter(Boolean).join(' • ')
}

function formatSize(bytes = 0) {
  if (!bytes) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  return `${(bytes / 1024 ** index).toFixed(index ? 1 : 0)} ${units[index]}`
}

function formatDate(value) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value))
}
