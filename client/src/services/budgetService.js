import api, { getApiData } from './api.js'

export async function listBudgets() {
	return getApiData(await api.get('/budgets'))
}

export async function createBudget(budget) {
	return getApiData(await api.post('/budgets', budget))
}

export async function updateBudget(id, changes) {
	return getApiData(await api.patch(`/budgets/${id}`, changes))
}

export async function deleteBudget(id) {
	return getApiData(await api.delete(`/budgets/${id}`))
}
