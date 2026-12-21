import { cookies } from 'next/headers'

import { getMeldingByMeldingIdMelder } from '@meldingen/api-client'

import { getStaticFormByType } from '../_utils/getStaticFormByType'
import { Contact } from './Contact'
import { isTypeTextAreaComponent } from '~/app/_utils/isTypeTextAreaComponent'
import { COOKIES } from '~/constants'

export default async () => {
  const cookieStore = await cookies()

  // We check for the existence of these cookies in our proxy, so non-null assertion is safe here.
  const meldingId = cookieStore.get(COOKIES.ID)!.value
  const token = cookieStore.get(COOKIES.TOKEN)!.value

  const [contactForm, { data, error: meldingError }] = await Promise.all([
    getStaticFormByType('contact'),
    getMeldingByMeldingIdMelder({
      path: { melding_id: parseInt(meldingId, 10) },
      query: { token },
    }),
  ])

  // A contact form is always an array of two text area components, but TypeScript doesn't know that
  // We use a type guard here to make sure we're always working with the right type
  const contactFormComponents = contactForm.components.filter(isTypeTextAreaComponent)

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

  return <Contact formComponents={formComponents} key={JSON.stringify([meldingId, email, phone])} />
}
