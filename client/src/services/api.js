import axios from 'axios'

const api = axios.create({
	baseURL: import.meta.env.VITE_API_URL || '/api/v1',
	withCredentials: true,
	headers: { 'Content-Type': 'application/json' },
})

export function getApiData(response) {
	return response.data.data
}

export function getApiError(error) {
	return error.response?.data?.message || error.message || 'The request could not be completed'
}

export default api
