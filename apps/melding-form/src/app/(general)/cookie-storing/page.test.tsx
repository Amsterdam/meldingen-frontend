import { render, screen } from '@testing-library/react'

import Page, { generateMetadata } from './page'
import { COOKIES, TOP_ANCHOR_ID } from '~/constants'
import { getClientEnv } from '~/env/client'
import { mockCookies } from '~/mocks/utils'

vi.mock('next/headers', () => ({ cookies: vi.fn() }))

describe('generateMetadata', () => {
  it('returns the correct metadata title', async () => {
    const metadata = await generateMetadata()

    expect(metadata).toEqual({ title: 'metadata.title' })
  })
})

describe('Page', () => {
  beforeEach(() => {
    mockCookies({})
  })

  it('renders page', async () => {
    const PageComponent = await Page()

    render(PageComponent)

    const heading = screen.getByRole('heading', { name: 'title' })
    const paragraph = screen.getByText('description')
    const link = screen.getByRole('link', { name: 'link' })

    expect(heading).toBeInTheDocument()
    expect(paragraph).toBeInTheDocument()
    expect(link).toHaveAttribute('href', `/#${TOP_ANCHOR_ID}`)
  })

  it('links to the Back Office when the source is back-office', async () => {
    mockCookies({ [COOKIES.SOURCE]: 'back-office' })

    render(await Page())

    expect(screen.getByRole('link', { name: 'link' })).toHaveAttribute(
      'href',
      `${getClientEnv().NEXT_PUBLIC_BACK_OFFICE_BASE_URL}/melden`,
    )
  })
})
