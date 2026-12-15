import { useTranslations } from 'next-intl'

import { Paragraph } from '@meldingen/ui'
import { formatDateString } from '@meldingen/utils'

import type { ParentNote as ParentNoteType } from '../../_utils/addParentNotes'

import styles from './ParentNote.module.css'

type Props = {
  parentNote: ParentNoteType
}

export const ParentNote = ({ parentNote }: Props) => {
  const t = useTranslations('notes-overview.parent-note')
  const tNotes = useTranslations('notes-overview')
  const { createdAt, email, text, updatedAt } = parentNote

  const formattedDate = createdAt && formatDateString(createdAt)
  const hasAuthor = email && formattedDate
  const wasEdited = createdAt && updatedAt && new Date(updatedAt) > new Date(createdAt)

  return (
    <div className={styles.container}>
      <figure className={styles.figure}>
        <figcaption>
          <Paragraph className={styles.metadata}>
            <span className="ams-visually-hidden">
              {hasAuthor
                ? t('intro', { date: `${formattedDate.date} ${formattedDate.time}`, email })
                : t('intro-without-author')}
              {wasEdited && tNotes('visually-hidden-texts.edited')}
            </span>

            {hasAuthor && (
              <>
                <span aria-hidden="true">{email}</span>
                <span aria-hidden="true">
                  <time dateTime={createdAt}>{`${formattedDate.date} ${formattedDate.time}`}</time>
                  {wasEdited && (
                    <>
                      {' '}
                      <span className={styles.editedVisualText}>{tNotes('edited')}</span>
                    </>
                  )}
                </span>
              </>
            )}
          </Paragraph>
        </figcaption>

        <blockquote className={styles.quote}>
          <Paragraph className={styles.paragraph}>{text}</Paragraph>
        </blockquote>
      </figure>
    </div>
  )
}
