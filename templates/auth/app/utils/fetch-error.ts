/**
 * Extracts a human-readable message from a typical $fetch / ofetch error
 * (Nitro `createError` bodies expose `message` on `data`).
 */
export function getFetchErrorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === 'object' && 'data' in error) {
    const data = (error as { data?: unknown }).data
    if (data && typeof data === 'object' && 'message' in data) {
      const msg = (data as { message?: unknown }).message
      if (typeof msg === 'string' && msg.length > 0) return msg
    }
  }
  return fallback
}
