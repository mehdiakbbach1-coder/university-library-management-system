const API_BASE = '/api'

export async function apiRequest(path, options = {}) {
  const token = sessionStorage.getItem('libraryAccessToken')
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  })

  let payload
  try {
    payload = await response.json()
  } catch {
    payload = null
  }

  if (!response.ok) {
    const message = payload?.error?.message || `The request failed with status ${response.status}.`
    throw new Error(message)
  }

  if (path === '/health') return payload
  return payload?.data
}

export function jsonOptions(method, body) {
  return { method, body: JSON.stringify(body) }
}

export function clearAuthToken() {
  sessionStorage.removeItem('libraryAccessToken')
}
