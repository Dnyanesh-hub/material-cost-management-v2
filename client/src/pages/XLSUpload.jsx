import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import {
  FiUploadCloud, FiCheckCircle, FiAlertCircle, FiInfo,
  FiDatabase, FiDollarSign, FiEye, FiSearch, FiLayers,
  FiChevronDown, FiX, FiFileText
} from 'react-icons/fi'
import api from '../services/api'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext'

// ─────────────────────────────────────────────────────────────────────────────
// Shared parsing helpers (mirrors backend logic exactly)
// ─────────────────────────────────────────────────────────────────────────────
const normalizeUnit = (raw = '') => {
  const r = raw.toLowerCase().trim()
  if (r.includes('day') || r === 'd') return 'day'
  if (r.includes('1000 nos') || r.includes('1000 no')) return 'piece'
  if (r.includes('cum') || r.includes('cmt') || r.includes('m3')) return 'm3'
  if (r.startsWith('kg') || r.includes('kgs')) return 'kg'
  if (r.includes('quintal')) return 'quintal'
  if (r.includes('tonne') || (r.startsWith('mt') && !r.includes('mtr'))) return 'ton'
  if (r.includes('rmt') || r.includes('metre') || r.includes('meter')) return 'rmt'
  if (r.includes('sqm') || r.includes('sq.m')) return 'sqm'
  if (r.includes('bag')) return 'bag'
  if (r.includes('ltr') || r.includes('litre') || r.includes('liter')) return 'liter'
  if (r.includes('nos') || r.includes('no.') || r.includes('each')) return 'piece'
  return 'piece'
}

const CATEGORY_KEYWORDS = [
  ['LABOUR RATES', 'Labour'], ['LABOR RATES', 'Labour'], ['SKILLED WORKMEN', 'Labour'],
  ['PUBLIC HEALTH', 'Plumbing'], ['SLUICE VALVE', 'Plumbing'], ['BUTTERFLY VALVE', 'Plumbing'],
  ['DUCTILE IRON', 'Plumbing'], ['HDPE PIPE', 'Plumbing'], ['G.I. PIPE', 'Plumbing'],
  ['AC PIPE', 'Plumbing'], ['RCC PIPE', 'Plumbing'], ['SEWER', 'Plumbing'],
  ['PVC PIPE', 'Plumbing'], ['CI PIPE', 'Plumbing'], ['GRP PIPE', 'Plumbing'],
  ['PRE-STRESSED', 'Plumbing'], ['RUBBER RING', 'Plumbing'],
  ['ELECTRICAL', 'Electrical'], ['WIRING', 'Electrical'],
  ['GRANITE', 'Finishing'], ['MARBLE', 'Finishing'], ['CUDDAPAH', 'Finishing'],
  ['SHAHABAD', 'Finishing'], ['CERAMIC TILE', 'Finishing'], ['FALSE CEILING', 'Finishing'],
  ['GYPBOARD', 'Finishing'], ['LAMINATED SHEET', 'Finishing'], ['PARTICLE BOARD', 'Finishing'],
  ['FLUSH DOOR', 'Finishing'], ['PAINT', 'Finishing'], ['GLASS', 'Finishing'],
  ['GLAZING', 'Finishing'], ['PARTITION', 'Finishing'], ['EPOXY', 'Finishing'],
  ['WALL PANELING', 'Finishing'], ['PVC DOOR', 'Finishing'], ['ALUMINIUM', 'Finishing'],
  ['MILD STEEL', 'Structural'], ['STRUCTURAL STEEL', 'Structural'],
  ['SCAFFOLDING', 'Structural'], ['SCAFFOLD', 'Structural'], ['LIFT CHARGE', 'Structural'],
  ['STONE', 'Civil'], ['ROAD WORK', 'Civil'], ['ROAD MATERIAL', 'Civil'],
  ['EARTH WORK', 'Civil'], ['QUARRYING', 'Civil'], ['BLASTING', 'Civil'],
  ['DISMANTLING', 'Civil'], ['CLEARING SITE', 'Civil'], ['LIME', 'Civil'],
  ['CEMENT', 'Civil'], ['MORTAR', 'Civil'], ['CONCRETE', 'Civil'],
  ['MASONRY', 'Civil'], ['BRICK', 'Civil'], ['AEROCON', 'Civil'],
  ['FLYASH', 'Civil'], ['TIMBER', 'Civil'], ['ROOFING', 'Civil'],
  ['BAILING OUT WATER', 'Civil'], ['BUILDING ITEM', 'Civil'], ['RATES OF MATERIAL', 'Civil'],
  ['ROAD', 'Civil'], ['METAL', 'Structural'],
]

const detectCategory = (desc = '', current) => {
  const u = desc.toUpperCase()
  for (const [kw, cat] of CATEGORY_KEYWORDS) if (u.includes(kw)) return cat
  return current
}

const categoryColor = {
  Labour: 'bg-orange-100 text-orange-700', Civil: 'bg-blue-100 text-blue-700',
  Structural: 'bg-purple-100 text-purple-700', Plumbing: 'bg-cyan-100 text-cyan-700',
  Finishing: 'bg-pink-100 text-pink-700', Electrical: 'bg-yellow-100 text-yellow-700',
  Other: 'bg-gray-100 text-gray-600',
}

const SKIP_EXACT = new Set(['3','4','5','1','2','Description','Details','Unit','S.S. Item No.'])
const SKIP_STARTS = ['NOTE','Note','note','S. No','Sl. No','S.S. Item','Details','Description','COMMON MATERIAL']
const shouldSkip = (d) => {
  if (!d || d.length < 2 || d.length > 200) return true
  if (SKIP_EXACT.has(d)) return true
  return SKIP_STARTS.some(p => d.startsWith(p))
}

// Parse as rate-book sheet (Index-style: col3=desc, col5=rate)
const parseRateSheet = (aoa) => {
  const items = []
  let cat = 'Civil', parentDesc = ''
  for (const row of aoa) {
    const col1 = String(row[1] ?? '').trim()
    const col2 = String(row[2] ?? '').trim()
    const col3 = String(row[3] ?? '').trim()
    const col4 = String(row[4] ?? '').trim()
    const col5 = String(row[5] ?? '').trim()
    const rate = parseFloat(col5)
    if (isNaN(rate) || rate <= 0) {
      if (col3 && col3.length > 3) {
        cat = detectCategory(col3, cat)
        if (!col3.startsWith('(') && !col3.startsWith('Note') && !col3.startsWith('NOTE'))
          parentDesc = col3
      }
      continue
    }
    if (shouldSkip(col3)) continue
    let name = col3
    const isDim = parentDesc && col3.length < 50 && (
      col3.toLowerCase().includes('mm') || col3.toLowerCase().includes('dia') ||
      ['white','blue','red','black','grey','green','brown'].includes(col3.toLowerCase().trim()) ||
      /^\d/.test(col3)
    )
    if (isDim) name = `${parentDesc} - ${col3}`
    const ssCode = (col2 && !SKIP_EXACT.has(col2)) ? col2 : col1
    items.push({ ssCode, name: name.slice(0, 200), unit: normalizeUnit(col4), unitRaw: col4, category: cat, rate })
  }
  return items
}

// Parse as work-analysis sheet (PH-style: col0=code, col2=desc, col4=qty, col5=rate, col6=amt)
const parseWorkSheet = (aoa) => {
  const items = []
  let parentCode = '', parentDesc = ''
  for (const row of aoa) {
    const indexCode = String(row[0] ?? '').trim()
    const desc = String(row[2] ?? '').trim()
    const unitRaw = String(row[3] ?? '').trim()
    const qty = parseFloat(String(row[4] ?? ''))
    const rate = parseFloat(String(row[5] ?? ''))
    const amount = parseFloat(String(row[6] ?? ''))
    if (indexCode && indexCode !== 'Index-code') { parentCode = indexCode; parentDesc = desc }
    if (!desc || desc.length < 3 || ['1','2','3','4','5','6','7'].includes(desc)) continue
    if (isNaN(qty) && isNaN(rate) && isNaN(amount)) continue
    items.push({
      workItemCode: parentCode, workItemDesc: parentDesc.slice(0, 120),
      componentDescription: desc.slice(0, 120), unit: normalizeUnit(unitRaw),
      quantity: isNaN(qty) ? null : qty, rate: isNaN(rate) ? null : rate,
      amount: isNaN(amount) ? null : amount,
    })
  }
  return items
}

// Auto-detect what kind of sheet this probably is
const autoDetectRole = (name) => {
  const n = name.toLowerCase()
  if (n.includes('index') || n.includes('rate') || n.includes('material') || n.includes('labour')) return 'ratebook'
  if (n.includes('ph') || n.includes('work') || n.includes('analysis') || n.includes('item')) return 'reference'
  return 'ratebook'
}

// Sheet role options
const ROLES = [
  { value: 'ratebook',  label: '📊 Rate Book',        desc: 'Import as materials & rates into DB', color: 'text-blue-700 bg-blue-50 border-blue-200' },
  { value: 'reference', label: '🔧 Work Analysis',     desc: 'Preview only — not stored',          color: 'text-purple-700 bg-purple-50 border-purple-200' },
  { value: 'skip',      label: '⏭ Skip',               desc: 'Ignore this sheet',                  color: 'text-gray-500 bg-gray-50 border-gray-200' },
]

// ─────────────────────────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────────────────────────

function RoleSelector({ value, onChange }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const current = ROLES.find(r => r.value === value) ?? ROLES[0]

  useEffect(() => {
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [])

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(o => !o)}
        className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${current.color}`}
      >
        {current.label}
        <FiChevronDown className={`w-3 h-3 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="absolute top-full left-0 mt-1 z-20 bg-white border border-gray-200 rounded-xl shadow-lg w-52 overflow-hidden">
          {ROLES.map(r => (
            <button
              key={r.value}
              onClick={() => { onChange(r.value); setOpen(false) }}
              className={`w-full text-left px-4 py-2.5 hover:bg-gray-50 transition-colors ${value === r.value ? 'bg-gray-50' : ''}`}
            >
              <p className="text-sm font-medium text-gray-800">{r.label}</p>
              <p className="text-xs text-gray-400">{r.desc}</p>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function RateSheetPreview({ items, search, onSearchChange, catFilter, onCatChange }) {
  const allCats = [...new Set(items.map(m => m.category))]
  const filtered = items.filter(m => {
    const matchCat = !catFilter || m.category === catFilter
    const matchSearch = !search ||
      m.name.toLowerCase().includes(search.toLowerCase()) ||
      m.ssCode?.toLowerCase().includes(search.toLowerCase())
    return matchCat && matchSearch
  })

  return (
    <>
      {/* Toolbar */}
      <div className="px-4 py-2 bg-gray-50 border-b flex flex-wrap items-center gap-3">
        <p className="text-xs text-gray-500 flex-shrink-0">
          {filtered.length} of {items.length} items
        </p>

        {/* Search */}
        <div className="relative">
          <FiSearch className="absolute left-2.5 top-2 text-gray-400 w-3.5 h-3.5" />
          <input
            className="input-field !py-1.5 !pl-8 text-xs w-52"
            placeholder="Search name or SS code…"
            value={search}
            onChange={e => onSearchChange(e.target.value)}
          />
          {search && (
            <button onClick={() => onSearchChange('')} className="absolute right-2 top-2">
              <FiX className="w-3.5 h-3.5 text-gray-400" />
            </button>
          )}
        </div>

        {/* Category pills */}
        <div className="flex gap-1 flex-wrap">
          <button
            onClick={() => onCatChange('')}
            className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${!catFilter ? 'bg-primary-600 text-white border-primary-600' : 'bg-white text-gray-500 border-gray-200 hover:border-primary-300'}`}
          >All</button>
          {allCats.map(cat => (
            <button key={cat}
              onClick={() => onCatChange(cat === catFilter ? '' : cat)}
              className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${catFilter === cat ? 'bg-primary-600 text-white border-primary-600' : 'bg-white text-gray-500 border-gray-200 hover:border-primary-300'}`}
            >
              {cat} <span className="opacity-60">({items.filter(m => m.category === cat).length})</span>
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-auto" style={{ maxHeight: 400 }}>
        <table className="w-full text-sm">
          <thead className="bg-gray-50 sticky top-0 border-b">
            <tr>
              <th className="table-th w-8">#</th>
              <th className="table-th">SS Code</th>
              <th className="table-th">Name</th>
              <th className="table-th">Unit</th>
              <th className="table-th">Category</th>
              <th className="table-th text-right">Rate (₹)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {filtered.length === 0 ? (
              <tr><td colSpan={6} className="text-center py-10 text-gray-400">No items match</td></tr>
            ) : filtered.map((m, i) => (
              <tr key={i} className="hover:bg-gray-50">
                <td className="table-td text-gray-400 text-xs">{i + 1}</td>
                <td className="table-td font-mono text-xs text-gray-500">{m.ssCode || '—'}</td>
                <td className="table-td font-medium text-gray-800 max-w-xs truncate">{m.name}</td>
                <td className="table-td"><span className="badge bg-gray-100 text-gray-600 text-xs">{m.unit}</span></td>
                <td className="table-td">
                  <span className={`badge text-xs ${categoryColor[m.category] ?? 'bg-gray-100 text-gray-600'}`}>{m.category}</span>
                </td>
                <td className="table-td text-right font-semibold tabular-nums">₹{m.rate.toLocaleString('en-IN')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

function WorkSheetPreview({ items, search, onSearchChange }) {
  const filtered = items.filter(i =>
    !search ||
    i.componentDescription.toLowerCase().includes(search.toLowerCase()) ||
    i.workItemCode.toLowerCase().includes(search.toLowerCase())
  )

  const groups = filtered.reduce((acc, item) => {
    const key = item.workItemCode || 'Other'
    if (!acc[key]) acc[key] = { desc: item.workItemDesc, items: [] }
    acc[key].items.push(item)
    return acc
  }, {})

  return (
    <>
      <div className="px-4 py-2 bg-purple-50 border-b flex items-center justify-between gap-3 flex-wrap">
        <p className="text-xs text-purple-600 flex items-center gap-1">
          <FiInfo className="w-3.5 h-3.5 flex-shrink-0" />
          Reference only — not stored. {items.length} entries across {Object.keys(groups).length} work items.
        </p>
        <div className="relative">
          <FiSearch className="absolute left-2.5 top-2 text-gray-400 w-3.5 h-3.5" />
          <input
            className="input-field !py-1.5 !pl-8 text-xs w-56"
            placeholder="Search code or description…"
            value={search}
            onChange={e => onSearchChange(e.target.value)}
          />
          {search && (
            <button onClick={() => onSearchChange('')} className="absolute right-2 top-2">
              <FiX className="w-3.5 h-3.5 text-gray-400" />
            </button>
          )}
        </div>
      </div>
      <div className="overflow-auto" style={{ maxHeight: 440 }}>
        <table className="w-full text-xs">
          <thead className="bg-gray-50 sticky top-0 border-b">
            <tr>
              <th className="table-th">Work Item</th>
              <th className="table-th">Component Description</th>
              <th className="table-th">Unit</th>
              <th className="table-th text-right">Qty</th>
              <th className="table-th text-right">Rate (₹)</th>
              <th className="table-th text-right">Amount (₹)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {Object.keys(groups).length === 0 ? (
              <tr><td colSpan={6} className="text-center py-10 text-gray-400">No items found</td></tr>
            ) : Object.entries(groups).map(([code, group]) => (
              <>
                <tr key={`h-${code}`} className="bg-purple-50 border-y border-purple-100">
                  <td colSpan={6} className="px-4 py-2 font-semibold text-purple-700">
                    📌 {code}
                    {group.desc && group.desc !== code && (
                      <span className="font-normal text-purple-500 ml-2">— {group.desc.slice(0, 90)}</span>
                    )}
                    <span className="ml-2 badge bg-purple-200 text-purple-700">{group.items.length} items</span>
                  </td>
                </tr>
                {group.items.map((item, idx) => (
                  <tr key={`${code}-${idx}`} className="hover:bg-gray-50">
                    <td className="table-td text-gray-400 font-mono pl-6">{item.workItemCode}</td>
                    <td className="table-td text-gray-700">{item.componentDescription}</td>
                    <td className="table-td"><span className="badge bg-gray-100 text-gray-600">{item.unit}</span></td>
                    <td className="table-td text-right tabular-nums">{item.quantity != null ? item.quantity.toFixed(3) : '—'}</td>
                    <td className="table-td text-right tabular-nums">{item.rate != null ? `₹${item.rate.toFixed(2)}` : '—'}</td>
                    <td className="table-td text-right font-medium tabular-nums">
                      {item.amount != null ? `₹${item.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '—'}
                    </td>
                  </tr>
                ))}
              </>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main page
// ─────────────────────────────────────────────────────────────────────────────
export default function XLSUpload() {
  const { user } = useAuth()
  const [departments, setDepartments] = useState([])
  const [file, setFile]               = useState(null)
  const [departmentId, setDeptId]     = useState('')
  const [year, setYear]               = useState(2005)
  const [uploading, setUploading]     = useState(false)
  const [result, setResult]           = useState(null)
  const [parsing, setParsing]         = useState(false)

  // Sheet state — one entry per sheet in the workbook
  // { name, role, items (parsed), rawAOA }
  const [sheets, setSheets]           = useState([])
  const [activeSheet, setActiveSheet] = useState(null)

  // Per-sheet search/filter state  { [sheetName]: { search, catFilter } }
  const [sheetFilters, setSheetFilters] = useState({})

  useEffect(() => {
    api.get('/departments', { params: { limit: 100 } }).then(r => {
      setDepartments(r.data.data)
      if (user.role === 'departmentadmin' && user.department?._id)
        setDeptId(user.department._id)
    })
  }, [])

  // ── File selected: detect all sheets, parse each one ──────────────────────
  const handleFileChange = async (e) => {
    const f = e.target.files[0]
    if (!f) return
    setFile(f)
    setResult(null)
    setSheets([])
    setActiveSheet(null)
    setSheetFilters({})
    setParsing(true)

    try {
      const XLSX = await import('xlsx')
      const buf  = await f.arrayBuffer()
      const wb   = XLSX.read(buf, { type: 'array' })

      const parsed = wb.SheetNames.map(name => {
        const aoa  = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: '' })
        const role = autoDetectRole(name)
        const items = role === 'ratebook' ? parseRateSheet(aoa) : parseWorkSheet(aoa)
        return { name, role, items, rowCount: aoa.filter(r => r.some(c => c !== '')).length }
      })

      setSheets(parsed)
      setActiveSheet(parsed[0]?.name ?? null)
      // Init filter state
      const filters = {}
      parsed.forEach(s => { filters[s.name] = { search: '', catFilter: '' } })
      setSheetFilters(filters)

      toast.success(`Found ${parsed.length} sheet${parsed.length > 1 ? 's' : ''} — review & assign roles below`)
    } catch (err) {
      toast.error('Could not parse file: ' + err.message)
    } finally {
      setParsing(false)
    }
  }

  // ── Role changed for a sheet → re-parse with the right parser ─────────────
  const handleRoleChange = async (sheetName, newRole) => {
    setSheets(prev => prev.map(s => {
      if (s.name !== sheetName) return s
      // Re-parse with appropriate parser
      const items = newRole === 'ratebook'
        ? parseRateSheet(s._rawAOA ?? s.items) // items is already parsed
        : newRole === 'reference'
        ? parseWorkSheet(s._rawAOA ?? [])
        : []
      return { ...s, role: newRole, items }
    }))
  }

  // We need raw AOA stored so we can re-parse when role changes
  const handleFileChangeWithRaw = async (e) => {
    const f = e.target.files[0]
    if (!f) return
    setFile(f)
    setResult(null)
    setSheets([])
    setActiveSheet(null)
    setSheetFilters({})
    setParsing(true)
    try {
      const XLSX = await import('xlsx')
      const buf  = await f.arrayBuffer()
      const wb   = XLSX.read(buf, { type: 'array' })
      const parsed = wb.SheetNames.map(name => {
        const aoa   = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: '' })
        const role  = autoDetectRole(name)
        const items = role === 'ratebook' ? parseRateSheet(aoa) : parseWorkSheet(aoa)
        return { name, role, items, _rawAOA: aoa, rowCount: aoa.filter(r => r.some(c => String(c).trim() !== '')).length }
      })
      setSheets(parsed)
      setActiveSheet(parsed[0]?.name ?? null)
      const filters = {}
      parsed.forEach(s => { filters[s.name] = { search: '', catFilter: '' } })
      setSheetFilters(filters)
      toast.success(`Found ${parsed.length} sheet${parsed.length > 1 ? 's' : ''}`)
    } catch (err) {
      toast.error('Could not parse file: ' + err.message)
    } finally {
      setParsing(false)
    }
  }

  const handleRoleChangeWithReparse = (sheetName, newRole) => {
    setSheets(prev => prev.map(s => {
      if (s.name !== sheetName) return s
      const items = newRole === 'ratebook'
        ? parseRateSheet(s._rawAOA)
        : newRole === 'reference'
        ? parseWorkSheet(s._rawAOA)
        : []
      return { ...s, role: newRole, items }
    }))
  }

  // ── Upload ─────────────────────────────────────────────────────────────────
  const handleUpload = async () => {
    if (!file)   return toast.error('Please select a file')
    if (!departmentId && user.role === 'superadmin') return toast.error('Please select a department')

    const rateSheets = sheets.filter(s => s.role === 'ratebook')
    if (rateSheets.length === 0) return toast.error('At least one sheet must be set as "Rate Book"')

    setUploading(true)
    setResult(null)

    // Send sheet assignments to backend
    const sheetConfig = sheets.map(s => ({ name: s.name, role: s.role }))

    const fd = new FormData()
    fd.append('file', file)
    fd.append('year', year)
    if (departmentId) fd.append('departmentId', departmentId)
    fd.append('sheetConfig', JSON.stringify(sheetConfig))

    try {
      const { data } = await api.post('/upload/xls', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
      setResult(data)
      toast.success(data.message)
    } catch (err) {
      toast.error(err.response?.data?.message || 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  const updateFilter = (sheetName, key, val) => {
    setSheetFilters(prev => ({ ...prev, [sheetName]: { ...prev[sheetName], [key]: val } }))
  }

  const currentYear = new Date().getFullYear()
  const years = Array.from({ length: 30 }, (_, i) => currentYear - i)
  const rateBookSheets = sheets.filter(s => s.role === 'ratebook')
  const activeSheetObj = sheets.find(s => s.name === activeSheet)
  const activeFilters  = sheetFilters[activeSheet] ?? { search: '', catFilter: '' }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-800">Upload Rate Book</h1>
        <p className="text-gray-500 text-sm mt-1">
          Import government SS rate data from <strong>.xls / .xlsx</strong>.
          Upload any file with multiple sheets — assign each sheet a role and preview before importing.
        </p>
      </div>

      {/* Upload config card */}
      <div className="card">
        <h3 className="font-semibold text-gray-700 mb-4">Step 1 — Select File &amp; Configuration</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">

          {/* Drop zone */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Rate Book File *</label>
            <label className={`flex flex-col items-center justify-center h-32 border-2 border-dashed rounded-xl cursor-pointer transition-all ${
              file ? 'border-green-400 bg-green-50' : 'border-gray-300 bg-gray-50 hover:border-primary-400 hover:bg-primary-50'
            }`}>
              {parsing ? (
                <div className="text-center">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary-500 mx-auto mb-2" />
                  <p className="text-xs text-gray-500">Reading sheets…</p>
                </div>
              ) : file ? (
                <div className="text-center px-3">
                  <FiCheckCircle className="w-7 h-7 text-green-500 mx-auto mb-1" />
                  <p className="text-sm font-medium text-green-700 truncate max-w-full">{file.name}</p>
                  <p className="text-xs text-green-500">{(file.size / 1024).toFixed(0)} KB · {sheets.length} sheet{sheets.length !== 1 ? 's' : ''}</p>
                </div>
              ) : (
                <div className="text-center">
                  <FiUploadCloud className="w-7 h-7 text-gray-400 mx-auto mb-1" />
                  <p className="text-sm text-gray-500">Click to select</p>
                  <p className="text-xs text-gray-400">.xls or .xlsx</p>
                </div>
              )}
              <input type="file" accept=".xls,.xlsx" className="hidden" onChange={handleFileChangeWithRaw} />
            </label>
          </div>

          {/* Settings */}
          <div className="space-y-3">
            {user.role === 'superadmin' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Department *</label>
                <select className="input-field" value={departmentId} onChange={e => setDeptId(e.target.value)}>
                  <option value="">Select department…</option>
                  {departments.map(d => <option key={d._id} value={d._id}>{d.name} ({d.code})</option>)}
                </select>
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Rate Year *</label>
              <select className="input-field" value={year} onChange={e => setYear(parseInt(e.target.value))}>
                {years.map(y => <option key={y}>{y}</option>)}
              </select>
              <p className="text-xs text-gray-400 mt-1">Year this rate book applies to</p>
            </div>
          </div>

          {/* Notes */}
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-xs text-amber-700 space-y-1.5">
            <p className="font-semibold">📋 How it works</p>
            <p>• File is parsed instantly in your browser — no waiting</p>
            <p>• Each sheet auto-detects its role (Rate Book or Work Analysis)</p>
            <p>• You can change any sheet's role before uploading</p>
            <p>• Only "Rate Book" sheets are saved to the database</p>
            <p>• "Work Analysis" sheets are shown as reference only</p>
          </div>
        </div>
      </div>

      {/* Step 2 — Sheet assignment */}
      {sheets.length > 0 && (
        <div className="card">
          <h3 className="font-semibold text-gray-700 mb-1">Step 2 — Assign Role to Each Sheet</h3>
          <p className="text-xs text-gray-400 mb-4">
            The system auto-detected each sheet's role. Change any that look wrong before uploading.
          </p>
          <div className="space-y-3">
            {sheets.map(s => (
              <div key={s.name} className="flex items-center gap-4 p-3 rounded-xl border border-gray-100 bg-gray-50">
                <FiLayers className="w-5 h-5 text-gray-400 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-gray-800 text-sm">{s.name}</p>
                  <p className="text-xs text-gray-400">
                    {s.rowCount} rows
                    {s.role !== 'skip' && s.items.length > 0 && (
                      <span className="ml-2 text-primary-600 font-medium">
                        → {s.items.length} {s.role === 'ratebook' ? 'material/rate items' : 'work items'} detected
                      </span>
                    )}
                  </p>
                </div>
                <RoleSelector
                  value={s.role}
                  onChange={(newRole) => handleRoleChangeWithReparse(s.name, newRole)}
                />
              </div>
            ))}
          </div>

          {/* Summary */}
          {rateBookSheets.length > 0 && (
            <div className="mt-4 p-3 bg-primary-50 border border-primary-200 rounded-lg flex flex-wrap gap-4 text-sm">
              <span className="text-primary-700 font-medium">
                📊 {rateBookSheets.reduce((sum, s) => sum + s.items.length, 0)} total rate items from {rateBookSheets.length} rate book sheet{rateBookSheets.length > 1 ? 's' : ''}
              </span>
              {sheets.filter(s => s.role === 'reference').length > 0 && (
                <span className="text-purple-700 font-medium">
                  🔧 {sheets.filter(s => s.role === 'reference').reduce((sum, s) => sum + s.items.length, 0)} work items (preview only)
                </span>
              )}
            </div>
          )}

          <button
            onClick={handleUpload}
            disabled={uploading || !file || rateBookSheets.length === 0}
            className="btn-primary mt-4 flex items-center gap-2"
          >
            {uploading
              ? <><div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />Processing…</>
              : <><FiUploadCloud className="w-4 h-4" />Upload &amp; Import {rateBookSheets.length} Rate Book Sheet{rateBookSheets.length > 1 ? 's' : ''}</>
            }
          </button>
        </div>
      )}

      {/* Post-upload result */}
      {result && (
        <div className="card border border-green-200 bg-green-50">
          <div className="flex items-center gap-2 mb-3">
            <FiCheckCircle className="w-5 h-5 text-green-600" />
            <h3 className="font-semibold text-green-800">Import Complete</h3>
          </div>

          {/* Per-sheet results */}
          {result.sheetResults?.map(sr => (
            <div key={sr.sheetName} className="bg-white rounded-lg p-4 mb-3 border border-gray-100">
              <p className="font-semibold text-gray-700 mb-2 flex items-center gap-2">
                <FiFileText className="w-4 h-4" /> {sr.sheetName}
                <span className="badge bg-blue-100 text-blue-700 text-xs">{sr.role}</span>
              </p>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {[
                  { label: 'Materials Created', value: sr.materialsCreated, color: 'text-blue-700' },
                  { label: 'Rates Added',        value: sr.ratesCreated,    color: 'text-green-700' },
                  { label: 'Skipped',            value: sr.skipped,         color: 'text-amber-600' },
                  { label: 'Errors',             value: sr.errors?.length ?? 0, color: 'text-red-600' },
                ].map(s => (
                  <div key={s.label} className="text-center p-2 bg-gray-50 rounded-lg">
                    <p className={`text-xl font-bold ${s.color}`}>{s.value}</p>
                    <p className="text-xs text-gray-500">{s.label}</p>
                  </div>
                ))}
              </div>
              {sr.errors?.length > 0 && (
                <ul className="mt-2 text-xs text-red-600 space-y-0.5 max-h-16 overflow-y-auto">
                  {sr.errors.slice(0, 10).map((e, i) => <li key={i}>• {e}</li>)}
                </ul>
              )}
            </div>
          ))}

          {/* Fallback for old result format */}
          {!result.sheetResults && result.results && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-3">
              {[
                { label: 'Materials Created', value: result.results.indexSheet?.materialsCreated, color: 'text-blue-700', icon: FiDatabase },
                { label: 'Rates Added',        value: result.results.indexSheet?.ratesCreated,    color: 'text-green-700', icon: FiDollarSign },
                { label: 'Rates Skipped',      value: result.results.indexSheet?.skipped,          color: 'text-amber-600', icon: FiInfo },
                { label: 'PH Items (preview)', value: result.phItemsTotal,                         color: 'text-purple-700', icon: FiEye },
              ].map(s => (
                <div key={s.label} className="bg-white rounded-lg p-3 text-center shadow-sm">
                  <s.icon className={`w-5 h-5 mx-auto mb-1 ${s.color}`} />
                  <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
                  <p className="text-xs text-gray-500">{s.label}</p>
                </div>
              ))}
            </div>
          )}

          <div className="flex gap-3 flex-wrap mt-2">
            <Link to="/materials" className="btn-primary flex items-center gap-1.5 py-1.5 text-sm">
              <FiDatabase className="w-4 h-4" /> View Materials
            </Link>
            <Link to="/rates" className="btn-secondary flex items-center gap-1.5 py-1.5 text-sm">
              <FiDollarSign className="w-4 h-4" /> View Rates
            </Link>
          </div>
        </div>
      )}

      {/* Step 3 — Preview each sheet */}
      {sheets.length > 0 && (
        <div className="card !p-0 overflow-hidden">
          <div className="px-4 pt-4 pb-0 bg-white border-b">
            <h3 className="font-semibold text-gray-700 mb-3">
              Step 3 — Preview Sheet Contents
              <span className="ml-2 text-xs font-normal text-gray-400">(search and filter each sheet before importing)</span>
            </h3>

            {/* Sheet tabs */}
            <div className="flex gap-1 overflow-x-auto">
              {sheets.map(s => {
                const roleInfo = ROLES.find(r => r.value === s.role)
                return (
                  <button
                    key={s.name}
                    onClick={() => setActiveSheet(s.name)}
                    className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 whitespace-nowrap transition-colors rounded-t-lg ${
                      activeSheet === s.name
                        ? 'border-primary-600 text-primary-700 bg-primary-50'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    <span>{s.name}</span>
                    {s.role !== 'skip' && (
                      <span className="badge bg-gray-200 text-gray-600 text-xs">{s.items.length}</span>
                    )}
                    <span className={`badge text-xs ${
                      s.role === 'ratebook' ? 'bg-blue-100 text-blue-600' :
                      s.role === 'reference' ? 'bg-purple-100 text-purple-600' :
                      'bg-gray-100 text-gray-400'
                    }`}>
                      {s.role === 'ratebook' ? 'Rate Book' : s.role === 'reference' ? 'Work Analysis' : 'Skip'}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Active sheet content */}
          {activeSheetObj && activeSheetObj.role === 'skip' && (
            <div className="px-6 py-12 text-center text-gray-400">
              <p className="text-lg">⏭ This sheet is set to Skip</p>
              <p className="text-sm mt-1">Change its role above to preview contents</p>
            </div>
          )}

          {activeSheetObj && activeSheetObj.role === 'ratebook' && (
            <RateSheetPreview
              items={activeSheetObj.items}
              search={activeFilters.search}
              onSearchChange={v => updateFilter(activeSheet, 'search', v)}
              catFilter={activeFilters.catFilter}
              onCatChange={v => updateFilter(activeSheet, 'catFilter', v)}
            />
          )}

          {activeSheetObj && activeSheetObj.role === 'reference' && (
            <WorkSheetPreview
              items={activeSheetObj.items}
              search={activeFilters.search}
              onSearchChange={v => updateFilter(activeSheet, 'search', v)}
            />
          )}
        </div>
      )}
    </div>
  )
}
