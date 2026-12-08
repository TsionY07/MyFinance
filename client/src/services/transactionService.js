import api, { getApiData } from './api.js'

export async function listTransactions(filters = {}) {
	return getApiData(await api.get('/transactions', { params: filters }))
}

export async function createTransaction(transaction) {
	return getApiData(await api.post('/transactions', transaction))
}

export async function updateTransaction(id, changes) {
	return getApiData(await api.patch(`/transactions/${id}`, changes))
}

export async function deleteTransaction(id) {
	return getApiData(await api.delete(`/transactions/${id}`))
}

export async function listAccounts() {
	return getApiData(await api.get('/accounts'))
}

export async function createAccount(account) {
	return getApiData(await api.post('/accounts', account))
}

export async function listCategories() {
	return getApiData(await api.get('/categories'))
}
