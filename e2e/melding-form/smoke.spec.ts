import type { Page } from '@playwright/test'

import { expect, test } from '@playwright/test'
import translations from 'melding-form/translations/nl.json' with { type: 'json' }

const ADDRESS = 'Amstel 1, 1011PN Amsterdam'

const attachment = {
  buffer: Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64',
  ),
  mimeType: 'image/png',
  name: 'e2e-navigatietest.png',
}

const versions = ['eerste', 'tweede', 'derde'] as const

// Every step uses the same labels for its submit button and its link to the previous step.
const submitStep = (page: Page) =>
  page.getByRole('button', { exact: true, name: translations.homepage['submit-button'] }).click()

const getPreviousStepLink = (page: Page) =>
  page.getByRole('link', { exact: true, name: translations.location['back-link'] })

const submitDescription = async (page: Page) => {
  await page.goto('./')
  await page.getByRole('main').getByRole('textbox').fill('E2E navigatietest: afval naast een container.')
  await submitStep(page)
  await expect(page).toHaveURL(/\/(aanvullende-vragen|locatie)/)
}

const goToLocation = async (page: Page) => {
  await submitDescription(page)

  // The number of additional questions depends on the classification of the report in the backend.
  while (page.url().includes('/aanvullende-vragen/')) {
    const { href } = new URL(page.url())

    await submitStep(page)
    await expect(page).not.toHaveURL(href)
  }
}

const selectLocation = async (page: Page) => {
  const t = translations['select-location']

  // Suggest a fixed address, so the test does not depend on the external address service.
  await page.route('https://api.pdok.nl/bzk/locatieserver/**', (route) =>
    route.fulfill({
      headers: { 'access-control-allow-origin': '*' },
      json: {
        response: { docs: [{ centroide_ll: 'POINT(4.9000 52.3676)', id: 'adr-e2e', weergavenaam: ADDRESS }] },
      },
    }),
  )
  await page.getByRole('link', { exact: true, name: translations.location.link['without-location'] }).click()
  await page.getByRole('combobox', { name: t['combo-box'].label }).fill('Amstel 1')
  await page.getByRole('option', { exact: true, name: ADDRESS }).click()
  await page.getByRole('button', { exact: true, name: t['submit-button'].desktop }).click()
  await expect(page.getByText(ADDRESS)).toBeVisible()
}

const goToAttachments = async (page: Page) => {
  await goToLocation(page)
  await selectLocation(page)
  await submitStep(page)
  await expect(page).toHaveURL(/\/bijlage/)
}

test.describe('returning to a step using browser back', () => {
  test('shows the latest submitted contact details', async ({ page }) => {
    await goToAttachments(page)
    await submitStep(page)

    const email = page.getByRole('main').locator('input[type="email"]')

    for (const version of versions) {
      const address = `${version}@example.com`

      await email.fill(address)
      await submitStep(page)
      await expect(page).toHaveURL(/\/samenvatting/)
      await page.goBack()
      await expect(email).toHaveValue(address)
    }
  })

  test('shows and updates the latest answer to an additional question', async ({ page }) => {
    await submitDescription(page)

    const answer = page.getByRole('main').getByRole('textbox')
    const hasTextQuestion = page.url().includes('/aanvullende-vragen/') && (await answer.count()) === 1

    test.skip(!hasTextQuestion, 'The backend has no single text question for the classification of this report.')

    const questionUrl = page.url()

    for (const version of versions) {
      await answer.fill(`E2E ${version} antwoord`)
      await submitStep(page)
      await expect(page).not.toHaveURL(questionUrl)
      await page.goBack()
      await expect(page).toHaveURL(questionUrl)
      await expect(answer).toHaveValue(`E2E ${version} antwoord`)
    }

    // The summary lists every stored answer, so an answer that was created again would show up more than once.
    await page.goto('samenvatting')
    await expect(page.getByRole('definition').filter({ hasText: /^E2E .* antwoord$/ })).toHaveText([
      'E2E derde antwoord',
    ])
  })

  test('shows uploaded and deleted files after leaving without submitting', async ({ page }) => {
    await goToAttachments(page)

    const uploadedFile = page.getByRole('listitem').filter({ hasText: attachment.name })

    await page.locator('input[type="file"]').setInputFiles(attachment)
    await expect(page.getByText(translations.attachments['file-upload']['progress-finished'])).toBeVisible()
    await getPreviousStepLink(page).click()
    await expect(page).toHaveURL(/\/locatie/)
    await page.goBack()
    await expect(uploadedFile).toBeVisible()

    await uploadedFile.getByRole('button').click()
    await expect(uploadedFile).toBeHidden()
    await getPreviousStepLink(page).click()
    await expect(page).toHaveURL(/\/locatie/)
    await page.goBack()
    await expect(page.locator('input[type="file"]')).toBeAttached()
    await expect(page).toHaveURL(/\/bijlage/)
    await expect(uploadedFile).toBeHidden()
  })
})

test('shows the cookie error page with a restart link', async ({ page }) => {
  const t = translations['cookie-storing']
  const response = await page.goto('cookie-storing')
  const main = page.getByRole('main')
  const restartLink = main.getByRole('link', { exact: true, name: t.link })

  expect(response?.status()).toBe(200)
  await expect(page).toHaveTitle(t.metadata.title)
  await expect(main.getByRole('heading', { exact: true, level: 1, name: t.title })).toBeVisible()
  await expect(restartLink).toBeVisible()
  await expect(restartLink).toHaveAttribute('href', /^\/#/)
})

test('shows the Melding Form not-found page for an unknown URL', async ({ page }) => {
  const t = translations['not-found']
  const response = await page.goto('e2e-nonexistent-page')
  const main = page.getByRole('main')
  const reportLink = main.getByRole('link', { exact: true, name: t.link })

  expect(response?.status()).toBe(404)
  await expect(page).toHaveTitle(t.metadata.title)
  await expect(main.getByRole('heading', { exact: true, level: 1, name: t.title })).toBeVisible()
  await expect(reportLink).toBeVisible()
  await expect(reportLink).toHaveAttribute('href', /^\/#/)
})

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  test('renders request-dependent content without streaming scripts', async ({ page }) => {
    const t = translations['cookie-storing']
    const response = await page.goto('cookie-storing')
    const main = page.getByRole('main')

    expect(response?.status()).toBe(200)
    await expect(main.getByRole('heading', { exact: true, level: 1, name: t.title })).toBeVisible()
    await expect(main.getByRole('link', { exact: true, name: t.link })).toBeVisible()
  })
})
