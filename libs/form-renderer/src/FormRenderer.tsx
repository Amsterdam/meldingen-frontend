import Form from 'next/form'
import { useMemo, useState } from 'react'

import { Heading, ResponsiveSubmitButton } from '@meldingen/ui'

import type { AnswersByKey, Component } from './types'

import { Checkbox, Radio, Select, TextArea, TextInput, TimeInput } from './components'
import {
  isRadio,
  isSelect,
  isSelectboxes,
  isTextarea,
  isTextfield,
  isTimeInput,
  refilterValues,
  shouldRender,
} from './utils'

import styles from './FormRenderer.module.css'

const getValue = (component: Component): string | string[] => {
  if (isSelectboxes(component)) return component.defaultValues ?? []

  return component.defaultValue ?? ''
}

const getComponent = (
  component: Component,
  hasOneFormComponent: boolean,
  onChange: ((value: string | string[]) => void) | undefined,
  errorMessage?: string,
) => {
  const onChangeString = (value: string) => onChange?.(value)
  const onChangeArray = (value: string[]) => onChange?.(value)

  const { key } = component

  if (isRadio(component)) {
    return (
      <Radio
        {...component}
        errorMessage={errorMessage}
        hasHeading={hasOneFormComponent}
        id={key}
        key={key}
        onChange={onChangeString}
      />
    )
  }

  if (isSelect(component)) {
    return (
      <Select
        {...component}
        errorMessage={errorMessage}
        hasHeading={hasOneFormComponent}
        id={key}
        key={key}
        onChange={onChangeString}
      />
    )
  }

  if (isSelectboxes(component)) {
    return (
      <Checkbox
        {...component}
        errorMessage={errorMessage}
        hasHeading={hasOneFormComponent}
        id={key}
        key={key}
        onChange={onChangeArray}
      />
    )
  }

  if (isTextarea(component)) {
    return (
      <TextArea
        {...component}
        errorMessage={errorMessage}
        hasHeading={hasOneFormComponent}
        id={key}
        key={key}
        onChange={onChangeString}
      />
    )
  }

  if (isTextfield(component)) {
    return (
      <TextInput
        {...component}
        errorMessage={errorMessage}
        hasHeading={hasOneFormComponent}
        id={key}
        key={key}
        onChange={onChangeString}
      />
    )
  }

  if (isTimeInput(component)) {
    return (
      <TimeInput
        {...component}
        errorMessage={errorMessage}
        hasHeading={hasOneFormComponent}
        id={key}
        // Include defaultValue in the key so TimeInput remounts and re-initializes
        // its internal state when the component's defaultValue changes.
        key={`${key}-${component.defaultValue}`}
        onChange={onChangeString}
      />
    )
  }

  // eslint-disable-next-line no-console
  console.error(`Type ${component.type} is unknown, please add it to FormRenderer.`)

  return undefined
}

export type Props = {
  action: (formData: FormData) => void
  formComponents: Component[]
  panelTitle?: string
  previousAnswersByKey?: AnswersByKey
  submitButton: {
    isLoading: boolean
    label: string
    loadingLabel: string
  }
  validationErrors?: {
    key: string
    message: string
  }[]
}

export const FormRenderer = ({
  action,
  formComponents,
  panelTitle,
  previousAnswersByKey = {},
  submitButton,
  validationErrors,
}: Props) => {
  const hasOneFormComponent = formComponents.length === 1

  const conditionalKeys = useMemo(
    () => new Set(formComponents.flatMap(({ conditional }) => (conditional?.when ? [conditional.when] : []))),
    [formComponents],
  )
  const previousConditionalAnswers = useMemo(
    () => Object.fromEntries(Object.entries(previousAnswersByKey).filter(([key]) => conditionalKeys.has(key))),
    [conditionalKeys, previousAnswersByKey],
  )

  // Only answers referenced by conditional rules need to trigger form-wide updates.
  // The form inputs themselves are uncontrolled; we don't use this state to set input values.
  const [values, setValues] = useState<AnswersByKey>(() => {
    const initialComponentValues = Object.fromEntries(
      formComponents
        .filter((component) => conditionalKeys.has(component.key))
        .map((component) => [component.key, getValue(component)]),
    )

    return refilterValues(formComponents, previousConditionalAnswers, initialComponentValues)
  })

  return (
    <>
      {/*
       * If the page has only one form component, an h1 gets added to the label or legend of that component.
       * If the page has more than one form component, the h1 is rendered here.
       */}
      {!hasOneFormComponent && panelTitle && (
        <Heading className="ams-mb-s" level={1} size="level-3">
          {panelTitle}
        </Heading>
      )}
      <Form action={action} className={styles.form} noValidate>
        {formComponents.map((component) => {
          if (!shouldRender(component, values)) return null

          const errorMessage = validationErrors?.find((error) => error.key === component.key)?.message

          const onChange = conditionalKeys.has(component.key)
            ? (newValue: string | string[]) =>
                setValues((prev) =>
                  refilterValues(formComponents, previousConditionalAnswers, { ...prev, [component.key]: newValue }),
                )
            : undefined

          return getComponent(component, hasOneFormComponent, onChange, errorMessage)
        })}
        <ResponsiveSubmitButton
          isLoading={submitButton.isLoading}
          label={submitButton.label}
          loadingLabel={submitButton.loadingLabel}
        />
      </Form>
    </>
  )
}
