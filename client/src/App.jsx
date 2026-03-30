import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import MainLayout from './layouts/MainLayout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Materials from './pages/Materials'
import Rates from './pages/Rates'
import Projects from './pages/Projects'
import ProjectDetail from './pages/ProjectDetail'
import CostSheet from './pages/CostSheet'
import Reports from './pages/Reports'
import Departments from './pages/Departments'
import Users from './pages/Users'
import XLSUpload from './pages/XLSUpload'

const ProtectedRoute = ({ children, roles }) => {
  const { isAuthenticated, user, loading } = useAuth()
  if (loading) return (
    <div className="flex items-center justify-center h-screen">
      <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary-600" />
    </div>
  )
  if (!isAuthenticated) return <Navigate to="/login" replace />
  if (roles && !roles.includes(user?.role)) return <Navigate to="/dashboard" replace />
  return children
}

export default function App() {
  const { isAuthenticated, loading } = useAuth()
  if (loading) return (
    <div className="flex items-center justify-center h-screen">
      <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary-600" />
    </div>
  )

  return (
    <Routes>
      <Route path="/login" element={!isAuthenticated ? <Login /> : <Navigate to="/dashboard" />} />
      <Route path="/" element={<ProtectedRoute><MainLayout /></ProtectedRoute>}>
        <Route index element={<Navigate to="/dashboard" />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="materials" element={<Materials />} />
        <Route path="rates" element={
          <ProtectedRoute roles={['superadmin','departmentadmin']}><Rates /></ProtectedRoute>
        } />
        <Route path="upload-xls" element={
          <ProtectedRoute roles={['superadmin','departmentadmin']}><XLSUpload /></ProtectedRoute>
        } />
        <Route path="projects" element={<Projects />} />
        <Route path="projects/:id" element={<ProjectDetail />} />
        <Route path="projects/:id/cost-sheet" element={<CostSheet />} />
        <Route path="reports" element={<Reports />} />
        <Route path="departments" element={
          <ProtectedRoute roles={['superadmin']}><Departments /></ProtectedRoute>
        } />
        <Route path="users" element={
          <ProtectedRoute roles={['superadmin','departmentadmin']}><Users /></ProtectedRoute>
        } />
      </Route>
      <Route path="*" element={<Navigate to="/dashboard" />} />
    </Routes>
  )
}
