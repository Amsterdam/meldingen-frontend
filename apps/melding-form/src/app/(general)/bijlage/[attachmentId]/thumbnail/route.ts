import type { NextRequest } from 'next/server'

import { getMeldingByMeldingIdAttachmentByAttachmentIdDownload } from '@meldingen/api-client'

import { COOKIES } from '~/constants'
import { serverEnv } from '~/env/server'

type Context = {
  params: Promise<{ attachmentId: string }>
}

const privateHeaders = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
}

export const GET = async (request: NextRequest, { params }: Context) => {
  const meldingId = request.cookies.get(COOKIES.ID)?.value
  const token = request.cookies.get(COOKIES.TOKEN)?.value

  if (!meldingId || !token) {
    return new Response(null, { headers: privateHeaders, status: 401 })
  }

  const { attachmentId } = await params
  const meldingIdNumber = Number(meldingId)
  const attachmentIdNumber = Number(attachmentId)

  if (
    !Number.isSafeInteger(meldingIdNumber) ||
    meldingIdNumber <= 0 ||
    !Number.isSafeInteger(attachmentIdNumber) ||
    attachmentIdNumber <= 0
  ) {
    return new Response(null, { headers: privateHeaders, status: 400 })
  }

  const { error, response } = await getMeldingByMeldingIdAttachmentByAttachmentIdDownload({
    baseUrl: serverEnv.NEXT_INTERNAL_BACKEND_BASE_URL,
    cache: 'no-store',
    parseAs: 'stream',
    path: { attachment_id: attachmentIdNumber, melding_id: meldingIdNumber },
    query: { token, type: 'thumbnail' },
    signal: request.signal,
  })

  if (error || !response?.ok) {
    // eslint-disable-next-line no-console
    console.error('Failed to fetch attachment thumbnail.', error)

    return new Response(null, { headers: privateHeaders, status: response?.status ?? 502 })
  }

  const contentType = response.headers.get('Content-Type')?.split(';')[0]

  if (!response.body || !contentType || !['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(contentType)) {
    // eslint-disable-next-line no-console
    console.error('Attachment thumbnail response does not contain a supported image.')

    void response.body?.cancel().catch((cause: unknown) => {
      // eslint-disable-next-line no-console
      console.error('Failed to cancel attachment thumbnail response.', cause)
    })

    return new Response(null, { headers: privateHeaders, status: 502 })
  }

  return new Response(response.body, {
    headers: { ...privateHeaders, 'Content-Type': contentType },
  })
}
