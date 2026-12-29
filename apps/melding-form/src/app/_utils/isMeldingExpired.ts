// The back end returns a 401 when the token has expired,
// and a 404 with this detail once the expired melding has been cleaned up.
// Other 404s, such as a missing attachment, do not mean that the melding has expired.
const MELDING_NOT_FOUND_DETAIL = 'Melding not found'

export const isMeldingExpired = (status?: number, error?: unknown) =>
  status === 401 ||
  (status === 404 && (error as { detail?: unknown } | null | undefined)?.detail === MELDING_NOT_FOUND_DETAIL)
