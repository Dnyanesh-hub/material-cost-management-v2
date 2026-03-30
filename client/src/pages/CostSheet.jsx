import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { FiArrowLeft, FiPlus, FiTrash2, FiDownload, FiFileText } from 'react-icons/fi'
import api from '../services/api'
import toast from 'react-hot-toast'
import { formatCurrency } from '../utils/format'
import MaterialSearchSelect from '../components/MaterialSearchSelect'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'

const defaultEntry = { materialId: '', yearUsed: '', quantity: '', remarks: '' }

export default function CostSheet() {
  const { id } = useParams()
  const [project, setProject] = useState(null)
  const [usage, setUsage] = useState([])
  const [totals, setTotals] = useState({ grandTotal: 0 })
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(defaultEntry)
  const [saving, setSaving] = useState(false)
  const [ratePreview, setRatePreview] = useState(null)
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({})

  useEffect(() => {
    api.get(`/projects/${id}`).then(r => setProject(r.data.data))
  }, [id])

  const fetchUsage = async () => {
    setLoading(true)
    try {
      const { data } = await api.get(`/usage/project/${id}`, { params: { page, limit: 20 } })
      setUsage(data.data)
      setTotals(data.totals)
      setPagination(data.pagination)
    } catch {
      toast.error('Failed to load cost sheet')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchUsage() }, [id, page])

  // Live rate preview
  useEffect(() => {
    if (!form.materialId || !form.yearUsed || !project) { setRatePreview(null); return }
    const deptId = project.departmentId?._id ?? project.departmentId
    api.get('/rates', { params: { materialId: form.materialId, year: form.yearUsed, departmentId: deptId, limit: 1 } })
      .then(r => setRatePreview(r.data.data[0]?.rate ?? false))
      .catch(() => setRatePreview(false))
  }, [form.materialId, form.yearUsed, project])

  const handleAdd = async () => {
    if (!form.materialId) return toast.error('Please select a material')
    if (!form.yearUsed)   return toast.error('Please select a year')
    if (!form.quantity)   return toast.error('Please enter quantity')
    setSaving(true)
    try {
      await api.post('/usage', { projectId: id, ...form, yearUsed: parseInt(form.yearUsed), quantity: parseFloat(form.quantity) })
      toast.success('Entry added & cost calculated!')
      setForm(defaultEntry)
      setShowForm(false)
      setRatePreview(null)
      fetchUsage()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add entry')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (usageId) => {
    if (!confirm('Remove this entry?')) return
    try { await api.delete(`/usage/${usageId}`); toast.success('Removed'); fetchUsage() }
    catch { toast.error('Failed') }
  }

  const exportPDF = () => {
    if (!project) return
    const doc = new jsPDF()
    doc.setFontSize(16)
    doc.text(`Cost Sheet: ${project.name}`, 14, 20)
    doc.setFontSize(10)
    doc.text(`Department: ${project.departmentId?.name}`, 14, 30)
    doc.text(`Period: ${project.startYear} – ${project.endYear}`, 14, 36)
    doc.text(`Tender Amount: ₹${project.tenderAmount?.toLocaleString('en-IN')}`, 14, 42)
    doc.text(`Actual Cost:   ₹${totals.grandTotal?.toLocaleString('en-IN')}`, 14, 48)
    doc.text(`Escalation:    ₹${(totals.grandTotal - project.tenderAmount)?.toLocaleString('en-IN')}`, 14, 54)
    autoTable(doc, {
      startY: 62,
      head: [['#', 'Material', 'Unit', 'Year', 'Qty', 'Rate (₹)', 'Total Cost (₹)', 'Remarks']],
      body: usage.map((u, i) => [i+1, u.materialId?.name, u.materialId?.unit, u.yearUsed, u.quantity, u.calculatedRate?.toLocaleString('en-IN'), u.totalCost?.toLocaleString('en-IN'), u.remarks || '-']),
      styles: { fontSize: 8 },
      headStyles: { fillColor: [37, 99, 235] },
    })
    doc.save(`CostSheet_${project.name.replace(/\s+/g, '_')}.pdf`)
  }

  const exportCSV = () => {
    const headers = 'Material,Unit,Year Used,Quantity,Rate (₹),Total Cost (₹),Remarks\n'
    const rows = usage.map(u => `"${u.materialId?.name}",${u.materialId?.unit},${u.yearUsed},${u.quantity},${u.calculatedRate},${u.totalCost},"${u.remarks||''}"`).join('\n')
    const blob = new Blob([headers + rows], { type: 'text/csv' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `CostSheet_${project?.name}.csv`; a.click()
  }

  const projectYears = project
    ? Array.from({ length: project.endYear - project.startYear + 1 }, (_, i) => project.startYear + i)
    : []

  const escalation = totals.grandTotal - (project?.tenderAmount || 0)
  const over = escalation > 0

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-4 flex-wrap">
        <Link to={`/projects/${id}`} className="p-2 hover:bg-gray-100 rounded-lg mt-1"><FiArrowLeft /></Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-800">{project?.name}</h1>
          <p className="text-gray-500 text-sm">Cost Sheet · {project?.departmentId?.name}</p>
        </div>
        <div className="flex gap-2">
          <button onClick={exportCSV} className="btn-secondary flex items-center gap-2 text-sm"><FiDownload /> CSV</button>
          <button onClick={exportPDF} className="btn-secondary flex items-center gap-2 text-sm"><FiFileText /> PDF</button>
          <button onClick={() => setShowForm(!showForm)} className="btn-primary flex items-center gap-2 text-sm"><FiPlus /> Add Entry</button>
        </div>
      </div>

      {/* Summary */}
      {project && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Tender',     value: formatCurrency(project.tenderAmount),    color: 'text-primary-600' },
            { label: 'Actual',     value: formatCurrency(totals.grandTotal),        color: 'text-gray-800' },
            { label: 'Escalation', value: formatCurrency(Math.abs(escalation)),     color: over ? 'text-red-600' : 'text-green-600' },
            { label: 'Entries',    value: pagination.total ?? 0,                    color: 'text-gray-700' },
          ].map(c => (
            <div key={c.label} className="card text-center !p-4">
              <p className="text-xs text-gray-400 mb-1">{c.label}</p>
              <p className={`text-lg font-bold ${c.color}`}>{c.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Add entry form */}
      {showForm && (
        <div className="card border-2 border-primary-200 bg-primary-50/60">
          <h3 className="font-semibold text-gray-700 mb-4">Add Material Usage Entry</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">

            {/* Material search — spans 2 cols */}
            <div className="lg:col-span-2">
              <label className="block text-xs font-medium text-gray-600 mb-1">Material *</label>
              <MaterialSearchSelect
                value={form.materialId}
                onChange={(id) => setForm(f => ({ ...f, materialId: id }))}
                placeholder="Search and select material…"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Year Used *</label>
              <select className="input-field" value={form.yearUsed} onChange={e => setForm(f => ({ ...f, yearUsed: e.target.value }))}>
                <option value="">Select year…</option>
                {projectYears.map(y => <option key={y}>{y}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Quantity *</label>
              <input type="number" className="input-field" min="0" step="0.01" value={form.quantity} onChange={e => setForm(f => ({ ...f, quantity: e.target.value }))} placeholder="0.00" />
            </div>

            <div className="lg:col-span-4">
              <label className="block text-xs font-medium text-gray-600 mb-1">Remarks</label>
              <input className="input-field" value={form.remarks} onChange={e => setForm(f => ({ ...f, remarks: e.target.value }))} placeholder="Optional note" />
            </div>
          </div>

          {/* Rate preview */}
          {ratePreview !== null && (
            <div className={`mt-3 p-3 rounded-lg text-sm flex flex-wrap items-center gap-2 ${
              ratePreview !== false ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'
            }`}>
              {ratePreview !== false ? (
                <>
                  <span>✅ Rate found:</span>
                  <strong>₹{Number(ratePreview).toLocaleString('en-IN')}</strong>
                  <span>per unit</span>
                  {form.quantity && (
                    <><span className="text-green-400 mx-1">·</span><span>Estimated total:</span><strong>{formatCurrency(ratePreview * parseFloat(form.quantity || 0))}</strong></>
                  )}
                </>
              ) : (
                <span>⚠️ No rate found for this material in year {form.yearUsed} for this department. Please add a rate first.</span>
              )}
            </div>
          )}

          <div className="flex gap-3 mt-4">
            <button onClick={handleAdd} disabled={saving || ratePreview === false || ratePreview === null} className="btn-primary">
              {saving ? 'Saving…' : 'Add Entry'}
            </button>
            <button onClick={() => { setShowForm(false); setForm(defaultEntry); setRatePreview(null) }} className="btn-secondary">Cancel</button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="card !p-0 overflow-hidden">
        <div className="px-4 py-3 bg-gray-50 border-b">
          <h3 className="font-semibold text-gray-700">Material Usage Entries</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="border-b bg-gray-50">
              <tr>
                <th className="table-th">#</th>
                <th className="table-th">Material</th>
                <th className="table-th">Unit</th>
                <th className="table-th">Year</th>
                <th className="table-th">Qty</th>
                <th className="table-th">Rate (₹)</th>
                <th className="table-th">Total Cost</th>
                <th className="table-th">Remarks</th>
                <th className="table-th"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {loading ? (
                <tr><td colSpan={9} className="text-center py-10 text-gray-400">Loading…</td></tr>
              ) : usage.length === 0 ? (
                <tr><td colSpan={9} className="text-center py-12 text-gray-400">No entries yet. Click "Add Entry" to begin.</td></tr>
              ) : usage.map((u, i) => (
                <tr key={u._id} className="hover:bg-gray-50">
                  <td className="table-td text-gray-400">{(page-1)*20+i+1}</td>
                  <td className="table-td font-medium text-gray-800 max-w-xs"><span title={u.materialId?.name} className="truncate block">{u.materialId?.name}</span></td>
                  <td className="table-td"><span className="badge bg-gray-100 text-gray-600">{u.materialId?.unit}</span></td>
                  <td className="table-td font-semibold text-primary-600">{u.yearUsed}</td>
                  <td className="table-td tabular-nums">{u.quantity.toLocaleString('en-IN')}</td>
                  <td className="table-td tabular-nums">₹{u.calculatedRate.toLocaleString('en-IN')}</td>
                  <td className="table-td font-bold text-gray-800 tabular-nums">{formatCurrency(u.totalCost)}</td>
                  <td className="table-td text-gray-400 text-xs">{u.remarks || '—'}</td>
                  <td className="table-td">
                    <button onClick={() => handleDelete(u._id)} className="p-1.5 hover:bg-red-50 text-red-400 rounded"><FiTrash2 className="w-4 h-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
            {usage.length > 0 && (
              <tfoot className="border-t bg-gray-50">
                <tr>
                  <td colSpan={6} className="table-td text-right font-semibold text-gray-700">Grand Total:</td>
                  <td className="table-td font-bold text-primary-700 text-base tabular-nums">{formatCurrency(totals.grandTotal)}</td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
        {pagination.pages > 1 && (
          <div className="px-4 py-3 border-t flex items-center justify-between text-sm text-gray-500">
            <span>{pagination.total} entries</span>
            <div className="flex gap-2">
              <button disabled={page===1} onClick={() => setPage(p=>p-1)} className="btn-secondary py-1 px-3 text-xs disabled:opacity-40">Prev</button>
              <span className="py-1 px-3">{page}/{pagination.pages}</span>
              <button disabled={page===pagination.pages} onClick={() => setPage(p=>p+1)} className="btn-secondary py-1 px-3 text-xs disabled:opacity-40">Next</button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
