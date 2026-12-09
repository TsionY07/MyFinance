import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import useAuth from '../hooks/useAuth.js'
import { getApiError } from '../services/api.js'

export default function Login() {
	const { user, loading, signIn } = useAuth()
	const navigate = useNavigate()
	const [values, setValues] = useState({ email: '', password: '' })
	const [error, setError] = useState('')
	const [submitting, setSubmitting] = useState(false)

	if (loading) return <div className="screen-state">Loading your account...</div>
	if (user) return <Navigate to="/dashboard" replace />

	async function handleSubmit(event) {
		event.preventDefault()
		setError('')
		setSubmitting(true)
		try {
			await signIn(values)
			navigate('/dashboard', { replace: true })
		} catch (requestError) {
			setError(getApiError(requestError))
		} finally {
			setSubmitting(false)
		}
	}

	return (
		<main className="auth-page">
			<form className="auth-panel" onSubmit={handleSubmit}>
				<div className="brand auth-brand"><span className="brand-mark">M</span><span>MyFinance</span></div>
				<h1>Welcome back</h1>
				<p>Sign in to your MyFinance account.</p>
				<p className="auth-security-note">MyFinance is a budgeting app, not a bank sign-in. Use only your unique MyFinance password—never your bank, email, or Google password.</p>
				{error && <div className="form-error" role="alert">{error}</div>}
				<label>Email address<input type="email" autoComplete="email" required value={values.email} onChange={(event) => setValues({ ...values, email: event.target.value })} /></label>
				<label>Password<input type="password" autoComplete="current-password" minLength="8" required value={values.password} onChange={(event) => setValues({ ...values, password: event.target.value })} /></label>
				<button className="primary-button auth-submit" disabled={submitting}>{submitting ? 'Signing in...' : 'Sign in'}</button>
				<div className="auth-switch">New to MyFinance? <Link to="/register">Create an account</Link></div>
			</form>
		</main>
	)
}
