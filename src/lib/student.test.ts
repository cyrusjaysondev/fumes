import { describe, expect, it } from 'vitest'
import { buildQrPayload, fullName, parseQrPayload } from './student'

describe('buildQrPayload / parseQrPayload', () => {
  it('round-trips lrn + sid through JSON', () => {
    const payload = buildQrPayload('123412341234', 'aaaa-bbbb')
    expect(JSON.parse(payload)).toEqual({
      lrn: '123412341234',
      sid: 'aaaa-bbbb',
    })
  })

  it('parses raw JSON payload', () => {
    expect(parseQrPayload('{"lrn":"111122223333","sid":"x"}')).toEqual({
      lrn: '111122223333',
      sid: 'x',
    })
  })

  it('parses base64-wrapped payload (DB form)', () => {
    const json = '{"lrn":"111122223333","sid":"x"}'
    const b64 = btoa(json)
    expect(parseQrPayload(b64)).toEqual({ lrn: '111122223333', sid: 'x' })
  })

  it('returns null for malformed input', () => {
    expect(parseQrPayload('not json')).toBeNull()
    expect(parseQrPayload('{"lrn":"only-lrn"}')).toBeNull()
  })
})

describe('fullName', () => {
  it('joins parts present and skips blanks', () => {
    expect(
      fullName({
        first_name: 'Maya',
        middle_name: 'Cruz',
        last_name: 'Robles',
        suffix: null,
      }),
    ).toBe('Maya Cruz Robles')

    expect(
      fullName({
        first_name: 'Juan',
        last_name: 'Dela Cruz',
        suffix: 'Jr.',
      }),
    ).toBe('Juan Dela Cruz Jr.')
  })
})
