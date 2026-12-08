import { Router } from 'express'
import { z } from 'zod'
import { pool } from '../config/db.js'
import asyncHandler from '../middleware/asyncHandler.js'
import requireAuth from '../middleware/requireAuth.js'

const router = Router()
router.use(requireAuth)

const budgetSchema = z.object({
	name: z.string().trim().min(1).max(120),
	amount: z.coerce.number().positive(),
	period: z.enum(['weekly', 'monthly', 'yearly']),
	startDate: z.string().date(),
	endDate: z.string().date(),
	categoryId: z.string().uuid().nullable().optional(),
})
const budgetSelect = `
	SELECT b.id, b.name, b.amount, b.period, b.start_date AS "startDate", b.end_date AS "endDate",
				 b.category_id AS "categoryId", c.name AS "categoryName",
				 COALESCE(SUM(t.amount) FILTER (WHERE t.type = 'expense'), 0) AS spent
	FROM budgets b
	LEFT JOIN categories c ON c.id = b.category_id
	LEFT JOIN transactions t ON t.user_id = b.user_id AND t.transaction_date BETWEEN b.start_date AND b.end_date
		AND (b.category_id IS NULL OR t.category_id = b.category_id)
`

router.get('/', asyncHandler(async (req, res) => {
	const result = await pool.query(
		`${budgetSelect} WHERE b.user_id = $1 GROUP BY b.id, c.name ORDER BY b.start_date DESC, b.name`,
		[req.userId],
	)
	res.json({ success: true, data: result.rows })
}))

router.post('/', asyncHandler(async (req, res) => {
	const parsed = budgetSchema.safeParse(req.body)
	if (!parsed.success) return res.status(400).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid budget' })
	const data = parsed.data
	if (data.endDate < data.startDate) return res.status(400).json({ success: false, message: 'End date must be on or after the start date' })
	if (data.categoryId) {
		const category = await pool.query('SELECT id FROM categories WHERE id = $1 AND (user_id = $2 OR user_id IS NULL)', [data.categoryId, req.userId])
		if (!category.rowCount) return res.status(400).json({ success: false, message: 'Choose a valid category' })
	}
	const result = await pool.query(
		`INSERT INTO budgets (user_id, category_id, name, amount, period, start_date, end_date)
		 VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
		[req.userId, data.categoryId || null, data.name, data.amount, data.period, data.startDate, data.endDate],
	)
	res.status(201).json({ success: true, data: { id: result.rows[0].id } })
}))

router.patch('/:id', asyncHandler(async (req, res) => {
	const parsed = budgetSchema.partial().safeParse(req.body)
	if (!parsed.success || Object.keys(parsed.data || {}).length === 0) {
		return res.status(400).json({ success: false, message: 'Provide valid budget fields to update' })
	}
	const currentResult = await pool.query('SELECT * FROM budgets WHERE id = $1 AND user_id = $2', [req.params.id, req.userId])
	if (!currentResult.rows[0]) return res.status(404).json({ success: false, message: 'Budget not found' })
	const current = currentResult.rows[0]
	const data = {
		name: parsed.data.name ?? current.name,
		amount: parsed.data.amount ?? Number(current.amount),
		period: parsed.data.period ?? current.period,
		startDate: parsed.data.startDate ?? current.start_date.toISOString().slice(0, 10),
		endDate: parsed.data.endDate ?? current.end_date.toISOString().slice(0, 10),
		categoryId: parsed.data.categoryId === undefined ? current.category_id : parsed.data.categoryId,
	}
	if (data.endDate < data.startDate) return res.status(400).json({ success: false, message: 'End date must be on or after the start date' })
	await pool.query(
		`UPDATE budgets SET name = $1, amount = $2, period = $3, start_date = $4, end_date = $5, category_id = $6
		 WHERE id = $7 AND user_id = $8`,
		[data.name, data.amount, data.period, data.startDate, data.endDate, data.categoryId, req.params.id, req.userId],
	)
	res.json({ success: true, data: { updated: true } })
}))

router.delete('/:id', asyncHandler(async (req, res) => {
	const result = await pool.query('DELETE FROM budgets WHERE id = $1 AND user_id = $2 RETURNING id', [req.params.id, req.userId])
	if (!result.rowCount) return res.status(404).json({ success: false, message: 'Budget not found' })
	res.json({ success: true, data: { deleted: true } })
}))

export default router
