import { Router } from 'express'
import { z } from 'zod'
import { pool } from '../config/db.js'
import asyncHandler from '../middleware/asyncHandler.js'
import requireAuth from '../middleware/requireAuth.js'

const router = Router()
router.use(requireAuth)

const goalSchema = z.object({
	title: z.string().trim().min(1).max(120),
	targetAmount: z.coerce.number().positive(),
	currentAmount: z.coerce.number().min(0),
	deadline: z.string().date().nullable().optional(),
	status: z.enum(['active', 'completed', 'paused']).optional().default('active'),
})

router.get('/', asyncHandler(async (req, res) => {
	const result = await pool.query(
		`SELECT id, title, target_amount AS "targetAmount", current_amount AS "currentAmount",
						deadline, status, created_at AS "createdAt"
		 FROM financial_goals WHERE user_id = $1 ORDER BY created_at DESC`,
		[req.userId],
	)
	res.json({ success: true, data: result.rows })
}))

router.post('/', asyncHandler(async (req, res) => {
	const parsed = goalSchema.safeParse(req.body)
	if (!parsed.success) return res.status(400).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid goal' })
	const data = parsed.data
	const result = await pool.query(
		`INSERT INTO financial_goals (user_id, title, target_amount, current_amount, deadline, status)
		 VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
		[req.userId, data.title, data.targetAmount, data.currentAmount, data.deadline || null, data.status],
	)
	res.status(201).json({ success: true, data: { id: result.rows[0].id } })
}))

router.patch('/:id', asyncHandler(async (req, res) => {
	const parsed = goalSchema.partial().safeParse(req.body)
	if (!parsed.success || Object.keys(parsed.data || {}).length === 0) {
		return res.status(400).json({ success: false, message: 'Provide valid goal fields to update' })
	}
	const currentResult = await pool.query('SELECT * FROM financial_goals WHERE id = $1 AND user_id = $2', [req.params.id, req.userId])
	if (!currentResult.rows[0]) return res.status(404).json({ success: false, message: 'Goal not found' })
	const current = currentResult.rows[0]
	const data = {
		title: parsed.data.title ?? current.title,
		targetAmount: parsed.data.targetAmount ?? Number(current.target_amount),
		currentAmount: parsed.data.currentAmount ?? Number(current.current_amount),
		deadline: parsed.data.deadline === undefined ? current.deadline : parsed.data.deadline,
		status: parsed.data.status ?? current.status,
	}
	await pool.query(
		`UPDATE financial_goals SET title = $1, target_amount = $2, current_amount = $3, deadline = $4, status = $5
		 WHERE id = $6 AND user_id = $7`,
		[data.title, data.targetAmount, data.currentAmount, data.deadline || null, data.status, req.params.id, req.userId],
	)
	res.json({ success: true, data: { updated: true } })
}))

router.delete('/:id', asyncHandler(async (req, res) => {
	const result = await pool.query('DELETE FROM financial_goals WHERE id = $1 AND user_id = $2 RETURNING id', [req.params.id, req.userId])
	if (!result.rowCount) return res.status(404).json({ success: false, message: 'Goal not found' })
	res.json({ success: true, data: { deleted: true } })
}))

export default router
