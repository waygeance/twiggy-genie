import { env } from '@/env'

const TOKEN_KEY = 'twiggy_token'
export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const setToken = (t: string | null) =>
  t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY)

export class ApiError extends Error {
  status: number
  code?: string
  constructor(message: string, status: number, code?: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

function authHeaders(): Record<string, string> {
  const t = getToken()
  return t ? { Authorization: `Bearer ${t}` } : {}
}

async function request<T>(base: string, path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...authHeaders(), ...(init.headers ?? {}) },
  })
  const text = await res.text()
  const data = text ? JSON.parse(text) : null
  if (!res.ok) {
    const err = data?.error ?? data
    throw new ApiError(err?.message ?? data?.message ?? `Request failed (${res.status})`, res.status, err?.code ?? data?.code)
  }
  return data as T
}

export const commerce = <T>(path: string, init?: RequestInit) => request<T>(env.commerceUrl, path, init)
export const perceptron = <T>(path: string, init?: RequestInit) => request<T>(env.apiUrl, path, init)

/** POST that streams Server-Sent Events back; calls onEvent for each event. */
export async function postSSE(
  url: string,
  body: unknown,
  onEvent: (event: string, data: unknown) => void,
  signal?: AbortSignal,
) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream', ...authHeaders() },
    body: JSON.stringify(body),
    signal,
  })
  if (!res.ok || !res.body) throw new ApiError(`Genie is unavailable (${res.status})`, res.status)
  await readSSE(res.body, onEvent)
}

/** GET SSE via fetch so we can send the Bearer header (EventSource cannot). */
export async function getSSE(url: string, onEvent: (event: string, data: unknown) => void, signal?: AbortSignal) {
  const res = await fetch(url, { headers: { Accept: 'text/event-stream', ...authHeaders() }, signal })
  if (!res.ok || !res.body) throw new ApiError(`Stream unavailable (${res.status})`, res.status)
  await readSSE(res.body, onEvent)
}

async function readSSE(body: ReadableStream<Uint8Array>, onEvent: (event: string, data: unknown) => void) {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buf = ''
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    buf += decoder.decode(value, { stream: true })
    let idx: number
    while ((idx = buf.search(/\r?\n\r?\n/)) >= 0) {
      const raw = buf.slice(0, idx)
      buf = buf.slice(idx).replace(/^\r?\n\r?\n/, '')
      let event = 'message'
      const dataLines: string[] = []
      for (const line of raw.split(/\r?\n/)) {
        if (line.startsWith('event:')) event = line.slice(6).trim()
        else if (line.startsWith('data:')) dataLines.push(line.slice(5).replace(/^ /, ''))
      }
      if (!dataLines.length) continue
      const str = dataLines.join('\n')
      let data: unknown = str
      try { data = JSON.parse(str) } catch { /* plain text */ }
      onEvent(event, data)
    }
  }
}
