import { Router } from 'express'
import { z } from 'zod'
import { pool } from '../config/db.js'
import asyncHandler from '../middleware/asyncHandler.js'
import requireAuth from '../middleware/requireAuth.js'

const router = Router()
router.use(requireAuth)

const accountSchema = z.object({
  name: z.string().trim().min(1).max(120),
  accountType: z.string().trim().min(1).max(30),
})

router.get('/', asyncHandler(async (req, res) => {
  const result = await pool.query(
    'SELECT id, name, account_type AS "accountType", currency FROM accounts WHERE user_id = $1 ORDER BY created_at, name',
    [req.userId],
  )
  res.json({ success: true, data: result.rows })
}))

router.post('/', asyncHandler(async (req, res) => {
  const parsed = accountSchema.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid account details' })
  }

  const { name, accountType } = parsed.data
  const result = await pool.query(
    `INSERT INTO accounts (user_id, name, account_type)
     VALUES ($1, $2, $3)
     RETURNING id, name, account_type AS "accountType", currency`,
    [req.userId, name, accountType],
  )
  res.status(201).json({ success: true, data: result.rows[0] })
}))

export default router