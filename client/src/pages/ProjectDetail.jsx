import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { FiArrowLeft, FiFileText } from 'react-icons/fi'
import api from '../services/api'
import { formatCurrency } from '../utils/format'

export default function ProjectDetail() {
  const { id } = useParams()
  const [project, setProject] = useState(null)
  const [breakdown, setBreakdown] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([api.get(`/projects/${id}`), api.get(`/projects/${id}/yearly-breakdown`)]).then(([p, b]) => {
      setProject(p.data.data)
      setBreakdown(b.data.data)
    }).finally(() => setLoading(false))
  }, [id])

  if (loading) return <div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600" /></div>
  if (!project) return <div className="text-center py-20 text-gray-400">Project not found</div>

  const over = project.escalation > 0

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link to="/projects" className="p-2 hover:bg-gray-100 rounded-lg"><FiArrowLeft /></Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-800">{project.name}</h1>
          <p className="text-gray-500 text-sm">{project.departmentId?.name} · {project.startYear}–{project.endYear}</p>
        </div>
        <Link to={`/projects/${id}/cost-sheet`} className="ml-auto btn-primary flex items-center gap-2"><FiFileText /> Open Cost Sheet</Link>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Tender Amount', value: formatCurrency(project.tenderAmount), color: 'text-primary-600' },
          { label: 'Actual Cost', value: formatCurrency(project.totalActualCost), color: 'text-gray-800' },
          { label: 'Escalation', value: formatCurrency(Math.abs(project.escalation)), color: over ? 'text-red-600' : 'text-green-600' },
          { label: 'Escalation %', value: `${Math.abs(project.escalationPercent)}%`, color: over ? 'text-red-600' : 'text-green-600' },
        ].map(c => (
          <div key={c.label} className="card text-center">
            <p className="text-xs text-gray-500 mb-1">{c.label}</p>
            <p className={`text-xl font-bold ${c.color}`}>{c.value}</p>
          </div>
        ))}
      </div>

      {/* Status Banner */}
      <div className={`rounded-xl p-4 ${over ? 'bg-red-50 border border-red-200' : 'bg-green-50 border border-green-200'}`}>
        <p className={`font-semibold ${over ? 'text-red-700' : 'text-green-700'}`}>
          {over
            ? `⚠️ Project is over budget by ${formatCurrency(project.escalation)} (${project.escalationPercent}%)`
            : `✅ Project is under budget by ${formatCurrency(Math.abs(project.escalation))}`}
        </p>
      </div>

      {/* Year-wise Chart */}
      {breakdown.length > 0 && (
        <div className="card">
          <h3 className="font-semibold text-gray-700 mb-4">Year-wise Expenditure Breakdown</h3>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={breakdown.map(b => ({ year: b._id, cost: b.totalCost, items: b.itemCount }))}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="year" />
              <YAxis tickFormatter={v => `₹${(v/100000).toFixed(0)}L`} />
              <Tooltip formatter={v => [formatCurrency(v), 'Total Cost']} />
              <Bar dataKey="cost" fill="#3b82f6" radius={[4,4,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Project Info */}
      <div className="card">
        <h3 className="font-semibold text-gray-700 mb-4">Project Information</h3>
        <dl className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
          {[
            { label: 'Status', value: project.status },
            { label: 'Department', value: project.departmentId?.name },
            { label: 'Duration', value: `${project.startYear} – ${project.endYear}` },
            { label: 'Created By', value: project.createdBy?.name },
            { label: 'Description', value: project.description || '-' },
          ].map(({ label, value }) => (
            <div key={label}>
              <dt className="text-gray-400 text-xs mb-0.5">{label}</dt>
              <dd className="text-gray-700 font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  )
}
