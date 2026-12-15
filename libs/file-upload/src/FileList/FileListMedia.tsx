'use client'

import { Image } from '@amsterdam/design-system-react'
import { DocumentsIcon } from '@amsterdam/design-system-react-icons'
import { Icon } from '@amsterdam/design-system-react/dist/Icon'
import { useState } from 'react'

import { useObjectUrl } from './useObjectUrl'

import styles from './FileListMedia.module.css'

type Props = {
  file: File | { name: string }
  previewUrl?: string
}

const Placeholder = () => <div className={styles.placeholder} />

export const FileListMedia = ({ file, previewUrl }: Props) => {
  const blob = file instanceof File ? file : null
  const objectUrl = useObjectUrl(blob)
  const url = objectUrl ?? previewUrl
  const [failedUrl, setFailedUrl] = useState<string>()

  if (!url || url === failedUrl) return <Placeholder />

  const isPDF = file.name.toLowerCase().endsWith('.pdf')

  if (isPDF) {
    return (
      <div className={styles.pdf}>
        <Icon size="heading-1" svg={DocumentsIcon} />
      </div>
    )
  }

  return (
    <Image
      alt=""
      className={objectUrl ? styles.image : styles.remoteImage}
      onError={() => {
        // eslint-disable-next-line no-console
        console.error('Failed to load attachment preview.')
        setFailedUrl(url)
      }}
      ref={(image) => {
        if (image?.complete && image.naturalWidth === 0) {
          // eslint-disable-next-line no-console
          console.error('Failed to load attachment preview.')
          setFailedUrl(url)
        }
      }}
      src={url}
      width={256} // Fixed width for when CSS does not load. Gets overridden by CSS.
    />
  )
}
