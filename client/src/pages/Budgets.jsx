import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import * as budgetService from '../services/budgetService.js'
import * as transactionService from '../services/transactionService.js'
import { getApiError } from '../services/api.js'
import Modal from '../components/common/Modal.jsx'
import ConfirmDialog from '../components/common/ConfirmDialog.jsx'

const today = () => new Date().toISOString().slice(0, 10)
const monthEnd = () => {
  const date = new Date()
  date.setMonth(date.getMonth() + 1, 0)
  return date.toISOString().slice(0, 10)
}
const formatMoney = (value) => `${Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 })} ETB`
const dateValue = (value) => String(value).slice(0, 10)

export default function Budgets() {
  const [searchParams] = useSearchParams()
  const [budgets, setBudgets] = useState([])
  const [categories, setCategories] = useState([])
  const [editing, setEditing] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  const budgetSearch = (searchParams.get('search') || '').trim().toLowerCase()
  const visibleBudgets = budgets.filter((budget) => [
    budget.name,
    budget.categoryName,
    budget.period,
    budget.amount,
    budget.spent,
    budget.startDate,
    budget.endDate,
  ].some((value) => String(value ?? '').toLowerCase().includes(budgetSearch)))

  async function loadBudgets() {
    setLoading(true)
    setError('')
    try {
      const [budgetRows, categoryRows] = await Promise.all([budgetService.listBudgets(), transactionService.listCategories()])
      setBudgets(budgetRows)
      setCategories(categoryRows.filter((category) => category.type === 'expense'))
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    Promise.all([budgetService.listBudgets(), transactionService.listCategories()])
      .then(([budgetRows, categoryRows]) => {
        setBudgets(budgetRows)
        setCategories(categoryRows.filter((category) => category.type === 'expense'))
      })
      .catch((requestError) => setError(getApiError(requestError)))
      .finally(() => setLoading(false))
  }, [])

  async function saveBudget(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    const form = new FormData(event.currentTarget)
    const data = {
      name: form.get('name'),
      amount: form.get('amount'),
      period: form.get('period'),
      categoryId: form.get('categoryId') || null,
      startDate: form.get('startDate'),
      endDate: form.get('endDate'),
    }
    try {
      if (editing?.id) await budgetService.updateBudget(editing.id, data)
      else await budgetService.createBudget(data)
      setEditing(null)
      await loadBudgets()
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setSaving(false)
    }
  }

  async function removeBudget() {
    if (!deleteTarget) return
    setDeleting(true)
    setError('')
    try {
      await budgetService.deleteBudget(deleteTarget.id)
      setDeleteTarget(null)
      await loadBudgets()
    } catch (requestError) {
      setError(getApiError(requestError))
      setDeleteTarget(null)
    } finally {
      setDeleting(false)
    }
  }

  return <>
    <div className="page-heading"><div><h1>Budgets</h1><p>Plan spending and track monthly limits.</p></div><button className="primary-button" onClick={() => setEditing({})}>+ Create budget</button></div>
    {error && <p className="action-error" role="alert">{error}</p>}
    {loading ? <div className="empty-state">Loading budgets...</div> : budgets.length === 0 ? <div className="empty-state">No budgets yet. Create one to start tracking a spending limit.</div> : visibleBudgets.length === 0 ? <div className="empty-state">No budgets match “{searchParams.get('search')}”.</div> : <section className="budget-grid">{visibleBudgets.map((budget) => {
      const spent = Number(budget.spent)
      const limit = Number(budget.amount)
      const percent = limit ? Math.min(100, Math.round((spent / limit) * 100)) : 0
      return <article className="metric-card budget-card" key={budget.id}>
        <div className="budget-title"><div><h3>{budget.name}</h3><span>{budget.period} · {budget.categoryName || 'All categories'}</span></div><div className="table-actions"><button className="small-button" onClick={() => setEditing(budget)}>Edit</button><button className="small-button danger-button" onClick={() => setDeleteTarget(budget)}>Delete</button></div></div>
        <div className="progress-track"><span style={{ width: `${percent}%` }} /></div>
        <div className="budget-values"><span>{formatMoney(spent)} spent ({percent}%)</span><strong>{formatMoney(limit)}</strong></div>
        <small>{new Date(`${dateValue(budget.startDate)}T00:00:00`).toLocaleDateString()} – {new Date(`${dateValue(budget.endDate)}T00:00:00`).toLocaleDateString()}</small>
      </article>
    })}</section>}
    {editing && <Modal title={editing.id ? 'Edit budget' : 'Create budget'} onClose={() => { setEditing(null); setError('') }}>
      <form className="data-form" onSubmit={saveBudget}>
        <label>Budget name<input name="name" required maxLength="120" defaultValue={editing.name || ''} placeholder="e.g. Monthly food" /></label>
        <div className="form-row">
          <label>Category<select name="categoryId" defaultValue={editing.categoryId || ''}><option value="">All expenses</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
          <label>Limit<input name="amount" type="number" min="0.01" step="0.01" required defaultValue={editing.amount || ''} /></label>
        </div>
        <div className="form-row">
          <label>Period<select name="period" defaultValue={editing.period || 'monthly'}><option value="weekly">Weekly</option><option value="monthly">Monthly</option><option value="yearly">Yearly</option></select></label>
          <label>Start date<input name="startDate" type="date" required defaultValue={editing.startDate ? dateValue(editing.startDate) : today()} /></label>
        </div>
        <label>End date<input name="endDate" type="date" required defaultValue={editing.endDate ? dateValue(editing.endDate) : monthEnd()} /></label>
        {error && <p className="action-error" role="alert">{error}</p>}
        <div className="form-actions"><button type="button" className="quiet-button" onClick={() => setEditing(null)}>Cancel</button><button className="primary-button" disabled={saving}>{saving ? 'Saving...' : 'Save budget'}</button></div>
      </form>
    </Modal>}
    {deleteTarget && <ConfirmDialog title="Delete budget?" message={`“${deleteTarget.name}” will be permanently deleted.`} onCancel={() => setDeleteTarget(null)} onConfirm={removeBudget} busy={deleting} />}
  </>
}
