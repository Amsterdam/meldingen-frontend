import { getTranslations } from 'next-intl/server'
import { cookies } from 'next/headers'

import { getMeldingByMeldingIdMelder } from '@meldingen/api-client'

import { getStaticFormByType } from './_utils/getStaticFormByType'
import { postPrimaryForm } from './actions'
import { Home } from './Home'
import { isMeldingExpired } from '~/app/_utils/isMeldingExpired'
import { isTypeTextAreaComponent } from '~/app/_utils/isTypeTextAreaComponent'
import { COOKIES } from '~/constants'

export default async () => {
  const cookieStore = await cookies()
  const meldingId = cookieStore.get(COOKIES.ID)?.value
  const token = cookieStore.get(COOKIES.TOKEN)?.value
  const isExistingMelding = meldingId && token

  const [t, primaryForm, existingMelding] = await Promise.all([
    getTranslations('homepage.errors'),
    getStaticFormByType('primary'),
    isExistingMelding
      ? getMeldingByMeldingIdMelder({
          // Don't redirect to /cookie-storing, because that page links back to this one
          meta: { allowExpiredMelding: true },
          path: { melding_id: parseInt(meldingId, 10) },
          query: { token },
        })
      : undefined,
  ])

  if (existingMelding?.error) {
    // TODO: Log the error to an error reporting service
    // eslint-disable-next-line no-console
    console.error(existingMelding.error)
  }

  const primaryFormComponents = primaryForm.components.filter(isTypeTextAreaComponent)

  const requiredErrorMessage =
    primaryFormComponents.find((component) => component.key === 'primary')?.validate?.required_error_message ||
    t('required-error-message-fallback')

  const formComponents = isExistingMelding
    ? primaryFormComponents.map((component) => ({
        ...component,
        defaultValue: existingMelding?.data?.text,
      }))
    : primaryFormComponents

  // Start a new melding if the existing one has expired
  const existingMeldingArgs = isMeldingExpired(existingMelding?.response?.status, existingMelding?.error)
    ? {}
    : { existingId: meldingId, existingToken: token }

  const action = postPrimaryForm.bind(null, { ...existingMeldingArgs, requiredErrorMessage })

  return <Home action={action} formComponents={formComponents} />
}
