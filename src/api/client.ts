import type {
  ExplanationResponse,
  FeedSubmissionResponse,
} from './types'

const apiBase = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '')

async function send(path: string, init?: RequestInit): Promise<Response> {
  let response: Response
  try {
    response = await fetch(`${apiBase}${path}`, {
      ...init,
      headers: {
        Accept: 'application/json',
        ...init?.headers,
      },
    })
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error('Could not reach the research API. Check that the backend is running.')
    }
    throw error
  }
  if (!response.ok) {
    const body = await response.text()
    let message = body
    try {
      const parsed = JSON.parse(body) as { detail?: string; error?: string }
      message = parsed.detail ?? parsed.error ?? body
    } catch {
      message = body || response.statusText
    }
    throw new Error(`Research API (${response.status}): ${message}`)
  }
  return response
}

export async function apiGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await send(path, { signal })
  return response.json() as Promise<T>
}

export async function apiPost<T>(path: string, payload: unknown): Promise<T> {
  const response = await send(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  return response.json() as Promise<T>
}

export async function submitFeed(code: string, text: string) {
  return apiPost<FeedSubmissionResponse>('/api/feed', { code, text })
}

export async function explainCompany(code: string, lang: 'en' | 'hi') {
  return apiPost<ExplanationResponse>('/api/explain', { code, lang })
}

export async function requestVoice(code: string, lang: 'en' | 'hi') {
  const response = await send('/api/voice', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, lang }),
  })
  return response.blob()
}
