import { useState } from 'react'
import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import {
  FiHome, FiBox, FiDollarSign, FiFolderPlus, FiBarChart2,
  FiUsers, FiLogOut, FiMenu, FiX, FiSettings, FiDatabase, FiUpload
} from 'react-icons/fi'

const navItems = [
  { to: '/dashboard',   icon: FiHome,       label: 'Dashboard',           roles: ['superadmin','departmentadmin','engineer'] },
  { to: '/projects',    icon: FiFolderPlus, label: 'Projects',             roles: ['superadmin','departmentadmin','engineer'] },
  { to: '/materials',   icon: FiBox,        label: 'Materials',            roles: ['superadmin','departmentadmin','engineer'] },
  { to: '/rates',       icon: FiDollarSign, label: 'Material Rates',       roles: ['superadmin','departmentadmin'] },
  { to: '/upload-xls',  icon: FiUpload,     label: 'Upload Rate Book',     roles: ['superadmin','departmentadmin'] },
  { to: '/reports',     icon: FiBarChart2,  label: 'Reports & Analytics',  roles: ['superadmin','departmentadmin','engineer'] },
  { to: '/departments', icon: FiDatabase,   label: 'Departments',          roles: ['superadmin'] },
  { to: '/users',       icon: FiUsers,      label: 'Users',                roles: ['superadmin','departmentadmin'] },
]

export default function MainLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => { logout(); navigate('/login') }

  const filteredNav = navItems.filter(item => item.roles.includes(user?.role))

  const roleBadgeColor = {
    superadmin: 'bg-purple-100 text-purple-700',
    departmentadmin: 'bg-blue-100 text-blue-700',
    engineer: 'bg-green-100 text-green-700',
  }

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <aside className={`${sidebarOpen ? 'w-64' : 'w-16'} bg-primary-900 text-white flex flex-col transition-all duration-300 flex-shrink-0`}>
        {/* Logo */}
        <div className="flex items-center gap-3 px-4 py-5 border-b border-primary-700">
          <div className="w-8 h-8 bg-primary-500 rounded-lg flex items-center justify-center flex-shrink-0">
            <FiSettings className="w-4 h-4" />
          </div>
          {sidebarOpen && <span className="font-bold text-sm leading-tight">Material Cost<br/>Management</span>}
        </div>

        {/* Nav Items */}
        <nav className="flex-1 py-4 space-y-1 px-2">
          {filteredNav.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                  isActive
                    ? 'bg-primary-700 text-white font-medium'
                    : 'text-primary-200 hover:bg-primary-800 hover:text-white'
                }`
              }
            >
              <Icon className="w-5 h-5 flex-shrink-0" />
              {sidebarOpen && <span>{label}</span>}
            </NavLink>
          ))}
        </nav>

        {/* User Info */}
        {sidebarOpen && (
          <div className="p-4 border-t border-primary-700">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-8 h-8 rounded-full bg-primary-600 flex items-center justify-center text-sm font-bold flex-shrink-0">
                {user?.name?.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-medium truncate">{user?.name}</p>
                <span className={`badge text-xs ${roleBadgeColor[user?.role]}`}>{user?.role}</span>
              </div>
            </div>
            <button onClick={handleLogout} className="flex items-center gap-2 text-primary-300 hover:text-white text-sm w-full">
              <FiLogOut className="w-4 h-4" /> Logout
            </button>
          </div>
        )}
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top bar */}
        <header className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between">
          <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-1.5 rounded-lg hover:bg-gray-100">
            {sidebarOpen ? <FiX className="w-5 h-5" /> : <FiMenu className="w-5 h-5" />}
          </button>
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <span>Centralized Multi-Year Material Cost Management System</span>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
