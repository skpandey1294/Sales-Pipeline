import { ApiError, isAbortError } from './apiClient'

interface RetryOptions {
  readonly attempts?: number
  readonly baseDelayMs?: number
  readonly signal?: AbortSignal
}

function isRetryable(error: unknown): boolean {
  if (isAbortError(error)) return false
  // 4xx are caller errors – retrying cannot help. 5xx/network errors can.
  if (error instanceof ApiError) return error.status >= 500
  return error instanceof TypeError // fetch network failure
}

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('The operation was aborted.', 'AbortError'))
      return
    }
    const timer = setTimeout(resolve, ms)
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer)
        reject(new DOMException('The operation was aborted.', 'AbortError'))
      },
      { once: true },
    )
  })
}

/** Exponential backoff with jitter. */
export async function withRetry<T>(
  task: () => Promise<T>,
  { attempts = 3, baseDelayMs = 300, signal }: RetryOptions = {},
): Promise<T> {
  let lastError: unknown
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      return await task()
    } catch (error) {
      lastError = error
      if (!isRetryable(error) || attempt === attempts - 1) break
      await wait(baseDelayMs * 2 ** attempt * (0.75 + Math.random() * 0.5), signal)
    }
  }
  throw lastError
}
