import { Navigate, Route, Routes } from 'react-router-dom'
import MainLayout from '../layouts/MainLayout.jsx'
import Dashboard from '../pages/Dashboard.jsx'
import Transactions from '../pages/Transactions.jsx'
import Budgets from '../pages/Budgets.jsx'
import Reports from '../pages/Reports.jsx'
import Goals from '../pages/Goals.jsx'
import Login from '../pages/Login.jsx'
import Register from '../pages/Register.jsx'
import useAuth from '../hooks/useAuth.js'

function AuthenticatedLayout() {
  const { user, loading } = useAuth()
  if (loading) return <div className="screen-state">Loading your account...</div>
  return user ? <MainLayout /> : <Navigate to="/login" replace />
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route element={<AuthenticatedLayout />}>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/transactions" element={<Transactions />} />
        <Route path="/budgets" element={<Budgets />} />
        <Route path="/goals" element={<Goals />} />
        <Route path="/reports" element={<Reports />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
