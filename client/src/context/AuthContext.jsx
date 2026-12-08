import { useEffect, useState } from 'react'
import { AuthContext } from './authContext.js'
import * as authService from '../services/authService.js'

export function AuthProvider({ children }) {
	const [user, setUser] = useState(null)
	const [loading, setLoading] = useState(true)

	useEffect(() => {
		let active = true
		authService.getCurrentUser()
			.then((currentUser) => { if (active) setUser(currentUser) })
			.catch(() => { if (active) setUser(null) })
			.finally(() => { if (active) setLoading(false) })

		return () => { active = false }
	}, [])

	async function signIn(credentials) {
		const currentUser = await authService.login(credentials)
		setUser(currentUser)
		return currentUser
	}

	async function signUp(details) {
		const currentUser = await authService.register(details)
		setUser(currentUser)
		return currentUser
	}

	async function signOut() {
		await authService.logout()
		setUser(null)
	}

	return (
		<AuthContext.Provider value={{ user, loading, signIn, signUp, signOut }}>
			{children}
		</AuthContext.Provider>
	)
}
