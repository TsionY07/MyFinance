import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import * as transactionService from '../services/transactionService.js'
import { getApiError } from '../services/api.js'
import Modal from '../components/common/Modal.jsx'
import ConfirmDialog from '../components/common/ConfirmDialog.jsx'

const today = () => new Date().toISOString().slice(0, 10)
const formatMoney = (value) => `${Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 })} ETB`
const dateValue = (value) => String(value).slice(0, 10)

export default function Transactions() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [transactions, setTransactions] = useState([])
  const [accounts, setAccounts] = useState([])
  const [categories, setCategories] = useState([])
  const search = searchParams.get('search') || ''
  const [typeFilter, setTypeFilter] = useState('')
  const [accountFilter, setAccountFilter] = useState('')
  const [editing, setEditing] = useState(() => searchParams.get('new') === '1' ? {} : null)
  const [addingAccount, setAddingAccount] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [formType, setFormType] = useState('expense')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [savingAccount, setSavingAccount] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  const [accountError, setAccountError] = useState('')

  async function requestTransactions() {
    return Promise.all([
      transactionService.listTransactions(),
      transactionService.listAccounts(),
      transactionService.listCategories(),
    ])
  }

  async function loadTransactions() {
    setLoading(true)
    setError('')
    try {
      const [rows, accountRows, categoryRows] = await requestTransactions()
      setTransactions(rows)
      setAccounts(accountRows)
      setCategories(categoryRows)
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    requestTransactions()
      .then(([rows, accountRows, categoryRows]) => {
        setTransactions(rows)
        setAccounts(accountRows)
        setCategories(categoryRows)
      })
      .catch((requestError) => setError(getApiError(requestError)))
      .finally(() => setLoading(false))
  }, [])
  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setSearchParams({}, { replace: true })
    }
  }, [searchParams, setSearchParams])

  const visibleTransactions = useMemo(() => transactions.filter((item) => {
    const text = `${item.description || ''} ${item.categoryName || ''} ${item.accountName || ''}`.toLowerCase()
    return (!search || text.includes(search.toLowerCase()))
      && (!typeFilter || item.type === typeFilter)
      && (!accountFilter || item.accountId === accountFilter)
  }), [transactions, search, typeFilter, accountFilter])

  async function saveTransaction(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    const form = new FormData(event.currentTarget)
    const data = {
      type: form.get('type'),
      amount: form.get('amount'),
      description: form.get('description'),
      transactionDate: form.get('transactionDate'),
      accountId: form.get('accountId'),
      categoryId: form.get('categoryId') || null,
    }
    try {
      if (editing?.id) await transactionService.updateTransaction(editing.id, data)
      else await transactionService.createTransaction(data)
      setEditing(null)
      await loadTransactions()
    } catch (requestError) {
      setError(getApiError(requestError))
    } finally {
      setSaving(false)
    }
  }

  async function saveAccount(event) {
    event.preventDefault()
    setSavingAccount(true)
    setAccountError('')
    const form = new FormData(event.currentTarget)
    const data = {
      name: form.get('name'),
      accountType: form.get('accountType'),
    }
    try {
      const account = await transactionService.createAccount(data)
      setAccounts((current) => [...current, account])
      setAddingAccount(false)
    } catch (requestError) {
      setAccountError(getApiError(requestError))
    } finally {
      setSavingAccount(false)
    }
  }

  async function removeTransaction() {
    if (!deleteTarget) return
    setDeleting(true)
    setError('')
    try {
      await transactionService.deleteTransaction(deleteTarget.id)
      setDeleteTarget(null)
      await loadTransactions()
    } catch (requestError) {
      setError(getApiError(requestError))
      setDeleteTarget(null)
    } finally {
      setDeleting(false)
    }
  }

  const formCategories = categories.filter((category) => category.type === formType)

  function updateSearch(value) {
    const nextParams = new URLSearchParams(searchParams)
    if (value) nextParams.set('search', value)
    else nextParams.delete('search')
    setSearchParams(nextParams, { replace: true })
  }

  return <>
    <div className="page-heading"><div><h1>Transactions</h1><p>Review and manage your financial activity.</p></div><div className="table-actions"><button className="quiet-button" onClick={() => { setAccountError(''); setAddingAccount(true) }}>+ Add account</button><button className="primary-button" onClick={() => { setFormType('expense'); setEditing({}) }}>+ Add transaction</button></div></div>
    {error && <p className="action-error" role="alert">{error}</p>}
    <div className="filter-bar">
      <input aria-label="Search transactions" placeholder="Search transactions" value={search} onChange={(event) => updateSearch(event.target.value)} />
      <select aria-label="Filter by type" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}><option value="">All types</option><option value="income">Income</option><option value="expense">Expense</option></select>
      <select aria-label="Filter by account" value={accountFilter} onChange={(event) => setAccountFilter(event.target.value)}><option value="">All accounts</option>{accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}</select>
    </div>
    <div className="table-scroll"><table className="data-table"><thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Account</th><th>Amount</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>
      {!loading && visibleTransactions.map((item) => <tr key={item.id}>
        <td>{new Date(`${dateValue(item.transactionDate)}T00:00:00`).toLocaleDateString()}</td>
        <td><strong>{item.description || 'Transaction'}</strong></td><td>{item.categoryName || 'Uncategorized'}</td><td>{item.accountName}</td>
        <td className={`amount ${item.type}`}><strong>{item.type === 'income' ? '+' : '-'}{formatMoney(item.amount)}</strong></td>
        <td><div className="table-actions"><button className="small-button" onClick={() => { setFormType(item.type); setEditing(item) }}>Edit</button><button className="small-button danger-button" onClick={() => setDeleteTarget(item)}>Delete</button></div></td>
      </tr>)}
      {!loading && visibleTransactions.length === 0 && <tr><td colSpan="6" className="empty-state">No transactions found.</td></tr>}
      {loading && <tr><td colSpan="6" className="empty-state">Loading transactions...</td></tr>}
    </tbody></table></div>
    {editing && <Modal title={editing.id ? 'Edit transaction' : 'Add transaction'} onClose={() => { setEditing(null); setError('') }}>
      <form className="data-form" onSubmit={saveTransaction}>
        <div className="form-row">
          <label>Type<select name="type" value={formType} onChange={(event) => setFormType(event.target.value)}><option value="expense">Expense</option><option value="income">Income</option></select></label>
          <label>Amount<input name="amount" type="number" min="0.01" step="0.01" required defaultValue={editing.amount || ''} /></label>
        </div>
        <label>Description<input name="description" maxLength="500" required defaultValue={editing.description || ''} placeholder="e.g. Grocery shopping" /></label>
        <div className="form-row">
          <label>Category<select name="categoryId" defaultValue={editing.categoryId || ''}><option value="">Uncategorized</option>{formCategories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
          <label>Account<select name="accountId" required defaultValue={editing.accountId || accounts[0]?.id || ''}>{accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}</select></label>
        </div>
        <label>Date<input name="transactionDate" type="date" required defaultValue={editing.transactionDate ? dateValue(editing.transactionDate) : today()} /></label>
        {error && <p className="action-error" role="alert">{error}</p>}
        <div className="form-actions"><button type="button" className="quiet-button" onClick={() => setEditing(null)}>Cancel</button><button className="primary-button" disabled={saving}>{saving ? 'Saving...' : 'Save transaction'}</button></div>
      </form>
    </Modal>}
    {addingAccount && <Modal title="Add account" onClose={() => { setAddingAccount(false); setAccountError('') }}>
      <form className="data-form" onSubmit={saveAccount}>
        <label>Account name<input name="name" required maxLength="120" placeholder="e.g. Savings account" /></label>
        <label>Account type<select name="accountType" required defaultValue="bank"><option value="cash">Cash</option><option value="bank">Bank</option><option value="savings">Savings</option></select></label>
        {accountError && <p className="action-error" role="alert">{accountError}</p>}
        <div className="form-actions"><button type="button" className="quiet-button" onClick={() => { setAddingAccount(false); setAccountError('') }}>Cancel</button><button className="primary-button" disabled={savingAccount}>{savingAccount ? 'Saving...' : 'Save account'}</button></div>
      </form>
    </Modal>}
    {deleteTarget && <ConfirmDialog title="Delete transaction?" message={`“${deleteTarget.description || 'Transaction'}” will be permanently deleted.`} onCancel={() => setDeleteTarget(null)} onConfirm={removeTransaction} busy={deleting} />}
  </>
}
