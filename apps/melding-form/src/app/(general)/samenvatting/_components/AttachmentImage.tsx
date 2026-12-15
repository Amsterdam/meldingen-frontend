import { Image, Paragraph } from '@amsterdam/design-system-react'
import { useState } from 'react'

import styles from './AttachmentImage.module.css'

type Props = {
  fileName: string
  previewUrl: string
}

export const AttachmentImage = ({ fileName, previewUrl }: Props) => {
  const [failedUrl, setFailedUrl] = useState<string>()

  return (
    <>
      {failedUrl === previewUrl ? (
        <div className={styles.placeholder} />
      ) : (
        <Image
          alt=""
          className={styles.image}
          onError={() => {
            // eslint-disable-next-line no-console
            console.error('Failed to load attachment preview.')
            setFailedUrl(previewUrl)
          }}
          src={previewUrl}
        />
      )}
      <Paragraph>{fileName}</Paragraph>
    </>
  )
}
