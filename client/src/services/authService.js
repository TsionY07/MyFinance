import api, { getApiData } from './api.js'

export async function getCurrentUser() {
	return getApiData(await api.get('/auth/me'))
}

export async function login(credentials) {
	return getApiData(await api.post('/auth/login', credentials))
}

export async function register(details) {
	return getApiData(await api.post('/auth/register', details))
}

export async function logout() {
	return getApiData(await api.post('/auth/logout'))
}
