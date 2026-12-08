import { useEffect, useState } from 'react'
import * as goalService from '../services/goalService.js'
import { getApiError } from '../services/api.js'
import Modal from '../components/common/Modal.jsx'
import ConfirmDialog from '../components/common/ConfirmDialog.jsx'

const dateValue = (value) => value ? String(value).slice(0, 10) : ''
const formatMoney = (value) => `${Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })} ETB`

export default function Goals() {
	const [goals, setGoals] = useState([])
	const [editing, setEditing] = useState(null)
	const [deleteTarget, setDeleteTarget] = useState(null)
	const [loading, setLoading] = useState(true)
	const [saving, setSaving] = useState(false)
	const [deleting, setDeleting] = useState(false)
	const [error, setError] = useState('')

	async function loadGoals() {
		setLoading(true)
		setError('')
		try {
			setGoals(await goalService.listGoals())
		} catch (requestError) {
			setError(getApiError(requestError))
		} finally {
			setLoading(false)
		}
	}

	useEffect(() => {
		goalService.listGoals()
			.then(setGoals)
			.catch((requestError) => setError(getApiError(requestError)))
			.finally(() => setLoading(false))
	}, [])

	async function saveGoal(event) {
		event.preventDefault()
		setSaving(true)
		setError('')
		const form = new FormData(event.currentTarget)
		const data = {
			title: form.get('title'),
			targetAmount: form.get('targetAmount'),
			currentAmount: form.get('currentAmount'),
			deadline: form.get('deadline') || null,
			status: form.get('status'),
		}
		try {
			if (editing?.id) await goalService.updateGoal(editing.id, data)
			else await goalService.createGoal(data)
			setEditing(null)
			await loadGoals()
		} catch (requestError) {
			setError(getApiError(requestError))
		} finally {
			setSaving(false)
		}
	}

	async function removeGoal() {
		if (!deleteTarget) return
		setDeleting(true)
		setError('')
		try {
			await goalService.deleteGoal(deleteTarget.id)
			setDeleteTarget(null)
			await loadGoals()
		} catch (requestError) {
			setError(getApiError(requestError))
			setDeleteTarget(null)
		} finally {
			setDeleting(false)
		}
	}

	return <>
		<div className="page-heading"><div><h1>Goals</h1><p>Set targets and follow your progress.</p></div><button className="primary-button" onClick={() => setEditing({})}>+ Create goal</button></div>
		{error && <p className="action-error" role="alert">{error}</p>}
		{loading ? <div className="empty-state">Loading goals...</div> : goals.length === 0 ? <div className="empty-state">No goals yet. Create a goal to start tracking progress.</div> : <section className="budget-grid">{goals.map((goal) => {
			const current = Number(goal.currentAmount)
			const target = Number(goal.targetAmount)
			const percent = target ? Math.min(100, Math.round((current / target) * 100)) : 0
			return <article className="metric-card budget-card" key={goal.id}>
				<div className="budget-title"><div><h3>{goal.title}</h3><span>{goal.status}{goal.deadline ? ` · Due ${new Date(`${dateValue(goal.deadline)}T00:00:00`).toLocaleDateString()}` : ''}</span></div><div className="table-actions"><button className="small-button" onClick={() => setEditing(goal)}>Edit</button><button className="small-button danger-button" onClick={() => setDeleteTarget(goal)}>Delete</button></div></div>
				<div className="progress-track"><span style={{ width: `${percent}%` }} /></div>
				<div className="budget-values"><span>{formatMoney(current)} saved ({percent}%)</span><strong>{formatMoney(target)}</strong></div>
			</article>
		})}</section>}
		{editing && <Modal title={editing.id ? 'Edit goal' : 'Create goal'} onClose={() => { setEditing(null); setError('') }}>
			<form className="data-form" onSubmit={saveGoal}>
				<label>Goal name<input name="title" required maxLength="120" defaultValue={editing.title || ''} placeholder="e.g. Emergency fund" /></label>
				<div className="form-row"><label>Target amount<input name="targetAmount" type="number" min="0.01" step="0.01" required defaultValue={editing.targetAmount || ''} /></label><label>Saved so far<input name="currentAmount" type="number" min="0" step="0.01" required defaultValue={editing.currentAmount || 0} /></label></div>
				<div className="form-row"><label>Deadline<input name="deadline" type="date" defaultValue={dateValue(editing.deadline)} /></label><label>Status<select name="status" defaultValue={editing.status || 'active'}><option value="active">Active</option><option value="paused">Paused</option><option value="completed">Completed</option></select></label></div>
				{error && <p className="action-error" role="alert">{error}</p>}
				<div className="form-actions"><button type="button" className="quiet-button" onClick={() => setEditing(null)}>Cancel</button><button className="primary-button" disabled={saving}>{saving ? 'Saving...' : 'Save goal'}</button></div>
			</form>
		</Modal>}
		{deleteTarget && <ConfirmDialog title="Delete goal?" message={`“${deleteTarget.title}” will be permanently deleted.`} onCancel={() => setDeleteTarget(null)} onConfirm={removeGoal} busy={deleting} />}
	</>
}
