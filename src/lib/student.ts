/**
 * QR payload shape: { lrn, sid }
 * Encoded as JSON string when rendered into a QR image.
 */
export interface StudentQrPayload {
  lrn: string
  sid: string
}

export function buildQrPayload(lrn: string, sid: string): string {
  return JSON.stringify({ lrn, sid })
}

export function parseQrPayload(text: string): StudentQrPayload | null {
  try {
    // Accept either raw JSON or base64-encoded JSON.
    let s = text.trim()
    if (!s.startsWith('{')) {
      s = atob(s)
    }
    const obj = JSON.parse(s)
    if (typeof obj?.lrn === 'string' && typeof obj?.sid === 'string') {
      return obj as StudentQrPayload
    }
    return null
  } catch {
    return null
  }
}

export function fullName(s: {
  first_name: string
  middle_name?: string | null
  last_name: string
  suffix?: string | null
}): string {
  return [s.first_name, s.middle_name, s.last_name, s.suffix]
    .filter(Boolean)
    .join(' ')
}
