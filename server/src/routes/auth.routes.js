import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import { pool } from '../config/db.js'
import asyncHandler from '../middleware/asyncHandler.js'
import requireAuth from '../middleware/requireAuth.js'

const router = Router()
const loginRateLimit = rateLimit({
	windowMs: 15 * 60 * 1000,
	limit: 10,
	standardHeaders: true,
	legacyHeaders: false,
	message: { success: false, message: 'Too many sign-in attempts. Try again later.' },
})
const registrationRateLimit = rateLimit({
	windowMs: 60 * 60 * 1000,
	limit: 5,
	standardHeaders: true,
	legacyHeaders: false,
	message: { success: false, message: 'Too many registration attempts. Try again later.' },
})
const credentialsSchema = z.object({
	email: z.string().email().transform((value) => value.trim().toLowerCase()),
	password: z.string().min(8),
})

function startSession(req, userId) {
	return new Promise((resolve, reject) => {
		req.session.regenerate((error) => {
			if (error) return reject(error)
			req.session.userId = userId
			resolve()
		})
	})
}

router.post('/register', registrationRateLimit, asyncHandler(async (req, res) => {
	const parsed = z.object({
		fullName: z.string().trim().min(2).max(120),
		email: z.string().email().transform((value) => value.trim().toLowerCase()),
		password: z.string().min(8),
	}).safeParse(req.body)

	if (!parsed.success) {
		return res.status(400).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid registration details' })
	}

	const { fullName, email, password } = parsed.data
	const client = await pool.connect()
	let user

	try {
		await client.query('BEGIN')
		const passwordHash = await bcrypt.hash(password, 12)
		const result = await client.query(
			'INSERT INTO users (full_name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, full_name, email',
			[fullName, email, passwordHash],
		)
		user = result.rows[0]
		await client.query(
			'INSERT INTO accounts (user_id, name, account_type) VALUES ($1, $2, $3)',
			[user.id, 'Main account', 'checking'],
		)

		const defaults = [
			['Salary', 'income'], ['Freelance', 'income'], ['Other income', 'income'],
			['Food', 'expense'], ['Housing', 'expense'], ['Transportation', 'expense'],
			['Entertainment', 'expense'], ['Utilities', 'expense'], ['Shopping', 'expense'], ['Other expense', 'expense'],
		]
		for (const [name, type] of defaults) {
			await client.query('INSERT INTO categories (user_id, name, type) VALUES ($1, $2, $3)', [user.id, name, type])
		}
		await client.query('COMMIT')
	} catch (error) {
		await client.query('ROLLBACK')
		if (error.code === '23505') {
			return res.status(409).json({ success: false, message: 'An account with this email already exists' })
		}
		throw error
	} finally {
		client.release()
	}

	await startSession(req, user.id)
	res.status(201).json({ success: true, data: { id: user.id, fullName: user.full_name, email: user.email } })
}))

router.post('/login', loginRateLimit, asyncHandler(async (req, res) => {
	const parsed = credentialsSchema.safeParse(req.body)
	if (!parsed.success) {
		return res.status(400).json({ success: false, message: 'Enter a valid email and a password of at least 8 characters' })
	}

	const { email, password } = parsed.data
	const result = await pool.query('SELECT id, full_name, email, password_hash FROM users WHERE email = $1', [email])
	const user = result.rows[0]
	if (!user || !(await bcrypt.compare(password, user.password_hash))) {
		return res.status(401).json({ success: false, message: 'Email or password is incorrect' })
	}

	await startSession(req, user.id)
	res.json({ success: true, data: { id: user.id, fullName: user.full_name, email: user.email } })
}))

router.get('/me', requireAuth, asyncHandler(async (req, res) => {
	const result = await pool.query('SELECT id, full_name, email FROM users WHERE id = $1', [req.userId])
	if (!result.rows[0]) return res.status(401).json({ success: false, message: 'Session is no longer valid' })
	const user = result.rows[0]
	res.json({ success: true, data: { id: user.id, fullName: user.full_name, email: user.email } })
}))

router.post('/logout', requireAuth, (req, res, next) => {
	req.session.destroy((error) => {
		if (error) return next(error)
		res.clearCookie('myfinance.sid')
		res.json({ success: true, data: { loggedOut: true } })
	})
})

export default router
