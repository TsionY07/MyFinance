import api, { getApiData } from './api.js'

export async function listGoals() {
	return getApiData(await api.get('/goals'))
}

export async function createGoal(goal) {
	return getApiData(await api.post('/goals', goal))
}

export async function updateGoal(id, changes) {
	return getApiData(await api.patch(`/goals/${id}`, changes))
}

export async function deleteGoal(id) {
	return getApiData(await api.delete(`/goals/${id}`))
}
