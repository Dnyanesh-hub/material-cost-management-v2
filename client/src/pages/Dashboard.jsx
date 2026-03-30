import { useEffect, useState } from 'react'
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts'
import { FiFolder, FiBox, FiTrendingUp, FiAlertTriangle, FiDollarSign, FiDatabase } from 'react-icons/fi'
import api from '../services/api'
import { useAuth } from '../context/AuthContext'
import { formatCurrency } from '../utils/format'

const COLORS = ['#3b82f6', '#22c55e', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4']

const StatCard = ({ icon: Icon, label, value, sub, color }) => (
  <div className="stat-card">
    <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${color}`}>
      <Icon className="w-6 h-6 text-white" />
    </div>
    <div>
      <p className="text-sm text-gray-500">{label}</p>
      <p className="text-xl font-bold text-gray-800">{value}</p>
      {sub && <p className="text-xs text-gray-400 mt-0.5">{sub}</p>}
    </div>
  </div>
)

export default function Dashboard() {
  const { user } = useAuth()
  const [summary, setSummary] = useState(null)
  const [yearlyData, setYearlyData] = useState([])
  const [escalationData, setEscalationData] = useState([])
  const [deptData, setDeptData] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetch = async () => {
      try {
        const [s, y, e] = await Promise.all([
          api.get('/analytics/summary'),
          api.get('/analytics/yearly-expenditure'),
          api.get('/analytics/escalation'),
        ])
        setSummary(s.data.data)
        setYearlyData(y.data.data)
        setEscalationData(e.data.data.slice(0, 5))

        if (user.role === 'superadmin') {
          const d = await api.get('/analytics/dept-expenditure')
          setDeptData(d.data.data)
        }
      } catch (e) {
        console.error(e)
      } finally {
        setLoading(false)
      }
    }
    fetch()
  }, [])

  if (loading) return <div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600" /></div>

  const escalationIsNeg = summary?.escalation < 0

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-800">Dashboard</h1>
        <p className="text-gray-500 text-sm mt-1">Multi-Year Material Cost Management Overview</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        <StatCard icon={FiFolder} label="Total Projects" value={summary?.totalProjects ?? 0} sub={`${summary?.activeProjects} active`} color="bg-primary-600" />
        <StatCard icon={FiBox} label="Materials" value={summary?.totalMaterials ?? 0} color="bg-emerald-500" />
        <StatCard icon={FiDollarSign} label="Total Tender Value" value={formatCurrency(summary?.totalTender)} color="bg-amber-500" />
        <StatCard icon={FiTrendingUp} label="Actual Expenditure" value={formatCurrency(summary?.totalActual)} color="bg-blue-500" />
        <StatCard
          icon={FiAlertTriangle}
          label="Total Escalation"
          value={formatCurrency(Math.abs(summary?.escalation))}
          sub={`${summary?.escalationPercent}% ${escalationIsNeg ? 'under' : 'over'} budget`}
          color={escalationIsNeg ? 'bg-green-500' : 'bg-red-500'}
        />
        {user.role === 'superadmin' && <StatCard icon={FiDatabase} label="Departments" value={summary?.totalDepts ?? 0} color="bg-purple-500" />}
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="font-semibold text-gray-700 mb-4">Year-wise Expenditure</h3>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={yearlyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="year" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} tickFormatter={v => `₹${(v/100000).toFixed(0)}L`} />
              <Tooltip formatter={v => [formatCurrency(v), 'Cost']} />
              <Bar dataKey="totalCost" fill="#3b82f6" radius={[4,4,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <h3 className="font-semibold text-gray-700 mb-4">Project Escalation Analysis</h3>
          <div className="overflow-auto max-h-64">
            <table className="w-full text-sm">
              <thead><tr className="border-b"><th className="table-th">Project</th><th className="table-th">Tender</th><th className="table-th">Actual</th><th className="table-th">Escalation</th></tr></thead>
              <tbody>
                {escalationData.map(p => (
                  <tr key={p.projectId} className="border-b hover:bg-gray-50">
                    <td className="table-td font-medium">{p.name}</td>
                    <td className="table-td">{formatCurrency(p.tenderAmount)}</td>
                    <td className="table-td">{formatCurrency(p.actualCost)}</td>
                    <td className="table-td">
                      <span className={`badge ${p.escalation > 0 ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>
                        {p.escalation > 0 ? '+' : ''}{p.escalationPercent}%
                      </span>
                    </td>
                  </tr>
                ))}
                {escalationData.length === 0 && <tr><td colSpan={4} className="table-td text-center text-gray-400 py-8">No data yet</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Department Pie Chart (superadmin only) */}
      {user.role === 'superadmin' && deptData.length > 0 && (
        <div className="card">
          <h3 className="font-semibold text-gray-700 mb-4">Department-wise Expenditure</h3>
          <div className="flex items-center gap-8">
            <ResponsiveContainer width="50%" height={220}>
              <PieChart>
                <Pie data={deptData} dataKey="totalCost" nameKey="name" cx="50%" cy="50%" outerRadius={90} label={({ name, percent }) => `${name} ${(percent*100).toFixed(0)}%`}>
                  {deptData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip formatter={v => formatCurrency(v)} />
              </PieChart>
            </ResponsiveContainer>
            <div className="space-y-2">
              {deptData.map((d, i) => (
                <div key={d._id} className="flex items-center gap-2 text-sm">
                  <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: COLORS[i % COLORS.length] }} />
                  <span className="text-gray-600">{d.name}</span>
                  <span className="font-semibold text-gray-800 ml-auto">{formatCurrency(d.totalCost)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
