import { Router } from 'express'
import { z } from 'zod'
import { pool } from '../config/db.js'
import asyncHandler from '../middleware/asyncHandler.js'
import requireAuth from '../middleware/requireAuth.js'

const router = Router()
router.use(requireAuth)

const transactionSchema = z.object({
	type: z.enum(['income', 'expense']),
	amount: z.coerce.number().positive(),
	description: z.string().trim().max(500).optional().default(''),
	transactionDate: z.string().date(),
	accountId: z.string().uuid(),
	categoryId: z.string().uuid().nullable().optional(),
})

async function validateReferences(data, userId) {
	const account = await pool.query('SELECT id FROM accounts WHERE id = $1 AND user_id = $2', [data.accountId, userId])
	if (!account.rowCount) {
		const error = new Error('Choose a valid account')
		error.status = 400
		throw error
	}
	if (data.categoryId) {
		const category = await pool.query('SELECT id FROM categories WHERE id = $1 AND (user_id = $2 OR user_id IS NULL)', [data.categoryId, userId])
		if (!category.rowCount) {
			const error = new Error('Choose a valid category')
			error.status = 400
			throw error
		}
	}
}

const selectTransactions = `
	SELECT t.id, t.type, t.amount, t.description, t.transaction_date AS "transactionDate",
				 t.account_id AS "accountId", a.name AS "accountName",
				 t.category_id AS "categoryId", c.name AS "categoryName"
	FROM transactions t
	JOIN accounts a ON a.id = t.account_id
	LEFT JOIN categories c ON c.id = t.category_id
`

router.get('/', asyncHandler(async (req, res) => {
	const { type, accountId, search } = req.query
	const result = await pool.query(
		`${selectTransactions}
		 WHERE t.user_id = $1
			 AND ($2::text IS NULL OR t.type = $2)
			 AND ($3::uuid IS NULL OR t.account_id = $3)
			 AND ($4::text IS NULL OR t.description ILIKE $4 OR c.name ILIKE $4 OR a.name ILIKE $4)
		 ORDER BY t.transaction_date DESC, t.created_at DESC`,
		[req.userId, type || null, accountId || null, search ? `%${search}%` : null],
	)
	res.json({ success: true, data: result.rows })
}))

router.post('/', asyncHandler(async (req, res) => {
	const parsed = transactionSchema.safeParse(req.body)
	if (!parsed.success) return res.status(400).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid transaction' })
	const data = parsed.data
	await validateReferences(data, req.userId)
	const result = await pool.query(
		`INSERT INTO transactions (user_id, account_id, category_id, type, amount, description, transaction_date)
		 VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
		[req.userId, data.accountId, data.categoryId || null, data.type, data.amount, data.description, data.transactionDate],
	)
	res.status(201).json({ success: true, data: { id: result.rows[0].id } })
}))

router.patch('/:id', asyncHandler(async (req, res) => {
	const parsed = transactionSchema.partial().safeParse(req.body)
	if (!parsed.success || Object.keys(parsed.data || {}).length === 0) {
		return res.status(400).json({ success: false, message: 'Provide valid transaction fields to update' })
	}
	const currentResult = await pool.query('SELECT * FROM transactions WHERE id = $1 AND user_id = $2', [req.params.id, req.userId])
	if (!currentResult.rows[0]) return res.status(404).json({ success: false, message: 'Transaction not found' })
	const current = currentResult.rows[0]
	const data = {
		type: parsed.data.type ?? current.type,
		amount: parsed.data.amount ?? Number(current.amount),
		description: parsed.data.description ?? current.description,
		transactionDate: parsed.data.transactionDate ?? current.transaction_date.toISOString().slice(0, 10),
		accountId: parsed.data.accountId ?? current.account_id,
		categoryId: parsed.data.categoryId === undefined ? current.category_id : parsed.data.categoryId,
	}
	await validateReferences(data, req.userId)
	await pool.query(
		`UPDATE transactions SET account_id = $1, category_id = $2, type = $3, amount = $4,
			 description = $5, transaction_date = $6, updated_at = NOW()
		 WHERE id = $7 AND user_id = $8`,
		[data.accountId, data.categoryId, data.type, data.amount, data.description, data.transactionDate, req.params.id, req.userId],
	)
	res.json({ success: true, data: { updated: true } })
}))

router.delete('/:id', asyncHandler(async (req, res) => {
	const result = await pool.query('DELETE FROM transactions WHERE id = $1 AND user_id = $2 RETURNING id', [req.params.id, req.userId])
	if (!result.rowCount) return res.status(404).json({ success: false, message: 'Transaction not found' })
	res.json({ success: true, data: { deleted: true } })
}))

export default router
