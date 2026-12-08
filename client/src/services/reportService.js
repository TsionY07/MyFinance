import api, { getApiData } from './api.js'

export async function getOverview() {
	return getApiData(await api.get('/reports/overview'))
}
