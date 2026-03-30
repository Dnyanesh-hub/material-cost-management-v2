import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { FiPlus, FiSearch, FiEye, FiTrash2, FiCalendar } from 'react-icons/fi'
import api from '../services/api'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext'
import { formatCurrency } from '../utils/format'

const statusColors = { active: 'bg-green-100 text-green-700', completed: 'bg-blue-100 text-blue-700', suspended: 'bg-red-100 text-red-700' }

export default function Projects() {
  const { user } = useAuth()
  const [projects, setProjects] = useState([])
  const [departments, setDepartments] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({})
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState({ name: '', departmentId: '', startYear: 2021, endYear: 2025, tenderAmount: '', description: '', status: 'active' })
  const [saving, setSaving] = useState(false)
  const canCreate = ['superadmin', 'departmentadmin'].includes(user?.role)
  const currentYear = new Date().getFullYear()
  const years = Array.from({ length: 15 }, (_, i) => currentYear - 5 + i)

  useEffect(() => {
    if (canCreate) api.get('/departments', { params: { limit: 100 } }).then(r => setDepartments(r.data.data))
  }, [])

  const fetchProjects = async () => {
    setLoading(true)
    try {
      const params = { page, limit: 10 }
      if (search) params.search = search
      const { data } = await api.get('/projects', { params })
      setProjects(data.data)
      setPagination(data.pagination)
    } catch {
      toast.error('Failed to load projects')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchProjects() }, [page])
  useEffect(() => { const t = setTimeout(() => { setPage(1); fetchProjects() }, 400); return () => clearTimeout(t) }, [search])

  const handleCreate = async () => {
    setSaving(true)
    try {
      await api.post('/projects', form)
      toast.success('Project created!')
      setShowModal(false)
      fetchProjects()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create project')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id) => {
    if (!confirm('Delete this project?')) return
    try { await api.delete(`/projects/${id}`); toast.success('Deleted'); fetchProjects() }
    catch { toast.error('Delete failed') }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Projects</h1>
          <p className="text-gray-500 text-sm">Manage construction projects and cost sheets</p>
        </div>
        {canCreate && <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2"><FiPlus /> New Project</button>}
      </div>

      <div className="card !p-4">
        <div className="relative">
          <FiSearch className="absolute left-3 top-2.5 text-gray-400" />
          <input className="input-field pl-9" placeholder="Search projects..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          <div className="col-span-3 text-center py-16 text-gray-400">Loading...</div>
        ) : projects.length === 0 ? (
          <div className="col-span-3 text-center py-16 text-gray-400">No projects found</div>
        ) : projects.map(p => (
          <div key={p._id} className="card hover:shadow-md transition-shadow">
            <div className="flex items-start justify-between mb-3">
              <h3 className="font-semibold text-gray-800 leading-tight">{p.name}</h3>
              <span className={`badge ml-2 flex-shrink-0 ${statusColors[p.status]}`}>{p.status}</span>
            </div>
            <div className="space-y-2 text-sm text-gray-500 mb-4">
              <div className="flex items-center gap-2"><span className="badge bg-blue-50 text-blue-600">{p.departmentId?.code}</span><span>{p.departmentId?.name}</span></div>
              <div className="flex items-center gap-1.5"><FiCalendar className="w-3.5 h-3.5" />{p.startYear} – {p.endYear}</div>
              <div className="text-gray-700 font-medium">Tender: {formatCurrency(p.tenderAmount)}</div>
            </div>
            <div className="flex gap-2 pt-3 border-t border-gray-50">
              <Link to={`/projects/${p._id}`} className="btn-secondary flex-1 flex items-center justify-center gap-1 text-sm py-1.5"><FiEye /> View</Link>
              <Link to={`/projects/${p._id}/cost-sheet`} className="btn-primary flex-1 flex items-center justify-center gap-1 text-sm py-1.5">Cost Sheet</Link>
              {user?.role === 'superadmin' && <button onClick={() => handleDelete(p._id)} className="p-1.5 text-red-400 hover:bg-red-50 rounded"><FiTrash2 /></button>}
            </div>
          </div>
        ))}
      </div>

      {pagination.pages > 1 && (
        <div className="flex justify-center gap-2">
          <button disabled={page===1} onClick={() => setPage(p=>p-1)} className="btn-secondary py-1 px-4 text-sm disabled:opacity-40">← Prev</button>
          <span className="py-1 px-4 text-sm text-gray-500">Page {page} of {pagination.pages}</span>
          <button disabled={page===pagination.pages} onClick={() => setPage(p=>p+1)} className="btn-secondary py-1 px-4 text-sm disabled:opacity-40">Next →</button>
        </div>
      )}

      {/* Create Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-lg shadow-xl">
            <div className="px-6 py-4 border-b flex items-center justify-between">
              <h3 className="font-semibold text-gray-800">Create New Project</h3>
              <button onClick={() => setShowModal(false)} className="text-gray-400">✕</button>
            </div>
            <div className="p-6 space-y-4">
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Project Name *</label><input className="input-field" value={form.name} onChange={e => setForm({...form, name: e.target.value})} /></div>
              {user.role === 'superadmin' && (
                <div><label className="block text-sm font-medium text-gray-700 mb-1">Department *</label>
                  <select className="input-field" value={form.departmentId} onChange={e => setForm({...form, departmentId: e.target.value})}>
                    <option value="">Select department...</option>
                    {departments.map(d => <option key={d._id} value={d._id}>{d.name}</option>)}
                  </select>
                </div>
              )}
              <div className="grid grid-cols-2 gap-4">
                <div><label className="block text-sm font-medium text-gray-700 mb-1">Start Year *</label>
                  <select className="input-field" value={form.startYear} onChange={e => setForm({...form, startYear: parseInt(e.target.value)})}>
                    {years.map(y => <option key={y}>{y}</option>)}
                  </select>
                </div>
                <div><label className="block text-sm font-medium text-gray-700 mb-1">End Year *</label>
                  <select className="input-field" value={form.endYear} onChange={e => setForm({...form, endYear: parseInt(e.target.value)})}>
                    {years.map(y => <option key={y}>{y}</option>)}
                  </select>
                </div>
              </div>
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Tender Amount (₹) *</label><input type="number" className="input-field" value={form.tenderAmount} onChange={e => setForm({...form, tenderAmount: e.target.value})} /></div>
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Description</label><textarea className="input-field resize-none" rows={2} value={form.description} onChange={e => setForm({...form, description: e.target.value})} /></div>
            </div>
            <div className="px-6 py-4 border-t flex gap-3 justify-end">
              <button onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button>
              <button onClick={handleCreate} disabled={saving} className="btn-primary">{saving ? 'Creating...' : 'Create Project'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
