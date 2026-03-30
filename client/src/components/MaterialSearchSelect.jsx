/**
 * MaterialSearchSelect
 * 
 * A fully-featured searchable dropdown for picking a material.
 * Replaces all plain <select> elements that list materials.
 * 
 * Props:
 *   value        - selected material _id (string)
 *   onChange     - (materialId, materialObject) => void
 *   placeholder  - optional placeholder text
 *   className    - optional extra class on wrapper
 *   disabled     - boolean
 *   showCategory - show category badge in results (default true)
 *   showUnit     - show unit in results (default true)
 *   categoryFilter - restrict to a specific category string
 */

import { useState, useEffect, useRef, useCallback } from 'react'
import { FiSearch, FiX, FiChevronDown, FiPackage } from 'react-icons/fi'
import api from '../services/api'

const categoryColor = {
  Labour:     'bg-orange-100 text-orange-700',
  Civil:      'bg-blue-100 text-blue-700',
  Structural: 'bg-purple-100 text-purple-700',
  Plumbing:   'bg-cyan-100 text-cyan-700',
  Finishing:  'bg-pink-100 text-pink-700',
  Electrical: 'bg-yellow-100 text-yellow-700',
  Other:      'bg-gray-100 text-gray-500',
}

// Debounce helper
const useDebounce = (value, delay = 300) => {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(t)
  }, [value, delay])
  return debounced
}

export default function MaterialSearchSelect({
  value,
  onChange,
  placeholder = 'Search material…',
  className = '',
  disabled = false,
  showCategory = true,
  showUnit = true,
  categoryFilter = '',
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [selected, setSelected] = useState(null)   // full material object for display
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)

  const wrapperRef = useRef(null)
  const inputRef   = useRef(null)
  const listRef    = useRef(null)

  const debouncedQuery = useDebounce(query, 280)

  // ── Fetch selected material label on mount / value change ──────────────────
  useEffect(() => {
    if (!value) { setSelected(null); return }
    if (selected?._id === value) return
    api.get(`/materials/${value}`)
      .then(r => setSelected(r.data.data))
      .catch(() => setSelected(null))
  }, [value])

  // ── Fetch results when query or page changes ───────────────────────────────
  const fetchResults = useCallback(async (q, pg) => {
    setLoading(true)
    try {
      const params = { page: pg, limit: 20 }
      if (q.trim())       params.search   = q.trim()
      if (categoryFilter) params.category = categoryFilter
      const { data } = await api.get('/materials', { params })
      if (pg === 1) {
        setResults(data.data)
      } else {
        setResults(prev => [...prev, ...data.data])
      }
      setHasMore(pg < (data.pagination?.pages ?? 1))
    } catch {
      setResults([])
    } finally {
      setLoading(false)
    }
  }, [categoryFilter])

  useEffect(() => {
    if (!open) return
    setPage(1)
    fetchResults(debouncedQuery, 1)
  }, [debouncedQuery, open, fetchResults])

  // Load more when page increments
  useEffect(() => {
    if (page === 1) return
    fetchResults(debouncedQuery, page)
  }, [page])

  // ── Close on outside click ─────────────────────────────────────────────────
  useEffect(() => {
    const handler = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  // ── Keyboard navigation ────────────────────────────────────────────────────
  const [cursor, setCursor] = useState(-1)

  const handleKeyDown = (e) => {
    if (!open) { if (e.key === 'Enter' || e.key === 'ArrowDown') { setOpen(true); return } }
    if (e.key === 'Escape') { setOpen(false); return }
    if (e.key === 'ArrowDown') { setCursor(c => Math.min(c + 1, results.length - 1)); return }
    if (e.key === 'ArrowUp')   { setCursor(c => Math.max(c - 1, 0)); return }
    if (e.key === 'Enter' && cursor >= 0 && results[cursor]) {
      pick(results[cursor])
    }
  }

  useEffect(() => {
    if (cursor >= 0 && listRef.current) {
      const item = listRef.current.querySelector(`[data-idx="${cursor}"]`)
      item?.scrollIntoView({ block: 'nearest' })
    }
  }, [cursor])

  // ── Open dropdown ──────────────────────────────────────────────────────────
  const handleOpen = () => {
    if (disabled) return
    setOpen(true)
    setQuery('')
    setCursor(-1)
    setTimeout(() => inputRef.current?.focus(), 50)
  }

  // ── Pick a material ────────────────────────────────────────────────────────
  const pick = (material) => {
    setSelected(material)
    setOpen(false)
    setQuery('')
    onChange(material._id, material)
  }

  // ── Clear selection ────────────────────────────────────────────────────────
  const clear = (e) => {
    e.stopPropagation()
    setSelected(null)
    onChange('', null)
  }

  // ── Scroll to load more ────────────────────────────────────────────────────
  const handleScroll = (e) => {
    const el = e.target
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 40 && hasMore && !loading) {
      setPage(p => p + 1)
    }
  }

  return (
    <div ref={wrapperRef} className={`relative ${className}`}>
      {/* Trigger button */}
      <div
        onClick={handleOpen}
        className={`flex items-center gap-2 border rounded-lg px-3 py-2 cursor-pointer transition-colors text-sm
          ${disabled ? 'bg-gray-100 cursor-not-allowed opacity-60' : 'bg-white hover:border-primary-400'}
          ${open ? 'border-primary-500 ring-2 ring-primary-100' : 'border-gray-300'}`}
      >
        <FiPackage className="w-4 h-4 text-gray-400 flex-shrink-0" />
        <span className={`flex-1 truncate ${selected ? 'text-gray-800' : 'text-gray-400'}`}>
          {selected ? (
            <span className="flex items-center gap-2">
              <span className="font-medium truncate">{selected.name}</span>
              {showUnit && <span className="badge bg-gray-100 text-gray-500 text-xs flex-shrink-0">{selected.unit}</span>}
              {showCategory && (
                <span className={`badge text-xs flex-shrink-0 ${categoryColor[selected.category] ?? 'bg-gray-100 text-gray-500'}`}>
                  {selected.category}
                </span>
              )}
            </span>
          ) : placeholder}
        </span>
        {selected && !disabled ? (
          <button onClick={clear} className="p-0.5 rounded hover:bg-gray-200 flex-shrink-0">
            <FiX className="w-3.5 h-3.5 text-gray-400" />
          </button>
        ) : (
          <FiChevronDown className={`w-4 h-4 text-gray-400 flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
        )}
      </div>

      {/* Dropdown */}
      {open && (
        <div className="absolute z-50 mt-1 w-full min-w-[320px] bg-white border border-gray-200 rounded-xl shadow-xl overflow-hidden">
          {/* Search input */}
          <div className="p-2 border-b border-gray-100">
            <div className="relative">
              <FiSearch className="absolute left-2.5 top-2.5 w-4 h-4 text-gray-400" />
              <input
                ref={inputRef}
                className="w-full pl-8 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-400 focus:border-transparent"
                placeholder="Type to search by name…"
                value={query}
                onChange={e => { setQuery(e.target.value); setCursor(-1) }}
                onKeyDown={handleKeyDown}
                autoComplete="off"
              />
              {query && (
                <button onClick={() => setQuery('')} className="absolute right-2.5 top-2.5">
                  <FiX className="w-4 h-4 text-gray-400 hover:text-gray-600" />
                </button>
              )}
            </div>
          </div>

          {/* Results list */}
          <div
            ref={listRef}
            className="overflow-y-auto"
            style={{ maxHeight: 280 }}
            onScroll={handleScroll}
          >
            {loading && results.length === 0 ? (
              <div className="flex items-center justify-center py-8 text-gray-400 text-sm gap-2">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary-500" />
                Searching…
              </div>
            ) : results.length === 0 ? (
              <div className="py-8 text-center text-gray-400 text-sm">
                {query ? `No materials matching "${query}"` : 'No materials found'}
              </div>
            ) : (
              <>
                {results.map((m, i) => (
                  <div
                    key={m._id}
                    data-idx={i}
                    onClick={() => pick(m)}
                    className={`flex items-center gap-3 px-4 py-2.5 cursor-pointer transition-colors
                      ${m._id === value ? 'bg-primary-50' : ''}
                      ${cursor === i ? 'bg-gray-100' : 'hover:bg-gray-50'}`}
                  >
                    {/* Category colour strip */}
                    <div className={`w-1 h-8 rounded-full flex-shrink-0 ${
                      m.category === 'Labour'     ? 'bg-orange-400' :
                      m.category === 'Civil'      ? 'bg-blue-400'   :
                      m.category === 'Structural' ? 'bg-purple-400' :
                      m.category === 'Plumbing'   ? 'bg-cyan-400'   :
                      m.category === 'Finishing'  ? 'bg-pink-400'   :
                      m.category === 'Electrical' ? 'bg-yellow-400' : 'bg-gray-300'
                    }`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-800 truncate">{m.name}</p>
                      <p className="text-xs text-gray-400">{m.category} · per {m.unit}</p>
                    </div>
                    {m._id === value && (
                      <span className="text-primary-600 text-xs font-semibold flex-shrink-0">✓ selected</span>
                    )}
                  </div>
                ))}
                {/* Load more */}
                {hasMore && (
                  <div className="py-2 text-center">
                    {loading ? (
                      <span className="text-xs text-gray-400">Loading more…</span>
                    ) : (
                      <button
                        onClick={() => setPage(p => p + 1)}
                        className="text-xs text-primary-600 hover:text-primary-700 font-medium"
                      >
                        Load more results
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Footer */}
          <div className="px-4 py-2 border-t border-gray-100 bg-gray-50 flex items-center justify-between">
            <span className="text-xs text-gray-400">
              {loading ? 'Searching…' : `${results.length} result${results.length !== 1 ? 's' : ''}${hasMore ? '+' : ''}`}
            </span>
            <span className="text-xs text-gray-400">↑↓ to navigate · Enter to select · Esc to close</span>
          </div>
        </div>
      )}
    </div>
  )
}
