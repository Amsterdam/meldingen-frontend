import { cookies } from 'next/headers'

import {
  getMeldingByMeldingIdMelder,
  getStaticForm,
  getStaticFormByStaticFormId,
  getStaticFormTextAreaComponents,
} from '@meldingen/api-client'

import { Contact } from './Contact'
import { COOKIES } from '~/constants'

// TODO: Force dynamic rendering for now, because the api isn't accessible in the pipeline yet.
// We can remove this when the api is deployed.
export const dynamic = 'force-dynamic'

export default async () => {
  const [{ data: staticFormsData, error: staticFormsError }, cookieStore] = await Promise.all([
    getStaticForm(),
    cookies(),
  ])

  if (staticFormsError) throw new Error('Failed to fetch static forms.')

  const contactFormId = staticFormsData.find((form) => form.type === 'contact')?.id

  if (!contactFormId) throw new Error('Contact form id not found.')

  // We check for the existence of these cookies in our proxy, so non-null assertion is safe here.
  const meldingId = cookieStore.get(COOKIES.ID)!.value
  const token = cookieStore.get(COOKIES.TOKEN)!.value

  const [{ data: contactForm, error }, { data, error: meldingError }] = await Promise.all([
    getStaticFormByStaticFormId({ path: { static_form_id: contactFormId } }),
    getMeldingByMeldingIdMelder({
      path: { melding_id: parseInt(meldingId, 10) },
      query: { token },
    }),
  ])

  if (error) throw new Error('Failed to fetch contact form data.')

  const contactFormComponents = getStaticFormTextAreaComponents(contactForm.components, 'contact')

  if (!contactFormComponents[0].label || !contactFormComponents[1].label)
    throw new Error('Contact form labels not found.')

  if (meldingError) {
    // TODO: Log the error to an error reporting service
    // eslint-disable-next-line no-console
    console.error(meldingError)
  }

  const { email, phone } = data || {}

  const formComponents = contactFormComponents.map((component) => {
    if (component.key === 'tel-input' && phone) {
      return { ...component, defaultValue: phone }
    }

    if (component.key === 'email-input' && email) {
      return { ...component, defaultValue: email }
    }

    return component
  })

  return <Contact formComponents={formComponents} />
}
