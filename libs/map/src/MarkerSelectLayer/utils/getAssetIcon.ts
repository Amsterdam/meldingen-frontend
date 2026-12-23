import type { BaseIconOptions, DivIcon, IconOptions } from 'leaflet'

import { Icon } from 'leaflet'

import type { Feature } from '@meldingen/api-client'

import styles from './getAssetIcon.module.css'

type AssetIconOptions = IconOptions & { fallbackIconSrc: string }

// Leaflet creates the <img> itself and reuses it when `setIcon` is called on a marker
// that is already on the map. `createIcon` runs on both paths, so the fallback is always attached.
export class AssetIcon extends Icon<AssetIconOptions> {
  createIcon(oldIcon?: HTMLElement): HTMLElement {
    const img = super.createIcon(oldIcon) as HTMLImageElement

    // Assigning (instead of addEventListener) replaces the handler on a reused <img>, so there is always exactly one.
    img.onerror = () => {
      // Prevent an endless loop when the fallback icon fails to load as well
      img.onerror = null
      img.src = this.options.fallbackIconSrc
    }

    return img
  }
}

const getAssetIconSVG = (
  properties: Feature['properties'],
  { entry, folder }: { entry?: string; folder?: string },
  fallbackIconSrc: string,
) => {
  const assetSubType = entry ? (properties?.[entry] as string) : undefined

  if (!folder || !assetSubType) {
    return fallbackIconSrc
  }

  return `/${folder}/${assetSubType.toLowerCase()}.svg`
}

export const getAssetIcon = (
  feature: Feature,
  isSelected: boolean,
  iconConfig: { entry?: string; folder?: string },
  fallbackIconSrc: string,
): AssetIcon => {
  const iconUrl = getAssetIconSVG(feature.properties, iconConfig, fallbackIconSrc)

  if (isSelected) {
    return new AssetIcon({
      className: styles.border,
      fallbackIconSrc,
      iconAnchor: [34, 34],
      iconSize: [60, 60],
      iconUrl,
    })
  }

  return new AssetIcon({
    fallbackIconSrc,
    iconAnchor: [22, 22],
    iconSize: [44, 44],
    iconUrl,
  })
}

export const isSameAssetIcon = (current: Icon<BaseIconOptions> | DivIcon, next: AssetIcon) => {
  if (!(current instanceof AssetIcon)) return false

  return (
    current.options.iconUrl === next.options.iconUrl &&
    current.options.className === next.options.className &&
    current.options.fallbackIconSrc === next.options.fallbackIconSrc
  )
}
