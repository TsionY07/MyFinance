import assert from 'node:assert/strict'
import { once } from 'node:events'
import express from 'express'
import { after, test } from 'node:test'

process.env.DATABASE_URL ||= 'postgresql://test:test@127.0.0.1:5432/test'
process.env.SESSION_SECRET ||= 'test-only-session-secret'
process.env.VERCEL = '1'

const [{ default: app }, { default: authRoutes }] = await Promise.all([
	import('../src/server.js'),
	import('../src/routes/auth.routes.js'),
])
const servers = []

async function listen(targetApp) {
	const server = targetApp.listen(0, '127.0.0.1')
	servers.push(server)
	await once(server, 'listening')
	return `http://127.0.0.1:${server.address().port}`
}

after(async () => {
	await Promise.all(servers.map((server) => new Promise((resolve, reject) => {
		server.close((error) => error ? reject(error) : resolve())
		server.closeAllConnections()
	})))
})

test('rejects mutating requests from an untrusted origin', async () => {
	const baseUrl = await listen(app)
	const response = await fetch(`${baseUrl}/api/v1/auth/login`, {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
			Origin: 'https://attacker.example',
		},
		body: '{}',
	})

	assert.equal(response.status, 403)
})

test('rate limits repeated login attempts', async () => {
	const testApp = express()
	testApp.use(express.json())
	testApp.use('/api/v1/auth', authRoutes)
	const baseUrl = await listen(testApp)

	for (let attempt = 1; attempt <= 10; attempt += 1) {
		const response = await fetch(`${baseUrl}/api/v1/auth/login`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: '{}',
		})
		assert.equal(response.status, 400)
	}

	const limitedResponse = await fetch(`${baseUrl}/api/v1/auth/login`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: '{}',
	})

	assert.equal(limitedResponse.status, 429)
})

test('rate limits repeated registration attempts', async () => {
	const testApp = express()
	testApp.use(express.json())
	testApp.use('/api/v1/auth', authRoutes)
	const baseUrl = await listen(testApp)

	for (let attempt = 1; attempt <= 5; attempt += 1) {
		const response = await fetch(`${baseUrl}/api/v1/auth/register`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: '{}',
		})
		assert.equal(response.status, 400)
	}

	const limitedResponse = await fetch(`${baseUrl}/api/v1/auth/register`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: '{}',
	})

	assert.equal(limitedResponse.status, 429)
})
