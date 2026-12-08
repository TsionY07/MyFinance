import { Router } from 'express'
import { pool } from '../config/db.js'
import asyncHandler from '../middleware/asyncHandler.js'
import requireAuth from '../middleware/requireAuth.js'

const router = Router()
router.use(requireAuth)

router.get('/overview', asyncHandler(async (req, res) => {
	const userId = req.userId
	const [accounts, monthTotals, recent, monthly, categories] = await Promise.all([
		pool.query(
			`SELECT
				(SELECT COALESCE(SUM(opening_balance), 0) FROM accounts WHERE user_id = $1)
				+ (SELECT COALESCE(SUM(CASE WHEN type = 'income' THEN amount WHEN type = 'expense' THEN -amount ELSE 0 END), 0)
					FROM transactions WHERE user_id = $1) AS balance`,
			[userId],
		),
		pool.query(
			`SELECT COALESCE(SUM(amount) FILTER (WHERE type = 'income'), 0) AS income,
							COALESCE(SUM(amount) FILTER (WHERE type = 'expense'), 0) AS expenses
			 FROM transactions WHERE user_id = $1
				 AND transaction_date >= date_trunc('month', CURRENT_DATE)::date
				 AND transaction_date < (date_trunc('month', CURRENT_DATE) + interval '1 month')::date`,
			[userId],
		),
		pool.query(
			`SELECT t.id, t.type, t.amount, t.description, t.transaction_date AS "transactionDate",
							a.name AS "accountName", c.name AS "categoryName"
			 FROM transactions t JOIN accounts a ON a.id = t.account_id
			 LEFT JOIN categories c ON c.id = t.category_id
			 WHERE t.user_id = $1 ORDER BY t.transaction_date DESC, t.created_at DESC LIMIT 6`,
			[userId],
		),
		pool.query(
			`SELECT date_trunc('month', transaction_date)::date AS month,
							COALESCE(SUM(amount) FILTER (WHERE type = 'income'), 0) AS income,
							COALESCE(SUM(amount) FILTER (WHERE type = 'expense'), 0) AS expenses
			 FROM transactions WHERE user_id = $1
				 AND transaction_date >= (date_trunc('month', CURRENT_DATE) - interval '5 months')::date
			 GROUP BY date_trunc('month', transaction_date) ORDER BY month`,
			[userId],
		),
		pool.query(
			`SELECT c.name, COALESCE(SUM(t.amount), 0) AS value
			 FROM transactions t JOIN categories c ON c.id = t.category_id
			 WHERE t.user_id = $1 AND t.type = 'expense'
				 AND t.transaction_date >= date_trunc('month', CURRENT_DATE)::date
			 GROUP BY c.name ORDER BY value DESC`,
			[userId],
		),
	])

	const monthMap = new Map(monthly.rows.map((row) => [row.month.toISOString().slice(0, 7), row]))
	const cashFlow = Array.from({ length: 6 }, (_, index) => {
		const date = new Date()
		date.setDate(1)
		date.setMonth(date.getMonth() - (5 - index))
		const key = date.toISOString().slice(0, 7)
		const row = monthMap.get(key)
		return {
			month: date.toLocaleString('en', { month: 'short' }),
			income: Number(row?.income || 0),
			expenses: Number(row?.expenses || 0),
		}
	})
	const income = Number(monthTotals.rows[0]?.income || 0)
	const expenses = Number(monthTotals.rows[0]?.expenses || 0)
	const balance = Number(accounts.rows[0]?.balance || 0)

	res.json({
		success: true,
		data: {
			summary: { balance, income, expenses, savings: income - expenses },
			cashFlow,
			recent: recent.rows,
			spendingByCategory: categories.rows.map((row) => ({ ...row, value: Number(row.value) })),
		},
	})
}))

export default router
