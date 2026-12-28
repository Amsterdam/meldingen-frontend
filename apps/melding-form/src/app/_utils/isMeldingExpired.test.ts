import { isMeldingExpired } from './isMeldingExpired'

describe('isMeldingExpired', () => {
  it('returns true for a 401', () => {
    expect(isMeldingExpired(401, { detail: 'Unauthorized' })).toBe(true)
  })

  it('returns true for a 404 when the melding is not found', () => {
    expect(isMeldingExpired(404, { detail: 'Melding not found' })).toBe(true)
  })

  it.each([
    [404, { detail: 'Not Found' }],
    [404, 'Error message'],
    [404, null],
    [409, { detail: 'Conflict' }],
    [500, undefined],
    [undefined, undefined],
  ])('returns false for status %s with error %o', (status, error) => {
    expect(isMeldingExpired(status, error)).toBe(false)
  })
})
