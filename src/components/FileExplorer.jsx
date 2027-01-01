import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, File, FileText, Folder, Heart, Image as ImageIcon, MoreVertical, Music2, Pause, Play, Video } from 'lucide-react'
import { ActionButtons } from './Header'

export function itemKey(item) {
  return item.id || item.path
}

function nameParts(item) {
  const match = item.name.match(/^(\d{4}-\d{2}-\d{2})-([\s\S]+)$/)
  return { date: match ? match[1] : '', name: match ? match[2] : item.name }
}

function tracks(item) {
  return item.type === 'folder' && Number.isInteger(item.music_count) && item.music_count >= 0 ? item.music_count : null
}

export function sortExplorerItems(items, sort) {
  const value = (item) => {
    if (sort.key === 'date') return nameParts(item).date || null
    if (sort.key === 'tracks') return tracks(item)
    if (sort.key === 'size') return item.type === 'folder' && (!Number.isFinite(item.size) || item.size <= 0) ? null : item.size
    if (sort.key === 'modified') { const time = Date.parse(item.modified_at); return Number.isFinite(time) ? time : null }
    return nameParts(item).name
  }
  return [...items].sort((a, b) => {
    const left = value(a)
    const right = value(b)
    if (left == null || right == null) return left == null ? (right == null ? 0 : 1) : -1
    const result = typeof left === 'string' ? left.localeCompare(right, undefined, { numeric: true, sensitivity: 'base' }) : left - right
    return sort.direction === 'desc' ? -result : result
  })
}

function FilePreview({ item, playing }) {
  const Icon = item.type === 'folder' ? Folder : item.type === 'audio' ? Music2 : item.type === 'video' ? Video : item.type === 'image' ? ImageIcon : item.name.toLowerCase().endsWith('.txt') ? FileText : File
  if (item.type === 'audio') return playing ? <Pause size={16} /> : <><Icon size={16} className="group-hover:hidden" /><Play size={16} className="hidden group-hover:block" /></>
  return <Icon size={16} className={item.type === 'folder' ? 'fill-indigo-50 text-indigo-500' : 'text-slate-500'} />
}

function SelectAll({ items, selected, onSelectAll }) {
  const ref = useRef(null)
  const count = items.filter((item) => selected.has(itemKey(item))).length
  useEffect(() => { if (ref.current) ref.current.indeterminate = count > 0 && count < items.length }, [count, items.length])
  return <input ref={ref} type="checkbox" aria-label="Select all visible items" checked={items.length > 0 && count === items.length} onChange={(event) => onSelectAll(event.target.checked)} className="size-3.5 accent-indigo-600" />
}

const columns = [
  { key: 'select', label: 'Selection', width: 32, min: 28 },
  { key: 'name', label: 'Name', width: 180, min: 120 },
  { key: 'date', label: 'Date', width: 104, min: 90, mobileHidden: true },
  { key: 'tracks', label: 'Tracks', width: 80, min: 72, right: true },
  { key: 'size', label: 'Size', width: 72, min: 56, right: true },
  { key: 'modified', label: 'Modified', width: 144, min: 136, mobileHidden: true },
  { key: 'menu', label: 'Actions', width: 32, min: 28 },
]
const listColumns = 'grid-cols-[var(--select)_minmax(var(--name),var(--name-max))_var(--tracks)_var(--size)_var(--menu)] sm:grid-cols-[var(--select)_minmax(var(--name),var(--name-max))_var(--date)_var(--tracks)_var(--size)_var(--modified)_var(--menu)]'

export default function FileExplorer({ items, view, trash, showPath, onOpen, selected, onSelect, onSelectAll, audioPath, playing, sort, onSort, actions, onUp }) {
  const [widths, setWidths] = useState(() => Object.fromEntries(columns.map((column) => [column.key, column.width])))
  const [nameResized, setNameResized] = useState(false)
  const [focused, setFocused] = useState(null)
  const [menu, setMenu] = useState(null)
  const rowRefs = useRef(new Map())
  const menuRef = useRef(null)
  const variables = { ...Object.fromEntries(columns.map((column) => [`--${column.key}`, `${widths[column.key]}px`])), '--name-max': nameResized ? `${widths.name}px` : '1fr' }
  useEffect(() => {
    if (!menu) return
    menuRef.current?.querySelector('button:not(:disabled)')?.focus()
    const close = (event) => { if (!menuRef.current?.contains(event.target)) setMenu(null) }
    const escape = (event) => { if (event.key === 'Escape') setMenu(null) }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', escape)
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', escape) }
  }, [menu])
  useEffect(() => { setMenu(null); setFocused(null) }, [items, view])

  const showMenu = (event, item) => {
    event.preventDefault()
    event.stopPropagation()
    if (!selected.has(itemKey(item))) onSelect(item, false, false)
    setMenu({ x: Math.max(0, Math.min(event.clientX, window.innerWidth - 194)), y: Math.max(0, Math.min(event.clientY || event.currentTarget.getBoundingClientRect().bottom, window.innerHeight - actions.length * 28 - 10)) })
  }
  const keyboard = (event, item) => {
    if (event.target !== event.currentTarget) return
    const index = items.findIndex((entry) => itemKey(entry) === itemKey(item))
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
      event.preventDefault()
      const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 : Math.max(0, Math.min(items.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1)))
      const next = items[nextIndex]
      setFocused(itemKey(next))
      rowRefs.current.get(itemKey(next))?.focus()
      if (!(event.ctrlKey || event.metaKey)) onSelect(next, event.shiftKey, event.shiftKey)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      if (!trash) onOpen(item)
    } else if (event.key === 'Backspace') {
      event.preventDefault()
      onUp()
    } else if (event.key === 'Delete' || event.key === 'F2') {
      event.preventDefault()
      const action = actions.find((entry) => entry.id === (event.key === 'F2' ? 'rename' : 'delete'))
      if (action && !action.disabled) action.onClick()
    } else if (event.key === ' ' || event.key === 'Spacebar') {
      event.preventDefault()
      onSelect(item, event.shiftKey)
    } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a') {
      event.preventDefault()
      onSelectAll(true)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      onSelectAll(false)
      setMenu(null)
    } else if ((event.shiftKey && event.key === 'F10') || event.key === 'ContextMenu') showMenu(event, item)
  }
  const rowProps = (item, index) => ({
    ref: (element) => { if (element) rowRefs.current.set(itemKey(item), element); else rowRefs.current.delete(itemKey(item)) },
    tabIndex: focused === itemKey(item) || ((!focused || !items.some((entry) => itemKey(entry) === focused)) && index === 0) ? 0 : -1,
    'aria-selected': selected.has(itemKey(item)),
    'aria-label': item.name,
    onFocus: () => setFocused(itemKey(item)),
    onClick: (event) => { if (event.detail < 2) onSelect(item, event.shiftKey, event.ctrlKey || event.metaKey || event.shiftKey) },
    onDoubleClick: () => { if (!trash) onOpen(item) },
    onContextMenu: (event) => showMenu(event, item),
    onKeyDown: (event) => keyboard(event, item),
  })
  const checkbox = (item) => <input type="checkbox" aria-label={`Select ${item.name}`} checked={selected.has(itemKey(item))} onClick={(event) => { event.stopPropagation(); onSelect(item, event.shiftKey) }} onDoubleClick={(event) => event.stopPropagation()} onChange={() => {}} className="size-3.5 shrink-0 accent-indigo-600" />
  const icon = (item) => (
    item.type === 'audio' && !trash ? <button type="button" aria-label={`${playing && audioPath === item.path ? 'Pause' : 'Play'} ${item.name}`} onClick={(event) => { event.stopPropagation(); onOpen(item) }} onDoubleClick={(event) => event.stopPropagation()} className="flex size-4 shrink-0 items-center justify-center text-indigo-600"><FilePreview item={item} playing={playing && audioPath === item.path} /></button> : <span className="flex size-4 shrink-0 items-center justify-center"><FilePreview item={item} /></span>
  )
  const more = (item) => <button type="button" aria-label={`Actions for ${item.name}`} onClick={(event) => showMenu(event, item)} onDoubleClick={(event) => event.stopPropagation()} className="flex h-5 w-5 items-center justify-center rounded text-slate-500 hover:bg-slate-200"><MoreVertical size={16} /></button>
  const resize = (event, column) => {
    event.preventDefault()
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    event.currentTarget.dataset.startX = event.clientX
    event.currentTarget.dataset.startWidth = event.currentTarget.parentElement.getBoundingClientRect().width
  }
  const resizeWidth = (column, width) => {
    if (column.key === 'name') setNameResized(true)
    setWidths((previous) => ({ ...previous, [column.key]: Math.max(column.min, Math.min(1600, width)) }))
  }
  const moveResize = (event, column) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
    resizeWidth(column, Number(event.currentTarget.dataset.startWidth) + event.clientX - Number(event.currentTarget.dataset.startX))
  }
  const keyResize = (event, column) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return
    event.preventDefault()
    event.stopPropagation()
    resizeWidth(column, event.currentTarget.parentElement.getBoundingClientRect().width + (event.key === 'ArrowRight' ? 10 : -10))
  }
  const header = (
    <div role="row" className={`sticky top-0 z-10 grid ${listColumns} h-7 border-b border-slate-300 bg-slate-100 text-xs font-semibold text-slate-600`}>
      {columns.map((column) => <div key={column.key} role="columnheader" aria-sort={column.key === sort.key ? (sort.direction === 'asc' ? 'ascending' : 'descending') : ['select', 'menu'].includes(column.key) ? undefined : 'none'} className={`relative flex min-w-0 items-center px-2 ${column.mobileHidden ? 'hidden sm:flex' : ''} ${column.right ? 'justify-end' : ''}`}>
        {column.key === 'select' ? <SelectAll items={items} selected={selected} onSelectAll={onSelectAll} /> : column.key === 'menu' ? <span className="sr-only">Actions</span> : <button type="button" onClick={() => onSort({ key: column.key, direction: sort.key === column.key && sort.direction === 'asc' ? 'desc' : 'asc' })} className={`flex h-full min-w-0 items-center gap-1 ${column.right ? 'justify-end' : ''}`}><span className="truncate">{column.label}</span>{sort.key === column.key && (sort.direction === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}</button>}
        <span role="separator" aria-label={`Resize ${column.label} column`} aria-orientation="vertical" aria-valuemin={column.min} aria-valuemax={1600} aria-valuenow={column.key === 'name' && !nameResized ? undefined : widths[column.key]} tabIndex={0} onPointerDown={(event) => resize(event, column)} onPointerMove={(event) => moveResize(event, column)} onPointerUp={(event) => event.currentTarget.releasePointerCapture(event.pointerId)} onKeyDown={(event) => keyResize(event, column)} className="absolute -right-1 top-0 z-20 h-full w-2 cursor-col-resize touch-none border-r border-slate-200 hover:bg-indigo-300/60 focus:bg-indigo-300/60" />
      </div>)}
    </div>
  )
  return (
    <>
      {view === 'list' ? (
        <div role="grid" aria-label="Files" aria-multiselectable="true" style={variables} className="min-w-[368px] sm:min-w-[620px]">
          {header}
          {items.map((item, index) => {
            const parts = nameParts(item)
            const cell = 'flex min-w-0 items-center overflow-hidden px-2 py-1'
            return <div key={itemKey(item)} role="row" {...rowProps(item, index)} className={`group grid ${listColumns} h-7 cursor-default border-b border-slate-100 leading-[19px] outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-indigo-500 ${selected.has(itemKey(item)) ? 'bg-indigo-100 text-indigo-950 hover:bg-indigo-100' : playing && audioPath === item.path && !trash ? 'bg-indigo-50 hover:bg-indigo-100' : index % 2 ? 'bg-slate-50/60 hover:bg-slate-100' : 'bg-white hover:bg-slate-100'}`}>
              <div role="gridcell" className={cell}>{checkbox(item)}</div>
              <div role="gridcell" className={`${cell} gap-2`} title={showPath ? `${item.name}\n/${item.path}` : item.name}>{icon(item)}<span className="truncate">{parts.name}</span>{item.favorite && <Heart size={12} aria-label="Favorite" className="shrink-0 fill-rose-500 text-rose-500" />}</div>
              <div role="gridcell" className={`${cell} hidden whitespace-nowrap text-xs tabular-nums text-slate-500 sm:flex`}>{parts.date || '—'}</div>
              <div role="gridcell" className={`${cell} justify-end text-xs tabular-nums text-slate-500`} title={tracks(item) === null && item.type === 'folder' ? 'Music count unavailable' : undefined}>{tracks(item) ?? '—'}</div>
              <div role="gridcell" className={`${cell} justify-end whitespace-nowrap text-xs tabular-nums text-slate-500`}>{item.type === 'folder' && (!Number.isFinite(item.size) || item.size <= 0) ? '—' : formatSize(item.size)}</div>
              <div role="gridcell" className={`${cell} hidden whitespace-nowrap text-xs tabular-nums text-slate-500 sm:flex`}>{formatDate(item.modified_at)}</div>
              <div role="gridcell" className={cell}>{more(item)}</div>
            </div>
          })}
        </div>
      ) : <div role="grid" aria-label="Files" aria-multiselectable="true" className="grid grid-cols-2 gap-1 p-1 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7">
        <label className="col-span-full flex h-7 items-center gap-2 px-2 text-xs"><SelectAll items={items} selected={selected} onSelectAll={onSelectAll} />Select all</label>
        {items.map((item, index) => <div key={itemKey(item)} role="row" {...rowProps(item, index)} title={item.name} className={`group min-w-0 rounded border p-2 outline-none focus-visible:ring-1 focus-visible:ring-indigo-500 ${selected.has(itemKey(item)) ? 'border-indigo-300 bg-indigo-100' : playing && audioPath === item.path && !trash ? 'border-indigo-200 bg-indigo-50' : 'border-slate-200 hover:bg-slate-50'}`}><div role="gridcell"><div className="mb-1 flex items-center gap-2">{checkbox(item)}{icon(item)}<span className="ml-auto">{more(item)}</span></div><p className="truncate">{item.name}</p><p className="truncate text-xs text-slate-500">{item.type === 'folder' ? `${tracks(item) ?? '—'} tracks` : formatSize(item.size)}</p><p className="truncate text-xs tabular-nums text-slate-400">{formatDate(item.modified_at)}</p></div></div>)}
      </div>}
      {!items.length && <p className="p-4 text-center text-xs text-slate-500">{trash ? 'Trash is empty' : 'No files found'}</p>}
      {menu && <div ref={menuRef} role="dialog" aria-label="Item actions" style={{ left: menu.x, top: menu.y }} className="fixed z-40 w-48 rounded border border-slate-300 bg-white p-1"><ActionButtons actions={actions} menu onDone={() => setMenu(null)} /></div>}
    </>
  )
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
  const pad = (number) => String(number).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}
