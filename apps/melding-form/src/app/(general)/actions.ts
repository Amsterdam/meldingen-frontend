'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

import {
  getApiErrorMessage,
  hasValidationErrors,
  patchMeldingByMeldingIdMelder,
  postMelding,
} from '@meldingen/api-client'

import { resolveClassificationRedirect } from '../_utils/resolveClassificationRedirect'
import { COOKIES, SESSION_COOKIE_OPTIONS } from '~/constants'

export type ArgsType = {
  existingId?: string
  existingToken?: string
  requiredErrorMessage: string
}

export const postPrimaryForm = async (
  { existingId, existingToken, requiredErrorMessage }: ArgsType,
  _: unknown,
  formData: FormData,
) => {
  const formDataObj = Object.fromEntries(formData)

  // Return validation error if primary question is not answered
  if (!formDataObj.primary) {
    return {
      formData,
      validationErrors: [
        {
          key: 'primary',
          message: requiredErrorMessage,
        },
      ],
    }
  }

  const isExistingMelding = existingId && existingToken

  const { data, error, response } = isExistingMelding
    ? await patchMeldingByMeldingIdMelder({
        body: { text: formDataObj.primary.toString() },
        path: { melding_id: parseInt(existingId, 10) },
        query: { token: existingToken },
      })
    : await postMelding({ body: { text: formDataObj.primary.toString() } })

  // Return other validation errors if there are any
  if (hasValidationErrors(response, error)) {
    return {
      formData,
      validationErrors: [{ key: 'primary', message: getApiErrorMessage(error) }],
    }
  }

  if (error) return { apiError: error, formData }

  const { classification, id, token } = data

  // Set session variables in cookies
  const cookieStore = await cookies()

  cookieStore.set(COOKIES.ID, id.toString(), SESSION_COOKIE_OPTIONS)
  cookieStore.set(COOKIES.TOKEN, token, SESSION_COOKIE_OPTIONS)

  // The LAST_PANEL_PATH cookie might be populated by earlier additional questions.
  // Delete it here in case a reclassification occurs.
  cookieStore.delete(COOKIES.LAST_PANEL_PATH)

  // A new melding should not inherit the address or source of an earlier, expired melding.
  if (!isExistingMelding) {
    cookieStore.delete(COOKIES.ADDRESS)
    cookieStore.delete(COOKIES.SOURCE)
  }

  const result = await resolveClassificationRedirect(id, token, classification?.id)

  if (result.type === 'error') return { apiError: result.error, formData }

  return redirect(result.url)
}
