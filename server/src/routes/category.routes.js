import { Router } from 'express'
import { pool } from '../config/db.js'
import asyncHandler from '../middleware/asyncHandler.js'
import requireAuth from '../middleware/requireAuth.js'

const router = Router()
router.use(requireAuth)

router.get('/', asyncHandler(async (req, res) => {
	const result = await pool.query(
		'SELECT id, name, type, icon, color FROM categories WHERE user_id = $1 OR user_id IS NULL ORDER BY type, name',
		[req.userId],
	)
	res.json({ success: true, data: result.rows })
}))

export default router
