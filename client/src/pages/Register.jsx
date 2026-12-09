import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import useAuth from '../hooks/useAuth.js'
import { getApiError } from '../services/api.js'

export default function Register() {
	const { user, loading, signUp } = useAuth()
	const navigate = useNavigate()
	const [values, setValues] = useState({ fullName: '', email: '', password: '' })
	const [error, setError] = useState('')
	const [submitting, setSubmitting] = useState(false)

	if (loading) return <div className="screen-state">Loading your account...</div>
	if (user) return <Navigate to="/dashboard" replace />

	async function handleSubmit(event) {
		event.preventDefault()
		setError('')
		setSubmitting(true)
		try {
			await signUp(values)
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
				<h1>Create your account</h1>
				<p>Track your personal budget and finances in MyFinance.</p>
				<p className="auth-security-note">Create a unique password for MyFinance. Never reuse your bank, email, or Google password.</p>
				{error && <div className="form-error" role="alert">{error}</div>}
				<label>Full name<input autoComplete="name" required maxLength="120" value={values.fullName} onChange={(event) => setValues({ ...values, fullName: event.target.value })} /></label>
				<label>Email address<input type="email" autoComplete="email" required value={values.email} onChange={(event) => setValues({ ...values, email: event.target.value })} /></label>
				<label>Password<input type="password" autoComplete="new-password" minLength="8" required value={values.password} onChange={(event) => setValues({ ...values, password: event.target.value })} /></label>
				<button className="primary-button auth-submit" disabled={submitting}>{submitting ? 'Creating account...' : 'Create account'}</button>
				<div className="auth-switch">Already registered? <Link to="/login">Sign in</Link></div>
			</form>
		</main>
	)
}
