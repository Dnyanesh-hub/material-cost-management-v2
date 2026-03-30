import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { FiPlus, FiEdit, FiTrash2, FiUpload, FiDownload, FiFileText } from 'react-icons/fi'
import api from '../services/api'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext'
import MaterialSearchSelect from '../components/MaterialSearchSelect'

export default function Rates() {
  const { user } = useAuth()
  const [rates, setRates] = useState([])
  const [departments, setDepartments] = useState([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({})
  const [filters, setFilters] = useState({ year: '', materialId: '', departmentId: '' })
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState({ materialId: '', year: new Date().getFullYear(), rate: '', departmentId: '' })
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)

  useEffect(() => {
    api.get('/departments', { params: { limit: 100 } }).then(r => {
      setDepartments(r.data.data)
      if (r.data.data.length && !form.departmentId) {
        const deptId = user.role === 'departmentadmin' ? (user.department?._id ?? '') : r.data.data[0]._id
        setForm(f => ({ ...f, departmentId: deptId }))
      }
    })
  }, [])

  const fetchRates = async () => {
    setLoading(true)
    try {
      const params = { page, limit: 15, ...filters }
      Object.keys(params).forEach(k => !params[k] && delete params[k])
      const { data } = await api.get('/rates', { params })
      setRates(data.data)
      setPagination(data.pagination)
    } catch {
      toast.error('Failed to load rates')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchRates() }, [page, filters])

  const openCreate = () => { setEditing(null); setShowModal(true) }
  const openEdit = (r) => {
    setEditing(r)
    setForm({ materialId: r.materialId._id, year: r.year, rate: r.rate, departmentId: r.departmentId._id })
    setShowModal(true)
  }

  const handleSave = async () => {
    if (!form.materialId) return toast.error('Please select a material')
    setSaving(true)
    try {
      if (editing) {
        await api.put(`/rates/${editing._id}`, { rate: form.rate })
        toast.success('Rate updated')
      } else {
        await api.post('/rates', form)
        toast.success('Rate added')
      }
      setShowModal(false)
      fetchRates()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id) => {
    if (!confirm('Delete this rate?')) return
    try { await api.delete(`/rates/${id}`); toast.success('Deleted'); fetchRates() }
    catch { toast.error('Delete failed') }
  }

  const handleCSVUpload = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    setUploading(true)
    const fd = new FormData()
    fd.append('csv', file)
    try {
      const { data } = await api.post('/rates/upload-csv', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
      toast.success(data.message)
      fetchRates()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Upload failed')
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }

  const downloadTemplate = () => {
    const csv = 'material_name,year,rate\nCement (OPC 53 Grade),2024,420\nSteel TMT Bar (Fe 500),2024,65000\n'
    const blob = new Blob([csv], { type: 'text/csv' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob)
    a.download = 'rate_upload_template.csv'; a.click()
  }

  const currentYear = new Date().getFullYear()
  const years = Array.from({ length: 10 }, (_, i) => currentYear - i)

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Material Rates</h1>
          <p className="text-gray-500 text-sm">Year-wise rate management for departments</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button onClick={downloadTemplate} className="btn-secondary flex items-center gap-2 text-sm"><FiDownload /> CSV Template</button>
          <label className={`btn-secondary flex items-center gap-2 text-sm cursor-pointer ${uploading ? 'opacity-50' : ''}`}>
            <FiUpload /> {uploading ? 'Uploading…' : 'Upload CSV'}
            <input type="file" accept=".csv" className="hidden" onChange={handleCSVUpload} disabled={uploading} />
          </label>
          <Link to="/upload-xls" className="btn-secondary flex items-center gap-2 text-sm"><FiFileText /> Upload Rate Book (XLS)</Link>
          <button onClick={openCreate} className="btn-primary flex items-center gap-2 text-sm"><FiPlus /> Add Rate</button>
        </div>
      </div>

      {/* Filters */}
      <div className="card !p-4 flex flex-wrap gap-3 items-end">
        <div className="w-36">
          <label className="block text-xs font-medium text-gray-500 mb-1">Year</label>
          <select className="input-field" value={filters.year} onChange={e => { setFilters(f => ({ ...f, year: e.target.value })); setPage(1) }}>
            <option value="">All Years</option>
            {years.map(y => <option key={y}>{y}</option>)}
          </select>
        </div>

        <div className="flex-1 min-w-56">
          <label className="block text-xs font-medium text-gray-500 mb-1">Material</label>
          <MaterialSearchSelect
            value={filters.materialId}
            onChange={(id) => { setFilters(f => ({ ...f, materialId: id })); setPage(1) }}
            placeholder="Filter by material…"
          />
        </div>

        {user.role === 'superadmin' && (
          <div className="w-52">
            <label className="block text-xs font-medium text-gray-500 mb-1">Department</label>
            <select className="input-field" value={filters.departmentId} onChange={e => { setFilters(f => ({ ...f, departmentId: e.target.value })); setPage(1) }}>
              <option value="">All Departments</option>
              {departments.map(d => <option key={d._id} value={d._id}>{d.name}</option>)}
            </select>
          </div>
        )}

        {(filters.year || filters.materialId || filters.departmentId) && (
          <button onClick={() => { setFilters({ year: '', materialId: '', departmentId: '' }); setPage(1) }} className="btn-secondary text-sm py-2">Clear</button>
        )}
      </div>

      {/* Table */}
      <div className="card !p-0 overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="table-th">Material</th>
              <th className="table-th">Unit</th>
              <th className="table-th">Year</th>
              <th className="table-th">Rate (₹)</th>
              <th className="table-th">Department</th>
              <th className="table-th">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {loading ? (
              <tr><td colSpan={6} className="text-center py-10 text-gray-400">Loading…</td></tr>
            ) : rates.length === 0 ? (
              <tr><td colSpan={6} className="text-center py-10 text-gray-400">No rates found</td></tr>
            ) : rates.map(r => (
              <tr key={r._id} className="hover:bg-gray-50">
                <td className="table-td font-medium max-w-xs"><span title={r.materialId?.name} className="truncate block">{r.materialId?.name}</span></td>
                <td className="table-td"><span className="badge bg-gray-100 text-gray-600">{r.materialId?.unit}</span></td>
                <td className="table-td font-semibold text-primary-600">{r.year}</td>
                <td className="table-td font-bold text-gray-800 tabular-nums">₹{r.rate.toLocaleString('en-IN')}</td>
                <td className="table-td"><span className="badge bg-blue-50 text-blue-700">{r.departmentId?.code}</span></td>
                <td className="table-td">
                  <div className="flex gap-2">
                    <button onClick={() => openEdit(r)} className="p-1.5 hover:bg-blue-50 text-blue-600 rounded"><FiEdit className="w-4 h-4" /></button>
                    <button onClick={() => handleDelete(r._id)} className="p-1.5 hover:bg-red-50 text-red-500 rounded"><FiTrash2 className="w-4 h-4" /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {pagination.pages > 1 && (
          <div className="px-4 py-3 border-t flex items-center justify-between text-sm text-gray-500">
            <span>Total: {pagination.total}</span>
            <div className="flex gap-2">
              <button disabled={page===1} onClick={() => setPage(p=>p-1)} className="btn-secondary py-1 px-3 text-xs disabled:opacity-40">Prev</button>
              <span className="py-1 px-3">{page} / {pagination.pages}</span>
              <button disabled={page===pagination.pages} onClick={() => setPage(p=>p+1)} className="btn-secondary py-1 px-3 text-xs disabled:opacity-40">Next</button>
            </div>
          </div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-md shadow-xl">
            <div className="px-6 py-4 border-b flex items-center justify-between">
              <h3 className="font-semibold">{editing ? 'Edit Rate' : 'Add Rate'}</h3>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600">✕</button>
            </div>
            <div className="p-6 space-y-4">
              {!editing && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Material *</label>
                    <MaterialSearchSelect
                      value={form.materialId}
                      onChange={(id) => setForm(f => ({ ...f, materialId: id }))}
                      placeholder="Search material…"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Year *</label>
                      <select className="input-field" value={form.year} onChange={e => setForm(f => ({ ...f, year: parseInt(e.target.value) }))}>
                        {years.map(y => <option key={y}>{y}</option>)}
                      </select>
                    </div>
                    {user.role === 'superadmin' && (
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Department *</label>
                        <select className="input-field" value={form.departmentId} onChange={e => setForm(f => ({ ...f, departmentId: e.target.value }))}>
                          <option value="">Select…</option>
                          {departments.map(d => <option key={d._id} value={d._id}>{d.code}</option>)}
                        </select>
                      </div>
                    )}
                  </div>
                </>
              )}
              {editing && (
                <div className="p-3 bg-gray-50 rounded-lg text-sm text-gray-600">
                  <p className="font-medium">{editing.materialId?.name}</p>
                  <p className="text-xs text-gray-400 mt-0.5">Year {editing.year} · {editing.departmentId?.name}</p>
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Rate (₹) *</label>
                <input type="number" className="input-field" min="0" value={form.rate} onChange={e => setForm(f => ({ ...f, rate: e.target.value }))} placeholder="Enter rate per unit" />
              </div>
            </div>
            <div className="px-6 py-4 border-t flex gap-3 justify-end">
              <button onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button>
              <button onClick={handleSave} disabled={saving} className="btn-primary">{saving ? 'Saving…' : 'Save'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
