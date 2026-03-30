import { useEffect, useState } from 'react'
import { FiPlus, FiTrash2, FiUser } from 'react-icons/fi'
import api from '../services/api'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext'
import { formatDate, roleLabel } from '../utils/format'

const roleColors = {
  superadmin: 'bg-purple-100 text-purple-700',
  departmentadmin: 'bg-blue-100 text-blue-700',
  engineer: 'bg-green-100 text-green-700',
}

export default function Users() {
  const { user } = useAuth()
  const [users, setUsers] = useState([])
  const [departments, setDepartments] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'engineer', departmentId: '' })
  const [saving, setSaving] = useState(false)

  const fetch = async () => {
    setLoading(true)
    try {
      const { data } = await api.get('/auth/users', { params: { limit: 50 } })
      setUsers(data.data)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetch()
    api.get('/departments', { params: { limit: 100 } }).then(r => setDepartments(r.data.data))
  }, [])

  const handleCreate = async () => {
    setSaving(true)
    try {
      await api.post('/auth/register', form)
      toast.success('User created')
      setShowModal(false)
      fetch()
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create user')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id) => {
    if (!confirm('Delete this user?')) return
    try { await api.delete(`/auth/users/${id}`); toast.success('Deleted'); fetch() }
    catch { toast.error('Delete failed') }
  }

  const availableRoles = user?.role === 'superadmin'
    ? [{ value: 'superadmin', label: 'Super Admin' }, { value: 'departmentadmin', label: 'Dept Admin' }, { value: 'engineer', label: 'Engineer' }]
    : [{ value: 'engineer', label: 'Engineer' }]

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold text-gray-800">Users</h1><p className="text-gray-500 text-sm">Manage system users and roles</p></div>
        <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2"><FiPlus /> Add User</button>
      </div>

      <div className="card !p-0 overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="table-th">User</th>
              <th className="table-th">Role</th>
              <th className="table-th">Department</th>
              <th className="table-th">Joined</th>
              {user?.role === 'superadmin' && <th className="table-th">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {loading ? <tr><td colSpan={5} className="text-center py-10 text-gray-400">Loading...</td></tr>
              : users.map(u => (
              <tr key={u._id} className="hover:bg-gray-50">
                <td className="table-td">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center"><FiUser className="text-primary-600 w-4 h-4" /></div>
                    <div><p className="font-medium text-gray-800">{u.name}</p><p className="text-xs text-gray-400">{u.email}</p></div>
                  </div>
                </td>
                <td className="table-td"><span className={`badge ${roleColors[u.role]}`}>{roleLabel(u.role)}</span></td>
                <td className="table-td text-gray-500">{u.departmentId?.name || '-'}</td>
                <td className="table-td text-gray-400">{formatDate(u.createdAt)}</td>
                {user?.role === 'superadmin' && (
                  <td className="table-td">
                    {u._id !== user._id && <button onClick={() => handleDelete(u._id)} className="p-1.5 hover:bg-red-50 text-red-400 rounded"><FiTrash2 className="w-4 h-4" /></button>}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-md shadow-xl">
            <div className="px-6 py-4 border-b flex items-center justify-between">
              <h3 className="font-semibold">Add New User</h3>
              <button onClick={() => setShowModal(false)}>✕</button>
            </div>
            <div className="p-6 space-y-4">
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Full Name *</label><input className="input-field" value={form.name} onChange={e => setForm({...form, name: e.target.value})} /></div>
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Email *</label><input type="email" className="input-field" value={form.email} onChange={e => setForm({...form, email: e.target.value})} /></div>
              <div><label className="block text-sm font-medium text-gray-700 mb-1">Password *</label><input type="password" className="input-field" value={form.password} onChange={e => setForm({...form, password: e.target.value})} placeholder="Min 6 characters" /></div>
              <div className="grid grid-cols-2 gap-4">
                <div><label className="block text-sm font-medium text-gray-700 mb-1">Role *</label>
                  <select className="input-field" value={form.role} onChange={e => setForm({...form, role: e.target.value})}>
                    {availableRoles.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
                  </select>
                </div>
                <div><label className="block text-sm font-medium text-gray-700 mb-1">Department</label>
                  <select className="input-field" value={form.departmentId} onChange={e => setForm({...form, departmentId: e.target.value})}>
                    <option value="">Select...</option>
                    {departments.map(d => <option key={d._id} value={d._id}>{d.name}</option>)}
                  </select>
                </div>
              </div>
            </div>
            <div className="px-6 py-4 border-t flex gap-3 justify-end">
              <button onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button>
              <button onClick={handleCreate} disabled={saving} className="btn-primary">{saving ? 'Creating...' : 'Create User'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
