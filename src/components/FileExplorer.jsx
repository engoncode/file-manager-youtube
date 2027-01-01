import { useEffect, useRef, useState } from 'react'
import { File, FileText, Folder, Heart, Image as ImageIcon, MoreVertical, Music2, Pause, Play, Video } from 'lucide-react'

export function itemKey(item) {
  return item.id || item.path
}

function FilePreview({ item, playing }) {
  const [failed, setFailed] = useState(false)
  if (item.type === 'audio') {
    return (
      <span className="relative flex size-[18px] shrink-0 items-center justify-center text-indigo-600">
        {playing ? <Pause size={18} aria-hidden="true" /> : <><Music2 size={18} className="group-hover:hidden" /><Play size={18} className="hidden group-hover:block" /></>}
      </span>
    )
  }
  if (item.type === 'image' && item.url && !failed) {
    return <img src={item.url} alt="" loading="lazy" onError={() => setFailed(true)} className="size-9 shrink-0 rounded-md bg-slate-100 object-cover" />
  }
  const Icon = item.type === 'folder' ? Folder : item.type === 'video' ? Video : item.type === 'image' ? ImageIcon : item.name.toLowerCase().endsWith('.txt') ? FileText : File
  return <Icon size={18} className="shrink-0 text-slate-500" />
}

function SelectAll({ items, selected, onSelectAll }) {
  const ref = useRef(null)
  const count = items.filter((item) => selected.has(itemKey(item))).length
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = count > 0 && count < items.length
  }, [count, items.length])
  return <input ref={ref} type="checkbox" aria-label="Select all visible items" checked={items.length > 0 && count === items.length} onChange={(event) => onSelectAll(event.target.checked)} className="size-4 accent-slate-900" />
}

function SelectionCheckbox({ item, selected, anySelected, onSelect }) {
  return (
    <input
      type="checkbox"
      aria-label={`Select ${item.name}`}
      checked={selected}
      onClick={(event) => { event.stopPropagation(); onSelect(item, event.shiftKey) }}
      onChange={() => {}}
      className={`size-4 shrink-0 accent-slate-900 focus:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100 ${anySelected ? 'opacity-100' : 'opacity-0'}`}
    />
  )
}

export default function FileExplorer({ items, view, trash, showPath, onOpen, onRename, onDelete, onPermanentDelete, onFavorite, onRestore, selected, onSelect, onSelectAll, audioPath, playing }) {
  const [menu, setMenu] = useState(null)
  const listColumns = trash
    ? 'grid-cols-[20px_minmax(0,1fr)_auto] sm:grid-cols-[20px_minmax(0,1fr)_80px_120px_auto]'
    : 'grid-cols-[20px_minmax(0,1fr)_32px] sm:grid-cols-[20px_minmax(0,1fr)_80px_120px_32px]'

  if (!items.length) {
    return <div className="flex min-h-56 flex-col items-center justify-center text-center"><Folder size={28} className="mb-3 text-slate-300" /><p className="text-xs font-semibold">{trash ? 'Trash is empty' : 'No files found'}</p></div>
  }

  const openButton = (item, grid) => (
    <button
      type="button"
      disabled={trash}
      aria-label={item.name}
      aria-description={item.type === 'folder' && !trash ? musicCountLabel(item) : undefined}
      aria-pressed={item.type === 'audio' && !trash ? playing && audioPath === item.path : undefined}
      onClick={(event) => { event.stopPropagation(); onOpen(item) }}
      className={grid ? 'flex min-h-24 w-full min-w-0 flex-col items-start p-3 text-left' : 'flex min-w-0 items-center gap-2.5 text-left'}
    >
      <span className={grid ? 'pl-6' : ''}><FilePreview item={item} playing={playing && audioPath === item.path} /></span>
      <span className={grid ? 'mt-4 w-full min-w-0' : 'min-w-0'}>
        <span className="flex min-w-0 items-center gap-1"><span className="truncate text-xs font-medium text-slate-800" title={item.name}>{item.name}</span>{item.favorite && <Heart size={12} className="shrink-0 fill-current text-rose-500" aria-label="Favorite" />}{!grid && !trash && item.type === 'folder' && <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">{musicCountLabel(item)}</span>}</span>
        {grid && <span className="mt-1 block w-full truncate text-[11px] text-slate-400">{formatMetadata(item, trash)}</span>}
        {showPath && <span className="block truncate text-[11px] text-slate-400">{item.path}</span>}
      </span>
    </button>
  )

  if (view === 'list') {
    return (
      <div className="rounded-lg border border-slate-200/80 bg-white">
        <div className={`grid ${listColumns} items-center gap-2 border-b border-slate-200 px-3 py-2 text-[11px] font-medium text-slate-400`}>
          <SelectAll items={items} selected={selected} onSelectAll={onSelectAll} />
          <span>Name</span><span className="hidden sm:block">Size</span><span className="hidden sm:block">Modified</span><span />
        </div>
        {items.map((item) => (
          <div
            key={itemKey(item)}
            onClick={() => { if (!trash && item.type === 'audio') onOpen(item) }}
            className={`group grid ${listColumns} items-center gap-2 border-b border-slate-100 px-3 py-2 last:border-0 hover:bg-slate-50 ${!trash && item.type === 'audio' ? 'cursor-pointer' : ''} ${playing && audioPath === item.path && !trash ? 'bg-indigo-50' : ''}`}
          >
            <SelectionCheckbox item={item} selected={selected.has(itemKey(item))} anySelected={selected.size > 0} onSelect={onSelect} />
            {openButton(item, false)}
            <span className="hidden text-[11px] text-slate-400 sm:block">{item.type === 'folder' ? '—' : formatSize(item.size)}</span>
            <span className="hidden text-[11px] text-slate-400 sm:block">{formatDate(item.modified_at)}</span>
            <div onClick={(event) => event.stopPropagation()}>{trash ? <TrashActions item={item} onRestore={onRestore} onPermanentDelete={onPermanentDelete} /> : <Menu item={item} menu={menu} setMenu={setMenu} onRename={onRename} onDelete={onDelete} onFavorite={onFavorite} />}</div>
          </div>
        ))}
      </div>
    )
  }

  return (
    <>
      <label className="mb-3 flex w-fit items-center gap-2 text-xs text-slate-500"><SelectAll items={items} selected={selected} onSelectAll={onSelectAll} /> Select all</label>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7">
        {items.map((item) => (
          <div key={itemKey(item)} onClick={() => { if (!trash && item.type === 'audio') onOpen(item) }} className={`group relative min-w-0 rounded-lg border border-slate-200/80 bg-white transition-colors hover:border-slate-300 hover:bg-slate-50/70 ${!trash && item.type === 'audio' ? 'cursor-pointer' : ''} ${playing && audioPath === item.path && !trash ? 'border-indigo-200 bg-indigo-50' : ''}`}>
            <div className="absolute left-3 top-3 z-10"><SelectionCheckbox item={item} selected={selected.has(itemKey(item))} anySelected={selected.size > 0} onSelect={onSelect} /></div>
            {openButton(item, true)}
            {trash ? <div onClick={(event) => event.stopPropagation()} className="border-t border-slate-100 p-2"><TrashActions item={item} onRestore={onRestore} onPermanentDelete={onPermanentDelete} /></div> : (
              <div onClick={(event) => event.stopPropagation()} className="absolute right-2 top-2"><Menu item={item} menu={menu} setMenu={setMenu} onRename={onRename} onDelete={onDelete} onFavorite={onFavorite} /></div>
            )}
          </div>
        ))}
      </div>
    </>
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
  const key = itemKey(item)
  return (
    <div className="relative">
      <button aria-label={`Actions for ${item.name}`} aria-expanded={menu === key} onClick={() => setMenu(menu === key ? null : key)} className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-900"><MoreVertical size={16} /></button>
      {menu === key && <div className="absolute right-0 top-7 z-20 w-40 rounded-lg border border-slate-200 bg-white p-1 text-xs">
        <button onClick={() => { onFavorite(item); setMenu(null) }} className="w-full rounded-md px-2.5 py-1.5 text-left hover:bg-slate-50">{item.favorite ? 'Remove favorite' : 'Add to favorites'}</button>
        <button onClick={() => { onRename(item); setMenu(null) }} className="w-full rounded-md px-2.5 py-1.5 text-left hover:bg-slate-50">Rename</button>
        <button onClick={() => { onDelete(item); setMenu(null) }} className="w-full rounded-md px-2.5 py-1.5 text-left text-red-600 hover:bg-red-50">Move to Trash</button>
      </div>}
    </div>
  )
}

function musicCountLabel(item) {
  if (!Number.isInteger(item.music_count) || item.music_count < 0) return 'Music count unavailable'
  return `${item.music_count} ${item.music_count === 1 ? 'song' : 'songs'}`
}

function formatMetadata(item, trash) {
  if (item.type === 'folder') return [!trash && musicCountLabel(item), `Modified ${formatDate(item.modified_at)}`].filter(Boolean).join(' • ')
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
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(date)
}
