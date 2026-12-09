import { formatServiceLevelObjectiveText } from './formatServiceLevelObjectiveText'

vi.mock('next-intl/server', async () => {
  const { createTranslator } = await vi.importActual<typeof import('next-intl')>('next-intl')
  const { default: messages } = await import('../../../translations/nl.json')

  return {
    getTranslations: () => createTranslator({ locale: 'nl', messages, namespace: 'thanks.classification' }),
  }
})

describe('formatServiceLevelObjectiveText', () => {
  it.each([
    { dayType: 'calendar_days', label: 'dagen' },
    { dayType: 'working_days', label: 'werkdagen' },
  ] as const)('replaces all placeholders for $dayType', ({ dayType, label }) => {
    const result = formatServiceLevelObjectiveText({
      service_level_objective_day_type: dayType,
      service_level_objective_days: 5,
      service_level_objective_text:
        '{melding_categorie_service_belofte_dagen} {melding_categorie_service_belofte_dag_type}, opnieuw {melding_categorie_service_belofte_dagen} {melding_categorie_service_belofte_dag_type}.',
    })

    expect(result).toBe(`5 ${label}, opnieuw 5 ${label}.`)
  })

  it('preserves text without placeholders', () => {
    expect(
      formatServiceLevelObjectiveText({
        service_level_objective_day_type: 'working_days',
        service_level_objective_days: 5,
        service_level_objective_text: 'Wij pakken uw melding op.',
      }),
    ).toBe('Wij pakken uw melding op.')
  })

  it('returns undefined when no classification is provided', () => {
    expect(formatServiceLevelObjectiveText(undefined)).toBeUndefined()
  })

  it('returns undefined when the objective text is empty', () => {
    expect(
      formatServiceLevelObjectiveText({
        service_level_objective_day_type: 'working_days',
        service_level_objective_days: 5,
        service_level_objective_text: '',
      }),
    ).toBeUndefined()
  })
})
