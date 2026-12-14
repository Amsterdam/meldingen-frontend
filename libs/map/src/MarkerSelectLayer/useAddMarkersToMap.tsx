import type { Layer, Map as LeafletMap, PointExpression } from 'leaflet'
import type { MarkerCluster } from 'leaflet.markercluster'
import type { RefObject } from 'react'

import { divIcon, latLng, Marker } from 'leaflet'
import { MarkerClusterGroup } from 'leaflet.markercluster'
import { useEffect, useEffectEvent, useRef } from 'react'

import type { Feature } from '@meldingen/api-client'

import type { Coordinates } from '../types'

import { getAssetIcon } from './utils/getAssetIcon'

export const createClusterIcon = (cluster: MarkerCluster, isActive?: boolean) => {
  // Cluster markers should not be keyboard accessible
  cluster.options.keyboard = false

  const className = isActive ? 'meldingen-cluster active' : 'meldingen-cluster'
  const iconSize: PointExpression = isActive ? [80, 80] : [54, 54]
  const iconAnchor: PointExpression = isActive ? [40, 40] : [27, 27]

  return divIcon({
    className,
    html: cluster.getChildCount().toString(),
    iconAnchor,
    iconSize,
  })
}

export type Props = {
  fallbackIconSrc: string
  features: Feature[]
  iconConfig: {
    entry?: string
    folder?: string
  }
  map?: LeafletMap
  markerLayerRef: RefObject<Layer | null>
  maxMarkers: number
  onMaxMarkersReached: (maxReached: boolean) => void
  onSelectedMarkersChange: (selectedMarkers: Feature[]) => void
  selectedMarkers: Feature[]
  updateSelectedPoint: (point?: Coordinates) => void
}

export const useAddMarkersToMap = ({
  fallbackIconSrc,
  features,
  iconConfig,
  map,
  markerLayerRef,
  maxMarkers,
  onMaxMarkersReached,
  onSelectedMarkersChange,
  selectedMarkers,
  updateSelectedPoint,
}: Props) => {
  const markerFeatures = useRef(new Map<Marker, Feature>())
  const clusterGroupRef = useRef<(Layer & MarkerClusterGroup) | null>(null)

  const updateMarkerIcon = useEffectEvent((marker: Marker, feature: Feature) => {
    marker.setIcon(
      getAssetIcon(
        feature,
        selectedMarkers.some(({ id }) => id === feature.id),
        iconConfig,
        fallbackIconSrc,
      ),
    )

    const el = marker.getElement() as HTMLImageElement | undefined

    if (!el) return

    el.onerror = () => {
      el.onerror = null
      el.src = fallbackIconSrc
    }
  })

  const createCurrentClusterIcon = useEffectEvent((cluster: MarkerCluster) => {
    const selectedMarkerIds = new Set(selectedMarkers.map(({ id }) => id))
    const isActive = cluster.getAllChildMarkers().some((marker) => {
      const feature = markerFeatures.current.get(marker)

      return feature != null && selectedMarkerIds.has(feature.id)
    })

    return createClusterIcon(cluster, isActive)
  })

  const handleMarkerClick = useEffectEvent((feature: Feature, point: Coordinates) => {
    const isSelected = selectedMarkers.some(({ id }) => id === feature.id)

    if (isSelected) {
      onMaxMarkersReached(false)
      onSelectedMarkersChange(selectedMarkers.filter((a) => a.id !== feature.id))

      if (selectedMarkers.length <= 1) {
        updateSelectedPoint(undefined)
      } else if (feature.id === selectedMarkers[0].id) {
        // Set the address of the second selected marker when
        // the last selected marker (#1 on the list) is deselected
        // @ts-expect-error an marker always has coordinates
        const [y, x] = selectedMarkers[1].geometry.coordinates

        updateSelectedPoint({ lat: x, lng: y })
      }

      return
    }

    if (selectedMarkers.length >= maxMarkers) {
      onMaxMarkersReached(true)

      return
    }

    onSelectedMarkersChange([feature, ...selectedMarkers])
    updateSelectedPoint(point)
  })

  useEffect(() => {
    if (!map || features.length === 0) return

    const markers = markerFeatures.current

    markerLayerRef.current?.remove()

    // The v2 declarations omit inherited Leaflet 1 layer methods, which the runtime group still provides.
    const markerClusterGroup = new MarkerClusterGroup({
      iconCreateFunction: createCurrentClusterIcon,
      showCoverageOnHover: false,
    }) as unknown as Layer & MarkerClusterGroup

    for (const feature of features) {
      if (!feature.geometry || feature.geometry.type !== 'Point') continue

      const geometry = feature.geometry
      const [lng, lat] = geometry.coordinates
      const latlng = latLng(lat, lng)
      const marker = new Marker(latlng, {
        keyboard: false,
      })

      updateMarkerIcon(marker, feature)
      marker.on('click', () => handleMarkerClick(feature, { lat, lng }))
      marker.on('add', () => updateMarkerIcon(marker, feature))

      markers.set(marker, feature)

      markerClusterGroup.addLayer(marker)
    }

    clusterGroupRef.current = markerClusterGroup
    markerLayerRef.current = markerClusterGroup
    markerClusterGroup.addTo(map)

    return () => {
      markerClusterGroup.clearLayers()
      markerClusterGroup.remove()
      markers.clear()
      clusterGroupRef.current = null
      markerLayerRef.current = null
    }
  }, [map, markerLayerRef, features])

  useEffect(() => {
    const group = clusterGroupRef.current

    if (!group) return

    for (const [marker, feature] of markerFeatures.current) {
      updateMarkerIcon(marker, feature)
    }

    group.refreshClusters([...markerFeatures.current.keys()])
  }, [map, features, selectedMarkers, iconConfig.entry, iconConfig.folder, fallbackIconSrc])
}
