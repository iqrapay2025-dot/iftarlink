export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
    ...init,
  })
  if (!res.ok) {
    let message = `Request failed (${res.status})`
    try {
      const data = await res.json()
      if (data?.error) message = String(data.error)
    } catch {
      // ignore non-json error body
    }
    throw new Error(message)
  }
  return (await res.json()) as T
}

export function syncApi(path: string, method: 'POST' | 'PATCH' | 'DELETE', body?: unknown) {
  return apiFetch(path, {
    method,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  }).catch((err) => {
    // Keep optimistic demo mode functional if API server is not started
    console.warn(`[syncApi ${method} ${path}]`, err?.message || err)
  })
}
