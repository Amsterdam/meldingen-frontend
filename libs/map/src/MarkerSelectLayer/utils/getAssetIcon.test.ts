import L from 'leaflet'

import type { Feature } from '@meldingen/api-client'

import { AssetIcon, getAssetIcon, isSameAssetIcon } from './getAssetIcon'

import styles from './getAssetIcon.module.css'

const makeFeature = (properties?: Feature['properties']): Feature =>
  ({
    geometry: {
      coordinates: [0, 0],
      type: 'Point',
    },
    properties,
    type: 'Feature',
  }) as Feature

const containerIconNames = ['rest', 'glas'] as const
const containerIconFolder = 'container'

describe('getAssetIcon', () => {
  it.each(containerIconNames)('returns correct iconUrl for assets (unselected)', (name) => {
    const feature = makeFeature({ icon_name: name.toUpperCase() } as Feature['properties'])

    const icon = getAssetIcon(
      feature,
      false,
      {
        entry: 'icon_name',
        folder: containerIconFolder,
      },
      '/asset-fallback.svg',
    )

    expect(icon.options.iconUrl).toBe(`/container/${name}.svg`)
  })

  it.each(containerIconNames)('returns correct iconUrl for assets (selected)', (name) => {
    const feature = makeFeature({ icon_name: name.toUpperCase() } as Feature['properties'])

    const icon = getAssetIcon(
      feature,
      true,
      {
        entry: 'icon_name',
        folder: containerIconFolder,
      },
      '/asset-fallback.svg',
    )

    expect(icon.options.iconUrl).toBe(`/container/${name}.svg`)
    expect(icon.options.className).toBe(styles.border)
  })

  it('falls back to fallback icon when folder is missing', () => {
    const feature = makeFeature({ icon_name: 'rest' } as Feature['properties'])
    const icon = getAssetIcon(feature, false, { entry: 'icon_name' }, '/asset-fallback.svg')

    expect(icon.options.iconUrl).toBe('/asset-fallback.svg')
  })

  it('falls back to fallback icon when entry is missing or property is absent', () => {
    const featureWithoutEntry = makeFeature({ icon_name: 'rest' } as Feature['properties'])
    const iconWithoutEntry = getAssetIcon(
      featureWithoutEntry,
      false,
      {
        folder: containerIconFolder,
      },
      '/asset-fallback.svg',
    )

    expect(iconWithoutEntry.options.iconUrl).toBe('/asset-fallback.svg')

    const featureWithoutProperties = makeFeature(undefined)
    const iconWithoutProperties = getAssetIcon(
      featureWithoutProperties,
      false,
      {
        entry: 'icon_name',
        folder: containerIconFolder,
      },
      '/asset-fallback.svg',
    )

    expect(iconWithoutProperties.options.iconUrl).toBe('/asset-fallback.svg')
  })

  it('falls back to the fallback icon when the image fails to load', () => {
    const feature = makeFeature({ icon_name: 'unknown' } as Feature['properties'])
    const icon = getAssetIcon(feature, false, { entry: 'icon_name', folder: 'container' }, '/asset-fallback.svg')
    const img = icon.createIcon() as HTMLImageElement

    expect(img.src).toContain('/container/unknown.svg')

    img.dispatchEvent(new Event('error'))

    expect(img.src).toContain('/asset-fallback.svg')
    // Handler is cleared so a broken fallback cannot cause an endless loop
    expect(img.onerror).toBeNull()
  })

  it('re-attaches the fallback when Leaflet reuses the <img>', () => {
    const feature = makeFeature({ icon_name: 'unknown' } as Feature['properties'])
    const iconConfig = { entry: 'icon_name', folder: 'container' }
    const img = getAssetIcon(feature, false, iconConfig, '/asset-fallback.svg').createIcon() as HTMLImageElement

    img.dispatchEvent(new Event('error'))

    const reusedImg = getAssetIcon(feature, true, iconConfig, '/asset-fallback.svg').createIcon(img) as HTMLImageElement

    expect(reusedImg).toBe(img)
    expect(reusedImg.src).toContain('/container/unknown.svg')

    reusedImg.dispatchEvent(new Event('error'))

    expect(reusedImg.src).toContain('/asset-fallback.svg')
  })

  it('creates AssetIcon instances', () => {
    expect(getAssetIcon(makeFeature(), false, {}, '/asset-fallback.svg')).toBeInstanceOf(AssetIcon)
  })
})

describe('isSameAssetIcon', () => {
  const feature = makeFeature({ icon_name: 'rest' } as Feature['properties'])
  const iconConfig = { entry: 'icon_name', folder: 'container' }

  it('returns true for icons with the same url, selection and fallback', () => {
    expect(
      isSameAssetIcon(
        getAssetIcon(feature, false, iconConfig, '/asset-fallback.svg'),
        getAssetIcon(feature, false, iconConfig, '/asset-fallback.svg'),
      ),
    ).toBe(true)
  })

  it('returns false when the selection changed', () => {
    expect(
      isSameAssetIcon(
        getAssetIcon(feature, false, iconConfig, '/asset-fallback.svg'),
        getAssetIcon(feature, true, iconConfig, '/asset-fallback.svg'),
      ),
    ).toBe(false)
  })

  it('returns false when the fallback changed', () => {
    expect(
      isSameAssetIcon(
        getAssetIcon(feature, false, iconConfig, '/asset-fallback.svg'),
        getAssetIcon(feature, false, iconConfig, '/other-fallback.svg'),
      ),
    ).toBe(false)
  })

  it('returns false when the current icon is not an AssetIcon', () => {
    expect(isSameAssetIcon(new L.Icon.Default(), getAssetIcon(feature, false, iconConfig, '/asset-fallback.svg'))).toBe(
      false,
    )
  })
})
