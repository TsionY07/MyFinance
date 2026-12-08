import { ArrowUpRight, ArrowDownRight } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import useAuth from '../hooks/useAuth.js'
import { getOverview } from '../services/reportService.js'
import { getApiError } from '../services/api.js'

const formatMoney = (value) => `${Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })} ETB`

export default function Dashboard() {
  const { user } = useAuth()
  const [overview, setOverview] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    getOverview().then(setOverview).catch((requestError) => setError(getApiError(requestError)))
  }, [])

  const summary = overview?.summary || { balance: 0, income: 0, expenses: 0, savings: 0 }
  const firstName = user?.fullName?.split(' ')[0] || 'there'

  return <>
    <div className="page-heading"><div><h1>Welcome, {firstName}</h1><p>Here is your financial overview.</p></div></div>
    {error && <p className="action-error" role="alert">{error}</p>}
    <section className="summary-grid">
      <article className="metric-card"><span>Total balance</span><strong>{formatMoney(summary.balance)}</strong><small><ArrowUpRight size={13}/> Current balance</small></article>
      <article className="metric-card"><span>Monthly income</span><strong>{formatMoney(summary.income)}</strong><small><ArrowUpRight size={13}/> This month</small></article>
      <article className="metric-card"><span>Monthly expenses</span><strong>{formatMoney(summary.expenses)}</strong><small><ArrowDownRight size={13}/> This month</small></article>
      <article className="metric-card"><span>Net savings</span><strong>{formatMoney(summary.savings)}</strong><small>{summary.income ? `${Math.round((summary.savings / summary.income) * 100)}% savings rate` : 'No income recorded this month'}</small></article>
    </section>
    <section className="dashboard-grid">
      <article className="panel"><div className="panel-header"><h2>Cash flow</h2><span>Last 6 months</span></div><div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><AreaChart data={overview?.cashFlow || []}><defs><linearGradient id="income" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#34765a" stopOpacity={0.3}/><stop offset="95%" stopColor="#34765a" stopOpacity={0}/></linearGradient></defs><CartesianGrid stroke="#edf0ed" vertical={false}/><XAxis dataKey="month" axisLine={false} tickLine={false}/><YAxis axisLine={false} tickLine={false}/><Tooltip/><Area type="monotone" dataKey="income" stroke="#34765a" fill="url(#income)"/><Area type="monotone" dataKey="expenses" stroke="#c77a5f" fill="transparent"/></AreaChart></ResponsiveContainer></div></article>
      <article className="panel"><div className="panel-header"><h2>Recent transactions</h2><Link to="/transactions">View all</Link></div><div className="transaction-list">{(overview?.recent || []).map((item) => <div className="transaction-row" key={item.id}><div className="transaction-icon">{(item.description || item.categoryName || '?').slice(0, 1).toUpperCase()}</div><div><strong>{item.description || 'Transaction'}</strong><span>{item.categoryName || 'Uncategorized'} · {item.accountName}</span></div><strong className={`amount ${item.type}`}>{item.type === 'income' ? '+' : '-'}{formatMoney(item.amount)}</strong></div>)}{overview && overview.recent.length === 0 && <div className="empty-state">Your transactions will appear here.</div>}</div></article>
    </section>
  </>
}
