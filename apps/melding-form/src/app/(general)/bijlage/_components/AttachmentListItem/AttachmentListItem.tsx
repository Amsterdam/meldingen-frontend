import type { ComponentProps } from 'react'

import { useEffect, useState } from 'react'

import { getMeldingByMeldingIdAttachmentByAttachmentIdDownload } from '@meldingen/api-client'
import { FileList } from '@meldingen/file-upload'

type Props = ComponentProps<typeof FileList.Item> & {
  meldingId: number
  serverId?: number
  token: string
}

/**
 * Renders a file straight away, and fetches its thumbnail if the file itself is not available in the browser.
 * This is the case for files that were uploaded during an earlier visit to the page.
 */
export const AttachmentListItem = ({ file, meldingId, serverId, token, ...restProps }: Props) => {
  const [thumbnail, setThumbnail] = useState<File>()

  const fileName = file.name
  const needsThumbnail = !(file instanceof File)

  useEffect(() => {
    if (!needsThumbnail || !serverId) return

    const abortController = new AbortController()

    const fetchThumbnail = async () => {
      const { data, error } = await getMeldingByMeldingIdAttachmentByAttachmentIdDownload({
        path: { attachment_id: serverId, melding_id: meldingId },
        query: { token, type: 'thumbnail' },
        signal: abortController.signal,
      })

      // Aborting also returns an error, which we don't want to log
      if (abortController.signal.aborted) return

      if (error) {
        // TODO: Log the error to an error reporting service
        // eslint-disable-next-line no-console
        console.error(error)

        return
      }

      setThumbnail(new File([data as Blob], fileName))
    }

    fetchThumbnail()

    return () => abortController.abort()
  }, [fileName, meldingId, needsThumbnail, serverId, token])

  return <FileList.Item {...restProps} file={thumbnail ?? file} />
}
