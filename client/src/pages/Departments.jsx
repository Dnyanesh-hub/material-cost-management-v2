import { useEffect, useState } from 'react'
import { FiPlus, FiEdit, FiTrash2 } from 'react-icons/fi'
import api from '../services/api'
import toast from 'react-hot-toast'

export default function Departments() {
  const [departments, setDepartments] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState({ name: '', code: '', description: '' })
  const [saving, setSaving] = useState(false)

  const fetch = async () => {
    setLoading(true)
    try {
      const { data } = await api.get('/departments', { params: { limit: 100 } })
      setDepartments(data.data)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetch() }, [])

  const openCreate = () => { setEditing(null); setForm({ name: '', code: '', description: '' }); setShowModal(true) }
  const openEdit = (d) => { setEditing(d); setForm({ name: d.name, code: d.code, description: d.description || '' }); setShowModal(true) }

  const save = async () => {
    setSaving(true)
    try {
      editing ? await api.put(`/departments/${editing._id}`, form) : await api.post('/departments', form)
      toast.success(editing ? 'Updated' : 'Created')
      setShowModal(false)
      fetch()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed')
    } finally {
      setSaving(false)
    }
  }

  const del = async (id) => {
    if (!confirm('Delete department?')) return
    try { await api.delete(`/departments/${id}`); toast.success('Deleted'); fetch() }
    catch { toast.error('Delete failed') }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold text-gray-800">Departments</h1><p className="text-gray-500 text-sm">Manage government departments</p></div>
        <button onClick={openCreate} className="btn-primary flex items-center gap-2"><FiPlus /> Add Department</button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? <div className="col-span-3 text-center py-16 text-gray-400">Loading...</div>
          : departments.map(d => (
          <div key={d._id} className="card">
            <div className="flex items-start justify-between mb-2">
              <span className="badge bg-primary-100 text-primary-700 font-bold text-sm">{d.code}</span>
              <div className="flex gap-1">
                <button onClick={() => openEdit(d)} className="p-1.5 hover:bg-blue-50 text-blue-600 rounded"><FiEdit className="w-4 h-4" /></button>
                <button onClick={() => del(d._id)} className="p-1.5 hover:bg-red-50 text-red-400 rounded"><FiTrash2 className="w-4 h-4" /></button>
              </div>
            </div>
            <h3 className="font-semibold text-gray-800 mb-1">{d.name}</h3>
            <p className="text-sm text-gray-400">{d.description || 'No description'}</p>
          </div>
        ))}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-md shadow-xl">
            <div className="px-6 py-4 border-b flex items-center justify-between">
              <h3 className="font-semibold">{editing ? 'Edit Department' : 'Add Department'}</h3>
              <button onClick={() => setShowModal(false)}>✕</button>
            </div>
            <div className="p-6 space-y-4">
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Name *</label><input className="input-field" value={form.name} onChange={e => setForm({...form, name: e.target.value})} /></div>
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Code *</label><input className="input-field uppercase" value={form.code} onChange={e => setForm({...form, code: e.target.value.toUpperCase()})} placeholder="e.g. PWD" /></div>
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Description</label><textarea className="input-field resize-none" rows={3} value={form.description} onChange={e => setForm({...form, description: e.target.value})} /></div>
            </div>
            <div className="px-6 py-4 border-t flex gap-3 justify-end">
              <button onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button>
              <button onClick={save} disabled={saving} className="btn-primary">{saving ? 'Saving...' : 'Save'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
