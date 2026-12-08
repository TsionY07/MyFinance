import { useEffect, useState } from 'react'
import { Pie, PieChart, ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts'
import { getOverview } from '../services/reportService.js'
import { listTransactions } from '../services/transactionService.js'
import { getApiError } from '../services/api.js'

function downloadCsv(rows) {
	const columns = ['Date', 'Description', 'Type', 'Category', 'Account', 'Amount']
	const values = rows.map((row) => [row.transactionDate, row.description, row.type, row.categoryName, row.accountName, row.amount])
	const csv = [columns, ...values].map((line) => line.map((value) => `"${String(value ?? '').replaceAll('"', '""')}"`).join(',')).join('\r\n')
	const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
	const link = document.createElement('a')
	link.href = url
	link.download = 'myfinance-transactions.csv'
	link.click()
	URL.revokeObjectURL(url)
}

export default function Reports() {
	const [overview, setOverview] = useState(null)
	const [error, setError] = useState('')
	const [exporting, setExporting] = useState(false)

	useEffect(() => {
		getOverview().then(setOverview).catch((requestError) => setError(getApiError(requestError)))
	}, [])

	async function exportTransactions() {
		setExporting(true)
		setError('')
		try {
			downloadCsv(await listTransactions())
		} catch (requestError) {
			setError(getApiError(requestError))
		} finally {
			setExporting(false)
		}
	}

	return <>
		<div className="page-heading"><div><h1>Reports</h1><p>Understand spending patterns and income trends.</p></div><button className="primary-button" onClick={exportTransactions} disabled={exporting}>{exporting ? 'Preparing...' : 'Export CSV'}</button></div>
		{error && <p className="action-error" role="alert">{error}</p>}
		<section className="report-grid">
			<article className="panel"><div className="panel-header"><h2>Income and expenses</h2></div><div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><BarChart data={overview?.cashFlow || []}><CartesianGrid stroke="#edf0ed" vertical={false}/><XAxis dataKey="month" axisLine={false} tickLine={false}/><YAxis axisLine={false} tickLine={false}/><Tooltip/><Bar dataKey="income" name="Income" fill="#34765a" radius={[5,5,0,0]}/><Bar dataKey="expenses" name="Expenses" fill="#c77a5f" radius={[5,5,0,0]}/></BarChart></ResponsiveContainer></div></article>
			<article className="panel"><div className="panel-header"><h2>Spending this month</h2></div><div className="chart-wrap">{overview?.spendingByCategory?.length ? <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={overview.spendingByCategory} dataKey="value" nameKey="name" innerRadius={55} outerRadius={95} fill="#34765a"/><Tooltip/></PieChart></ResponsiveContainer> : <div className="empty-state">No spending recorded this month.</div>}</div></article>
		</section>
	</>
}
