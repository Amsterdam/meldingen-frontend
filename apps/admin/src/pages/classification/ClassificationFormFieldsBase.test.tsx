import { render, screen } from '@testing-library/react'
import { AdminContext, ResourceContextProvider, SimpleForm, testDataProvider } from 'react-admin'

import { ClassificationFormFieldsBase } from './ClassificationFormFieldsBase'
import { i18nProvider } from '~/app/providers/i18nProvider'

describe('ClassificationFormFieldsBase', () => {
  it('explains which field each variable represents as input help', async () => {
    render(
      <AdminContext dataProvider={testDataProvider()} i18nProvider={i18nProvider}>
        <ResourceContextProvider value="classification">
          <SimpleForm>
            <ClassificationFormFieldsBase />
          </SimpleForm>
        </ResourceContextProvider>
      </AdminContext>,
    )

    const input = await screen.findByRole('textbox', { name: /Servicebelofte aan de melder/ })

    expect(input).toHaveAccessibleDescription(
      'Gebruik {melding_categorie_service_belofte_dagen} voor ‘Afhandeltermijn’ en {melding_categorie_service_belofte_dag_type} voor ‘Dagen of werkdagen’. De waarden uit deze velden worden automatisch ingevuld. Bijvoorbeeld: ‘Wij handelen uw melding binnen {melding_categorie_service_belofte_dagen} {melding_categorie_service_belofte_dag_type} af.’ wordt bij 5 werkdagen: ‘Wij handelen uw melding binnen 5 werkdagen af.’',
    )
  })
})
