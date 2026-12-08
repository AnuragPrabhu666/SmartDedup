const API_URL = import.meta.env.VITE_API_URL || '/api'

export function saveTokens(access, refresh) {
  localStorage.setItem('access', access)
  localStorage.setItem('refresh', refresh)
}

export function getAccessToken() {
  return localStorage.getItem('access')
}

export function logout() {
  localStorage.removeItem('access')
  localStorage.removeItem('refresh')
}

// If several requests fail at once, they all wait for one shared refresh
let refreshing = null

async function refreshAccessToken() {
  if (refreshing) return refreshing

  refreshing = (async () => {
    const refresh = localStorage.getItem('refresh')
    if (!refresh) return false
    try {
      const response = await fetch(`${API_URL}/auth/token/refresh/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh }),
      })
      if (!response.ok) return false
      const data = await response.json()
      localStorage.setItem('access', data.access)
      if (data.refresh) localStorage.setItem('refresh', data.refresh)
      return true
    } catch {
      return false
    } finally {
      refreshing = null
    }
  })()

  return refreshing
}

export async function apiFetch(path, options = {}) {
  const useAuth = options.auth !== false

  // Plain objects are sent as JSON. File uploads (FormData) are sent as they are.
  let body = options.body
  const baseHeaders = { ...options.headers }
  if (body && !(body instanceof FormData)) {
    baseHeaders['Content-Type'] = 'application/json'
    body = JSON.stringify(body)
  }

  async function send() {
    const headers = { ...baseHeaders }
    const token = getAccessToken()
    if (token && useAuth) {
      headers.Authorization = `Bearer ${token}`
    }
    return fetch(`${API_URL}${path}`, { ...options, headers, body })
  }

  try {
    let response = await send()

    // Access token expired? Get a new one and try once more.
    if (response.status === 401 && useAuth && getAccessToken()) {
      const refreshed = await refreshAccessToken()
      if (refreshed) {
        response = await send()
      } else {
        logout()
        window.location.assign('/login')
      }
    }

    let data = null
    try {
      data = await response.json()
    } catch {
      data = null // some responses (like DELETE) have no body
    }
    return { ok: response.ok, status: response.status, data }
  } catch {
    return {
      ok: false,
      status: 0,
      data: { detail: 'Cannot reach the server. Is Django running?' },
    }
  }
}

export async function apiDownload(path, filename) {
  const send = () => {
    const token = getAccessToken()
    return fetch(`${API_URL}${path}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
  }

  try {
    let response = await send()
    if (response.status === 401 && getAccessToken()) {
      if (!(await refreshAccessToken())) {
        logout()
        window.location.assign('/login')
        return { ok: false, detail: 'Your session has expired.' }
      }
      response = await send()
    }

    if (!response.ok) {
      const data = await response.json().catch(() => null)
      return { ok: false, detail: data?.detail || 'Could not download the file.' }
    }

    const url = URL.createObjectURL(await response.blob())
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    return { ok: true }
  } catch {
    return { ok: false, detail: 'Could not reach the server to download the file.' }
  }
}
