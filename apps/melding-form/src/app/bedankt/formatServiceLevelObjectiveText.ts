import { getTranslations } from 'next-intl/server'

import type { ClassificationOutputPublic } from '@meldingen/api-client'

export const formatServiceLevelObjectiveText = async (
  classification:
    | Pick<
        ClassificationOutputPublic,
        'service_level_objective_text' | 'service_level_objective_days' | 'service_level_objective_day_type'
      >
    | undefined,
) => {
  if (!classification?.service_level_objective_text) return undefined
  const t = await getTranslations('thanks.classification')

  return classification.service_level_objective_text
    .replaceAll('{melding_categorie_service_belofte_dagen}', String(classification.service_level_objective_days))
    .replaceAll('{melding_categorie_service_belofte_dag_type}', t(classification.service_level_objective_day_type))
}
