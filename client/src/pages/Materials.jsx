import { useEffect, useState } from 'react'
import { FiPlus, FiEdit, FiTrash2, FiSearch } from 'react-icons/fi'
import api from '../services/api'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext'

const CATEGORIES = ['Civil','Electrical','Mechanical','Plumbing','Finishing','Structural','Labour','Other']
const UNITS      = ['kg','ton','bag','m3','liter','piece','sqm','rmt','quintal','day']

const categoryColor = {
  Civil:'bg-blue-100 text-blue-700', Structural:'bg-purple-100 text-purple-700',
  Labour:'bg-orange-100 text-orange-700', Electrical:'bg-yellow-100 text-yellow-700',
  Plumbing:'bg-cyan-100 text-cyan-700', Finishing:'bg-pink-100 text-pink-700',
  Mechanical:'bg-orange-100 text-orange-700', Other:'bg-gray-100 text-gray-700',
}

const defaultForm = { name:'', unit:'bag', category:'Civil', description:'' }

export default function Materials() {
  const { user } = useAuth()
  const [materials,setMaterials]   = useState([])
  const [loading,setLoading]       = useState(true)
  const [search,setSearch]         = useState('')
  const [catFilter,setCatFilter]   = useState('')
  const [unitFilter,setUnitFilter] = useState('')
  const [page,setPage]             = useState(1)
  const [pagination,setPagination] = useState({})
  const [showModal,setShowModal]   = useState(false)
  const [editing,setEditing]       = useState(null)
  const [form,setForm]             = useState(defaultForm)
  const [saving,setSaving]         = useState(false)

  const canEdit = ['superadmin','departmentadmin'].includes(user?.role)

  const fetchMaterials = async () => {
    setLoading(true)
    try {
      const params = { page, limit:20 }
      if (search)     params.search   = search
      if (catFilter)  params.category = catFilter
      if (unitFilter) params.unit     = unitFilter
      const { data } = await api.get('/materials', { params })
      setMaterials(data.data); setPagination(data.pagination)
    } catch { toast.error('Failed to load materials') }
    finally { setLoading(false) }
  }

  useEffect(() => { fetchMaterials() }, [page, catFilter, unitFilter])
  useEffect(() => {
    const t = setTimeout(() => { setPage(1); fetchMaterials() }, 350)
    return () => clearTimeout(t)
  }, [search])

  const openCreate = () => { setEditing(null); setForm(defaultForm); setShowModal(true) }
  const openEdit   = (m) => {
    setEditing(m)
    setForm({ name:m.name, unit:m.unit, category:m.category, description:m.description||'' })
    setShowModal(true)
  }

  const handleSave = async () => {
    if (!form.name.trim()) return toast.error('Name is required')
    setSaving(true)
    try {
      if (editing) { await api.put(`/materials/${editing._id}`, form); toast.success('Updated') }
      else         { await api.post('/materials', form); toast.success('Created') }
      setShowModal(false); fetchMaterials()
    } catch (err) { toast.error(err.response?.data?.message || 'Save failed') }
    finally { setSaving(false) }
  }

  const handleDelete = async (id) => {
    if (!confirm('Delete this material?')) return
    try { await api.delete(`/materials/${id}`); toast.success('Deleted'); fetchMaterials() }
    catch { toast.error('Delete failed') }
  }

  const hasFilters = search || catFilter || unitFilter
  const clearFilters = () => { setSearch(''); setCatFilter(''); setUnitFilter(''); setPage(1) }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Materials</h1>
          <p className="text-gray-500 text-sm mt-0.5">Catalogue · {pagination.total ?? '…'} total</p>
        </div>
        {canEdit && <button onClick={openCreate} className="btn-primary flex items-center gap-2"><FiPlus /> Add Material</button>}
      </div>

      <div className="card !p-4 space-y-3">
        <div className="relative">
          <FiSearch className="absolute left-3 top-2.5 text-gray-400 w-4 h-4" />
          <input className="input-field pl-9" placeholder="Search by name…"
            value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          <span className="text-xs text-gray-500 font-medium">Category:</span>
          {['', ...CATEGORIES].map(cat => (
            <button key={cat || 'all'}
              onClick={() => { setCatFilter(cat); setPage(1) }}
              className={`text-xs px-3 py-1 rounded-full border transition-colors ${catFilter===cat ? 'bg-primary-600 text-white border-primary-600' : 'bg-white text-gray-500 border-gray-200 hover:border-primary-300'}`}>
              {cat || 'All'}
            </button>
          ))}
          <span className="text-xs text-gray-500 font-medium ml-2">Unit:</span>
          <select className="input-field !w-28 !py-1 text-xs" value={unitFilter}
            onChange={e => { setUnitFilter(e.target.value); setPage(1) }}>
            <option value="">All</option>
            {UNITS.map(u => <option key={u}>{u}</option>)}
          </select>
          {hasFilters && <button onClick={clearFilters} className="text-xs text-red-500 hover:text-red-700 underline ml-1">Clear</button>}
        </div>
      </div>

      <div className="card !p-0 overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="table-th">Name</th><th className="table-th">Unit</th>
              <th className="table-th">Category</th><th className="table-th">Description</th>
              {canEdit && <th className="table-th">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {loading ? (
              <tr><td colSpan={5} className="text-center py-10 text-gray-400">Loading…</td></tr>
            ) : materials.length === 0 ? (
              <tr><td colSpan={5} className="text-center py-12 text-gray-400">
                {hasFilters ? 'No materials match your filters' : 'No materials found'}
              </td></tr>
            ) : materials.map(m => (
              <tr key={m._id} className="hover:bg-gray-50">
                <td className="table-td font-medium text-gray-800">{m.name}</td>
                <td className="table-td"><span className="badge bg-gray-100 text-gray-600">{m.unit}</span></td>
                <td className="table-td"><span className={`badge ${categoryColor[m.category]??'bg-gray-100 text-gray-600'}`}>{m.category}</span></td>
                <td className="table-td text-gray-400 text-xs max-w-xs truncate">{m.description||'-'}</td>
                {canEdit && (
                  <td className="table-td">
                    <div className="flex gap-2">
                      <button onClick={() => openEdit(m)} className="p-1.5 hover:bg-blue-50 text-blue-600 rounded"><FiEdit className="w-4 h-4" /></button>
                      <button onClick={() => handleDelete(m._id)} className="p-1.5 hover:bg-red-50 text-red-500 rounded"><FiTrash2 className="w-4 h-4" /></button>
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {pagination.pages > 1 && (
          <div className="px-4 py-3 border-t flex items-center justify-between text-sm text-gray-500">
            <span>Showing {(page-1)*20+1}–{Math.min(page*20, pagination.total)} of {pagination.total}</span>
            <div className="flex gap-2">
              <button disabled={page===1} onClick={() => setPage(p=>p-1)} className="btn-secondary py-1 px-3 text-xs disabled:opacity-40">← Prev</button>
              <span className="py-1 px-3">Page {page} / {pagination.pages}</span>
              <button disabled={page===pagination.pages} onClick={() => setPage(p=>p+1)} className="btn-secondary py-1 px-3 text-xs disabled:opacity-40">Next →</button>
            </div>
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-md shadow-xl">
            <div className="px-6 py-4 border-b flex items-center justify-between">
              <h3 className="font-semibold text-gray-800">{editing ? 'Edit Material' : 'Add Material'}</h3>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600">✕</button>
            </div>
            <div className="p-6 space-y-4">
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
                <input className="input-field" value={form.name} onChange={e => setForm({...form,name:e.target.value})} /></div>
              <div className="grid grid-cols-2 gap-4">
                <div><label className="block text-sm font-medium text-gray-700 mb-1">Unit *</label>
                  <select className="input-field" value={form.unit} onChange={e => setForm({...form,unit:e.target.value})}>
                    {UNITS.map(u => <option key={u}>{u}</option>)}</select></div>
                <div><label className="block text-sm font-medium text-gray-700 mb-1">Category *</label>
                  <select className="input-field" value={form.category} onChange={e => setForm({...form,category:e.target.value})}>
                    {CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></div>
              </div>
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                <textarea className="input-field resize-none" rows={3} value={form.description}
                  onChange={e => setForm({...form,description:e.target.value})} /></div>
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
