import { useEffect, useState } from 'react'
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts'
import { FiX } from 'react-icons/fi'
import api from '../services/api'
import { formatCurrency } from '../utils/format'
import toast from 'react-hot-toast'
import MaterialSearchSelect from '../components/MaterialSearchSelect'

const COLORS = ['#3b82f6', '#22c55e', '#f59e0b', '#ef4444', '#8b5cf6']

const categoryColor = {
  Labour: 'bg-orange-100 text-orange-700',
  Civil: 'bg-blue-100 text-blue-700',
  Structural: 'bg-purple-100 text-purple-700',
  Plumbing: 'bg-cyan-100 text-cyan-700',
  Finishing: 'bg-pink-100 text-pink-700',
  Electrical: 'bg-yellow-100 text-yellow-700',
  Other: 'bg-gray-100 text-gray-600',
}

export default function Reports() {
  const [escalation, setEscalation]     = useState([])
  const [yearlyExp, setYearlyExp]       = useState([])
  const [materialTrend, setMaterialTrend] = useState([])
  const [loading, setLoading]           = useState(true)
  const [selectedMaterials, setSelectedMaterials] = useState([])  // [{id,name,unit,category}]

  useEffect(() => {
    Promise.all([
      api.get('/analytics/escalation'),
      api.get('/analytics/yearly-expenditure'),
    ]).then(([e, y]) => {
      setEscalation(e.data.data)
      setYearlyExp(y.data.data)
    }).finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (!selectedMaterials.length) { setMaterialTrend([]); return }
    api.get('/analytics/material-trend', { params: { materialIds: selectedMaterials.map(m => m.id).join(',') } })
      .then(r => setMaterialTrend(r.data.data))
      .catch(() => toast.error('Failed to load trend data'))
  }, [selectedMaterials])

  const addMaterial = (id, obj) => {
    if (!id || !obj) return
    if (selectedMaterials.find(m => m.id === id)) return
    if (selectedMaterials.length >= 5) return toast.error('Maximum 5 materials for comparison')
    setSelectedMaterials(prev => [...prev, { id, name: obj.name, unit: obj.unit, category: obj.category }])
  }

  const removeMaterial = (id) => setSelectedMaterials(prev => prev.filter(m => m.id !== id))

  const trendChartData = (() => {
    const yearSet = new Set()
    materialTrend.forEach(m => m.data.forEach(d => yearSet.add(d.year)))
    return [...yearSet].sort().map(year => {
      const row = { year }
      materialTrend.forEach(m => { const pt = m.data.find(d => d.year === year); if (pt) row[m.name] = pt.rate })
      return row
    })
  })()

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600" />
    </div>
  )

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-800">Reports &amp; Analytics</h1>
        <p className="text-gray-500 text-sm">Detailed financial analysis and trend reports</p>
      </div>

      {/* Escalation table */}
      <div className="card">
        <h3 className="font-semibold text-gray-700 mb-4">Project Escalation Report</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b">
              <th className="table-th">Project</th><th className="table-th">Department</th>
              <th className="table-th">Tender</th><th className="table-th">Actual</th>
              <th className="table-th">Escalation (₹)</th><th className="table-th">%</th>
              <th className="table-th">Status</th>
            </tr></thead>
            <tbody className="divide-y divide-gray-50">
              {escalation.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-8 text-gray-400">No project data yet</td></tr>
              ) : escalation.map(p => {
                const over = parseFloat(p.escalationPercent) > 0
                return (
                  <tr key={p.projectId} className="hover:bg-gray-50">
                    <td className="table-td font-medium">{p.name}</td>
                    <td className="table-td text-gray-500">{p.department || '—'}</td>
                    <td className="table-td tabular-nums">{formatCurrency(p.tenderAmount)}</td>
                    <td className="table-td tabular-nums">{formatCurrency(p.actualCost)}</td>
                    <td className={`table-td font-semibold tabular-nums ${over ? 'text-red-600' : 'text-green-600'}`}>{over?'+':''}{formatCurrency(p.escalation)}</td>
                    <td className="table-td"><span className={`badge ${over?'bg-red-100 text-red-700':'bg-green-100 text-green-700'}`}>{over?'+':''}{p.escalationPercent}%</span></td>
                    <td className="table-td"><span className={`badge ${over?'bg-orange-100 text-orange-700':'bg-blue-100 text-blue-700'}`}>{over?'Over Budget':'Under Budget'}</span></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Annual expenditure bar chart */}
      {yearlyExp.length > 0 && (
        <div className="card">
          <h3 className="font-semibold text-gray-700 mb-4">Annual Expenditure Trend</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={yearlyExp.map(d => ({ ...d, year: String(d.year) }))}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="year" /><YAxis tickFormatter={v => `₹${(v/100000).toFixed(0)}L`} />
              <Tooltip formatter={v => [formatCurrency(v), 'Expenditure']} />
              <Bar dataKey="totalCost" fill="#3b82f6" radius={[4,4,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Material Price Trend */}
      <div className="card">
        <h3 className="font-semibold text-gray-700 mb-1">Material Price Trend Analysis</h3>
        <p className="text-sm text-gray-400 mb-4">Compare how rates change year-over-year for up to 5 materials</p>

        {/* Search + add */}
        <div className="mb-4">
          <label className="block text-xs font-medium text-gray-500 mb-1">
            Add material to compare
            {selectedMaterials.length > 0 && <span className="ml-1 text-primary-600">({selectedMaterials.length}/5 selected)</span>}
          </label>
          <MaterialSearchSelect
            value=""
            onChange={addMaterial}
            placeholder={selectedMaterials.length >= 5 ? 'Maximum 5 reached' : 'Search and add a material…'}
            disabled={selectedMaterials.length >= 5}
          />
        </div>

        {/* Selected chips */}
        {selectedMaterials.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-5">
            {selectedMaterials.map((m, i) => (
              <div key={m.id} className="flex items-center gap-1.5 pl-3 pr-2 py-1.5 rounded-full text-sm font-medium border"
                style={{ borderColor: COLORS[i % COLORS.length], backgroundColor: `${COLORS[i % COLORS.length]}18` }}>
                <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                <span className="text-gray-700 truncate max-w-[180px]" title={m.name}>{m.name}</span>
                <span className={`badge text-xs ml-0.5 ${categoryColor[m.category] ?? 'bg-gray-100 text-gray-600'}`}>{m.unit}</span>
                <button onClick={() => removeMaterial(m.id)} className="ml-0.5 p-0.5 rounded-full hover:bg-gray-200 text-gray-500">
                  <FiX className="w-3 h-3" />
                </button>
              </div>
            ))}
            <button onClick={() => setSelectedMaterials([])} className="text-xs text-red-500 hover:text-red-700 underline self-center ml-1">Clear all</button>
          </div>
        )}

        {/* Chart */}
        {trendChartData.length > 0 ? (
          <ResponsiveContainer width="100%" height={320}>
            <LineChart data={trendChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="year" />
              <YAxis tickFormatter={v => `₹${Number(v).toLocaleString('en-IN')}`} />
              <Tooltip formatter={v => [`₹${Number(v).toLocaleString('en-IN')}`, 'Rate']} />
              <Legend />
              {materialTrend.map((m, i) => (
                <Line key={m.name} type="monotone" dataKey={m.name}
                  stroke={COLORS[i % COLORS.length]} strokeWidth={2.5}
                  dot={{ r: 5, fill: COLORS[i % COLORS.length] }} activeDot={{ r: 7 }} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="border-2 border-dashed border-gray-200 rounded-xl py-14 text-center text-gray-400">
            <p className="text-base mb-1">No materials selected</p>
            <p className="text-sm">Search and add materials above to visualise their price trends over time</p>
          </div>
        )}
      </div>
    </div>
  )
}
