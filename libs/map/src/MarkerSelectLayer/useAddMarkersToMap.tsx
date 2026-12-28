import type { LatLng, Layer, Map as LeafletMap, PointExpression } from 'leaflet'
import type { MarkerCluster } from 'leaflet.markercluster'
import type { RefObject } from 'react'

import { divIcon, latLng, Marker } from 'leaflet'
import { MarkerClusterGroup } from 'leaflet.markercluster'
import { useEffect, useEffectEvent, useRef } from 'react'

import type { Feature } from '@meldingen/api-client'

import type { Coordinates } from '../types'

import { getAssetIcon, isSameAssetIcon } from './utils/getAssetIcon'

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
  const markerFeatures = useRef(new Map<Marker, { feature: Feature; position: LatLng }>())
  const clusterGroupRef = useRef<(Layer & MarkerClusterGroup) | null>(null)

  const createMarkerIcon = useEffectEvent((feature: Feature) =>
    getAssetIcon(
      feature,
      selectedMarkers.some(({ id }) => id === feature.id),
      iconConfig,
      fallbackIconSrc,
    ),
  )

  const createCurrentClusterIcon = useEffectEvent((cluster: MarkerCluster) => {
    const selectedMarkerIds = new Set(selectedMarkers.map(({ id }) => id))
    const isActive = cluster.getAllChildMarkers().some((marker) => {
      const asset = markerFeatures.current.get(marker)

      return asset != null && selectedMarkerIds.has(asset.feature.id)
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

  // Keep the group alive across asset refreshes so a late WFS response
  // does not collapse an expanded cluster. Dispose it when the map changes or unmounts.
  useEffect(() => {
    const markers = markerFeatures.current

    return () => {
      clusterGroupRef.current?.clearLayers()
      clusterGroupRef.current?.remove()
      markers.clear()
      clusterGroupRef.current = null
      markerLayerRef.current = null
    }
  }, [map, markerLayerRef])

  useEffect(() => {
    if (!map) return

    const markers = markerFeatures.current

    if (!clusterGroupRef.current) {
      if (features.length === 0) return

      markerLayerRef.current?.remove()

      // The v2 declarations omit inherited Leaflet 1 layer methods, which the runtime group still provides.
      clusterGroupRef.current = new MarkerClusterGroup({
        iconCreateFunction: createCurrentClusterIcon,
        showCoverageOnHover: false,
      }) as unknown as Layer & MarkerClusterGroup
      markerLayerRef.current = clusterGroupRef.current
    }

    const group = clusterGroupRef.current

    // Reconcile assets by ID instead of rebuilding the layer.
    // Unchanged markers retain their cluster membership and expanded state.
    const nextFeatures = new Map(features.map((feature) => [feature.id, feature]))
    const markersById = new Map([...markers].map(([marker, { feature }]) => [feature.id, marker]))

    const removedMarkers = [...markers]
      .filter(([, { feature }]) => nextFeatures.get(feature.id)?.geometry?.type !== 'Point')
      .map(([marker]) => marker)

    if (removedMarkers.length > 0) {
      group.removeLayers(removedMarkers)

      for (const marker of removedMarkers) {
        markers.delete(marker)
      }
    }

    const newMarkers: Marker[] = []

    for (const feature of nextFeatures.values()) {
      if (!feature.geometry || feature.geometry.type !== 'Point') continue

      const geometry = feature.geometry
      const [lng, lat] = geometry.coordinates
      const position = latLng(lat, lng)
      const existingMarker = markersById.get(feature.id)

      if (existingMarker) {
        // Spiderfying temporarily moves markers away from their asset coordinates.
        // Compare stored asset positions to avoid reclustering unchanged, expanded markers.
        const previousPosition = markers.get(existingMarker)!.position

        markers.set(existingMarker, { feature, position })

        if (!previousPosition.equals(position)) {
          group.removeLayer(existingMarker)
          existingMarker.setLatLng(position)
          group.addLayer(existingMarker)
        }

        continue
      }

      const marker = new Marker(position, {
        icon: createMarkerIcon(feature),
        keyboard: false,
      })

      markers.set(marker, { feature, position })
      marker.on('click', () => {
        // Markers survive refreshes, so read the latest feature data and original
        // coordinates instead of capturing the values from marker creation.
        const asset = markers.get(marker)!

        handleMarkerClick(asset.feature, { lat: asset.position.lat, lng: asset.position.lng })
      })

      newMarkers.push(marker)
    }

    // Add in bulk, as each separate addLayer call refreshes the cluster icons.
    if (newMarkers.length > 0) {
      group.addLayers(newMarkers)
    }

    if (features.length === 0) {
      group.remove()
    } else {
      group.addTo(map)
    }
  }, [map, markerLayerRef, features])

  useEffect(() => {
    const group = clusterGroupRef.current

    if (!group) return

    // Only touch markers whose icon actually changed (e.g. the one marker that was (de)selected),
    // so a refresh does not rebuild every marker and cluster icon.
    const changedMarkers: Marker[] = []

    for (const [marker, { feature }] of markerFeatures.current) {
      const icon = createMarkerIcon(feature)

      if (isSameAssetIcon(marker.getIcon(), icon)) continue

      marker.setIcon(icon)
      changedMarkers.push(marker)
    }

    // A cluster's active state only depends on its children, so refreshing the parents of changed markers is enough.
    if (changedMarkers.length > 0) {
      group.refreshClusters(changedMarkers)
    }
  }, [map, features, selectedMarkers, iconConfig.entry, iconConfig.folder, fallbackIconSrc])
}
