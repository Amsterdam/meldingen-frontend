import type { ClassificationOutputPublic, DaysType } from '@meldingen/api-client'

const objectiveDayTypeLabels: Record<DaysType, string> = {
  calendar_days: 'dagen',
  working_days: 'werkdagen',
}

export const formatServiceLevelObjectiveText = (
  classification:
    | Pick<
        ClassificationOutputPublic,
        'service_level_objective_text' | 'service_level_objective_days' | 'service_level_objective_day_type'
      >
    | undefined,
): string | undefined => {
  if (!classification?.service_level_objective_text) return undefined

  return classification.service_level_objective_text
    .replaceAll('{melding_categorie_service_belofte_dagen}', String(classification.service_level_objective_days))
    .replaceAll(
      '{melding_categorie_service_belofte_dag_type}',
      objectiveDayTypeLabels[classification.service_level_objective_day_type],
    )
}
