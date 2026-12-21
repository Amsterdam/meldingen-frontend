import { expect, test } from '@playwright/test'
import translations from 'melding-form/translations/nl.json' with { type: 'json' }

for (const navigation of ['previous question', 'browser back', 'without JavaScript'] as const) {
  test.describe(`editing a report using ${navigation}`, () => {
    test.use({ javaScriptEnabled: navigation !== 'without JavaScript' })

    test('shows the latest submitted description when returning to the form', async ({ page }) => {
      await page.goto('./')

      const description = page.getByRole('main').getByRole('textbox')
      const submit = page.getByRole('button', { exact: true, name: translations.homepage['submit-button'] })
      const previousQuestion = page.getByRole('link', { exact: true, name: translations.location['back-link'] })

      for (const version of ['eerste', 'tweede', 'derde']) {
        const text = `E2E navigatietest: ${version} beschrijving van afval naast een container.`

        await description.fill(text)
        await submit.click()
        await expect(previousQuestion).toBeVisible()

        if (navigation === 'browser back') {
          await page.goBack()
        } else {
          await previousQuestion.click()
        }

        await expect(description).toBeVisible()
        await expect(description).toHaveValue(text)
      }

      if (navigation !== 'without JavaScript') {
        const draft = 'E2E navigatietest: niet opgeslagen concept.'

        await description.fill(draft)

        if (navigation === 'browser back') {
          await page.goForward()
        } else {
          await page.goBack()
        }

        await expect(previousQuestion).toBeVisible()

        if (navigation === 'browser back') {
          await page.goBack()
        } else {
          await page.goForward()
        }

        await expect(description).toBeVisible()
        await expect(description).toHaveValue(draft)
      }
    })
  })
}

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
