import { getTranslations } from 'next-intl/server'
import { cookies } from 'next/headers'

import {
  getMeldingByMeldingIdMelder,
  getStaticForm,
  getStaticFormByStaticFormId,
  getStaticFormTextAreaComponents,
} from '@meldingen/api-client'

import { postPrimaryForm } from './actions'
import { Home } from './Home'
import { COOKIES } from '~/constants'

// TODO: Force dynamic rendering for now, because the api isn't accessible in the pipeline yet.
// We can remove this when the api is deployed.
export const dynamic = 'force-dynamic'

export default async () => {
  const [t, { data: staticFormsData, error: staticFormsError }, cookieStore] = await Promise.all([
    getTranslations('homepage.errors'),
    getStaticForm(),
    cookies(),
  ])

  if (staticFormsError) throw new Error('Failed to fetch static forms.')

  const primaryFormId = staticFormsData.find((form) => form.type === 'primary')?.id

  if (!primaryFormId) throw new Error('Primary form id not found.')

  const meldingId = cookieStore.get(COOKIES.ID)?.value
  const token = cookieStore.get(COOKIES.TOKEN)?.value
  const isExistingMelding = meldingId && token

  const [{ data: primaryForm, error }, existingMelding] = await Promise.all([
    getStaticFormByStaticFormId({
      path: { static_form_id: primaryFormId },
    }),
    isExistingMelding
      ? getMeldingByMeldingIdMelder({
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

  if (error) throw new Error('Failed to fetch primary form data.')

  const primaryFormComponents = getStaticFormTextAreaComponents(primaryForm.components, 'primary')
  const [primaryComponent] = primaryFormComponents

  const requiredErrorMessage = primaryComponent.validate?.required_error_message || t('required-error-message-fallback')

  const formComponents = isExistingMelding
    ? primaryFormComponents.map((component) => ({
        ...component,
        defaultValue: existingMelding?.data?.text,
      }))
    : primaryFormComponents

  const action = postPrimaryForm.bind(null, { existingId: meldingId, existingToken: token, requiredErrorMessage })

  return <Home action={action} formComponents={formComponents} />
}
