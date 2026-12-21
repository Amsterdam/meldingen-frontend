import translations from 'back-office/translations/nl.json' with { type: 'json' }

import { expect, test } from './fixtures'

for (const navigation of ['edit link', 'browser back'] as const) {
  test(`shows persisted urgency after repeated saves using ${navigation}`, async ({ page }) => {
    await page.goto('melden')

    const createdReport = page.waitForResponse(
      (response) => response.request().method() === 'POST' && new URL(response.url()).pathname === '/melding/',
    )

    await page.getByRole('main').getByRole('textbox').first().fill('BO E2E navigatietest: opgeslagen urgentie.')
    await page.getByRole('main').getByRole('textbox').first().press('Tab')

    const response = await createdReport

    expect(response.ok()).toBe(true)

    const { id }: { id: number } = await response.json()

    expect(Number.isInteger(id)).toBe(true)

    const detailPath = `melding/${id}`
    const editPath = `${detailPath}/wijzig-urgentie`
    const t = translations['change-urgency']
    const verificationPage = await page.context().newPage()

    try {
      await page.goto(editPath)

      const urgencyGroup = page.getByRole('radiogroup', { exact: true, name: t.label })

      for (const urgency of [1, -1, 0] as const) {
        const label = translations.shared.urgency[urgency]

        // The native radio input is visually hidden; select it through its visible label.
        await urgencyGroup.getByText(label, { exact: true }).click()
        await page.getByRole('button', { exact: true, name: t['submit-button'] }).click()
        await expect(page).toHaveURL(new RegExp(`/melding/${id}$`))

        await verificationPage.goto(detailPath)
        await expect(
          verificationPage.getByRole('definition').filter({ hasText: new RegExp(`^${label}$`) }),
        ).toBeVisible()

        if (navigation === 'browser back') {
          await page.goBack()
        } else {
          await page.getByRole('link', { exact: true, name: translations.detail['melding-data'].urgency.link }).click()
        }

        await expect(urgencyGroup.getByRole('radio', { exact: true, name: label })).toBeChecked()
      }
    } finally {
      await verificationPage.close()
    }
  })
}
