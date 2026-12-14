import type { Layer, Map } from 'leaflet'
import type { MarkerCluster } from 'leaflet.markercluster'
import type { RefObject } from 'react'

import { act, fireEvent, renderHook } from '@testing-library/react'
import L from 'leaflet'
import { MarkerClusterGroup as LeafletMarkerClusterGroup } from 'leaflet.markercluster'

import type { Feature } from '@meldingen/api-client'

import type { Props } from './useAddMarkersToMap'

import { containerAssets } from './mocks/data'
import { createClusterIcon, useAddMarkersToMap } from './useAddMarkersToMap'

const mockMapInstance = {
  addLayer: vi.fn(),
  off: vi.fn(),
  on: vi.fn(),
  removeLayer: vi.fn(),
} as unknown as Map

const mockMarkerLayerRef = { current: null } as unknown as RefObject<Layer | null>

const defaultProps: Props = {
  fallbackIconSrc: '/asset-fallback.svg',
  features: [],
  iconConfig: {},
  map: mockMapInstance,
  markerLayerRef: mockMarkerLayerRef,
  maxMarkers: 5,
  onMaxMarkersReached: vi.fn(),
  onSelectedMarkersChange: vi.fn(),
  selectedMarkers: [],
  updateSelectedPoint: vi.fn(),
}

describe('useAddMarkersToMap', () => {
  it('does nothing if map is not provided', () => {
    renderHook(() => useAddMarkersToMap({ ...defaultProps, map: undefined }))

    expect(mockMarkerLayerRef.current).toBeNull()
  })

  it('does nothing if features is empty', () => {
    renderHook(() => useAddMarkersToMap({ ...defaultProps, features: [] }))

    expect(mockMarkerLayerRef.current).toBeNull()
  })

  it('removes previous marker layer when features change', () => {
    const removeMock = vi.fn()

    mockMarkerLayerRef.current = {
      remove: removeMock,
    } as unknown as Layer

    renderHook(() => useAddMarkersToMap({ ...defaultProps, features: containerAssets }))

    expect(removeMock).toHaveBeenCalled()
  })

  it('does not add markers if features have no geometry or non-Point geometry', () => {
    const invalidFeatures = [
      {
        geometry: null,
        id: '1',
      },
      {
        geometry: { coordinates: [], type: 'LineString' },
        id: '2',
      },
    ] as unknown as Feature[]

    renderHook(() => useAddMarkersToMap({ ...defaultProps, features: invalidFeatures }))

    const markers = (mockMarkerLayerRef.current as unknown as LeafletMarkerClusterGroup).getLayers()

    expect(markers.length).toBe(0)
  })

  it('adds markers to the map and sets markerLayerRef', () => {
    renderHook(() => useAddMarkersToMap({ ...defaultProps, features: containerAssets }))

    expect(mockMarkerLayerRef.current).not.toBeNull()
    expect(mockMarkerLayerRef.current).toBeInstanceOf(LeafletMarkerClusterGroup)
  })

  it('keeps an expanded cluster open when selecting and deselecting its assets', () => {
    vi.useFakeTimers()
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: false })),
    )
    vi.stubGlobal('SVGGeometryElement', class extends SVGElement {})
    Object.defineProperty(Element.prototype, 'animate', { configurable: true, value: vi.fn() })
    Object.defineProperty(Element.prototype, 'getAnimations', { configurable: true, value: () => [] })

    const mapContainer = document.createElement('div')

    Object.defineProperties(mapContainer, {
      clientHeight: { value: 600 },
      clientWidth: { value: 800 },
    })

    const map = L.map(mapContainer, {
      center: [52.3, 4.9],
      maxZoom: 16,
      renderer: new L.SVG(),
      zoom: 16,
    })
    const features: Feature[] = containerAssets.map((feature) => ({
      ...feature,
      geometry: { coordinates: [4.9, 52.3], type: 'Point' },
    }))
    const markerLayerRef: RefObject<Layer | null> = { current: null }
    const onSelectedMarkersChange = vi.fn<(selection: Feature[]) => void>()
    const { rerender, unmount } = renderHook(
      ({ selectedMarkers }: { selectedMarkers: Feature[] }) =>
        useAddMarkersToMap({
          ...defaultProps,
          features,
          map,
          markerLayerRef,
          onSelectedMarkersChange: (selection) => onSelectedMarkersChange(selection),
          selectedMarkers,
        }),
      { initialProps: { selectedMarkers: [] as Feature[] } },
    )

    try {
      const group = markerLayerRef.current as Layer & LeafletMarkerClusterGroup
      const markers = group.getLayers() as unknown as L.Marker[]
      const cluster = group.getVisibleParent(markers[0]) as unknown as MarkerCluster
      const onUnspiderfied = vi.fn()

      group.on('unspiderfied', onUnspiderfied)
      act(() => {
        cluster.spiderfy()
        vi.runAllTimers()
      })

      expect(markers.every((marker) => map.hasLayer(marker))).toBe(true)

      fireEvent.click(markers[0].getElement()!)
      const selection = onSelectedMarkersChange.mock.lastCall![0]

      rerender({ selectedMarkers: selection })

      expect(markerLayerRef.current).toBe(group)
      expect(markers.every((marker) => map.hasLayer(marker))).toBe(true)
      expect(onUnspiderfied).not.toHaveBeenCalled()
      expect(markers[0].getIcon().options.iconSize).toEqual([60, 60])
      expect(cluster.getElement()).toHaveClass('active')

      fireEvent.click(markers[0].getElement()!)
      expect(onSelectedMarkersChange).toHaveBeenLastCalledWith([])
      rerender({ selectedMarkers: [] })

      expect(markerLayerRef.current).toBe(group)
      expect(markers.every((marker) => map.hasLayer(marker))).toBe(true)
      expect(onUnspiderfied).not.toHaveBeenCalled()
      expect(markers[0].getIcon().options.iconSize).toEqual([44, 44])
      expect(cluster.getElement()).not.toHaveClass('active')
    } finally {
      unmount()
      map.remove()
      vi.useRealTimers()
      vi.unstubAllGlobals()
      Reflect.deleteProperty(Element.prototype, 'animate')
      Reflect.deleteProperty(Element.prototype, 'getAnimations')
    }
  })

  it('marks a cluster as active when it contains a selected feature', () => {
    renderHook(() =>
      useAddMarkersToMap({
        ...defaultProps,
        features: containerAssets,
        selectedMarkers: [containerAssets[0]],
      }),
    )

    const markerClusterGroup = mockMarkerLayerRef.current as unknown as LeafletMarkerClusterGroup & {
      options: {
        iconCreateFunction: (cluster: MarkerCluster) => L.DivIcon
      }
    }
    const markers = markerClusterGroup.getLayers() as unknown as L.Marker[]
    const icon = markerClusterGroup.options.iconCreateFunction({
      getAllChildMarkers: () => markers,
      getChildCount: () => markers.length,
      options: {},
    } as unknown as MarkerCluster)

    expect(icon.options.className).toBe('meldingen-cluster active')
  })

  it('falls back to /asset-fallback.svg when a marker icon fails to load', () => {
    const img = document.createElement('img')

    img.src = '/container/rest.svg'

    const getElementSpy = vi.spyOn(L.Marker.prototype, 'getElement').mockReturnValue(img)

    const props = { ...defaultProps, features: containerAssets }
    const { rerender } = renderHook((hookProps) => useAddMarkersToMap(hookProps), { initialProps: props })

    const markers = (
      mockMarkerLayerRef.current as unknown as LeafletMarkerClusterGroup
    ).getLayers() as unknown as L.Marker[]
    const firstMarker = markers[0]

    firstMarker.fire('add')
    img.dispatchEvent(new Event('error'))

    expect(img.src).toContain('/asset-fallback.svg')

    rerender({ ...props, selectedMarkers: [containerAssets[0]] })
    img.src = '/container/rest.svg'
    img.dispatchEvent(new Event('error'))

    expect(img.src).toContain('/asset-fallback.svg')

    getElementSpy.mockRestore()
  })

  it('does nothing on add when marker element is missing', () => {
    const getElementSpy = vi.spyOn(L.Marker.prototype, 'getElement').mockReturnValue(undefined)

    renderHook(() => useAddMarkersToMap({ ...defaultProps, features: containerAssets }))

    const markers = (
      mockMarkerLayerRef.current as unknown as LeafletMarkerClusterGroup
    ).getLayers() as unknown as L.Marker[]
    const firstMarker = markers[0]

    expect(() => firstMarker.fire('add')).not.toThrow()

    getElementSpy.mockRestore()
  })

  it('handles clicking a selected marker', () => {
    const onSelectedMarkersChangeMock = vi.fn()
    const onMaxMarkersReachedMock = vi.fn()
    const updateSelectedPointMock = vi.fn()

    renderHook(() =>
      useAddMarkersToMap({
        ...defaultProps,
        features: containerAssets,
        onMaxMarkersReached: onMaxMarkersReachedMock,
        onSelectedMarkersChange: onSelectedMarkersChangeMock,
        selectedMarkers: [containerAssets[0]],
        updateSelectedPoint: updateSelectedPointMock,
      }),
    )

    const markers = (mockMarkerLayerRef.current as unknown as LeafletMarkerClusterGroup).getLayers()
    const firstMarker = markers[1] // For some reason the first marker is second in this array

    firstMarker.fire('click')

    expect(onMaxMarkersReachedMock).toHaveBeenCalledWith(false)
    expect(onSelectedMarkersChangeMock).toHaveBeenCalledWith([])
    expect(updateSelectedPointMock).toHaveBeenCalledWith(undefined)
  })

  it('sets selected point to second marker when first selected marker is deselected', () => {
    const updateSelectedPointMock = vi.fn()

    renderHook(() =>
      useAddMarkersToMap({
        ...defaultProps,
        features: containerAssets,
        selectedMarkers: containerAssets,
        updateSelectedPoint: updateSelectedPointMock,
      }),
    )

    const markers = (mockMarkerLayerRef.current as unknown as LeafletMarkerClusterGroup).getLayers()
    const firstMarker = markers[1] // For some reason the first marker is second in this array

    firstMarker.fire('click')

    // @ts-expect-error coordinates always exist in mock data
    const mockCoords = [containerAssets[1].geometry.coordinates[1], containerAssets[1].geometry.coordinates[0]]

    expect(updateSelectedPointMock).toHaveBeenCalledWith({ lat: mockCoords[0], lng: mockCoords[1] })
  })

  it('handles clicking a unselected marker when at maxMarkers', () => {
    const onSelectedMarkersChangeMock = vi.fn()
    const onMaxMarkersReachedMock = vi.fn()
    const updateSelectedPointMock = vi.fn()

    renderHook(() =>
      useAddMarkersToMap({
        ...defaultProps,
        features: containerAssets,
        maxMarkers: 0,
        onMaxMarkersReached: onMaxMarkersReachedMock,
        onSelectedMarkersChange: onSelectedMarkersChangeMock,
        updateSelectedPoint: updateSelectedPointMock,
      }),
    )

    const markers = (mockMarkerLayerRef.current as unknown as LeafletMarkerClusterGroup).getLayers()
    const firstMarker = markers[1] // For some reason the first marker is second in this array

    firstMarker.fire('click')

    expect(onMaxMarkersReachedMock).toHaveBeenCalledWith(true)
    expect(onSelectedMarkersChangeMock).not.toHaveBeenCalled()
    expect(updateSelectedPointMock).not.toHaveBeenCalled()
  })

  it('handles clicking a unselected marker when not at maxMarkers', () => {
    const onSelectedMarkersChangeMock = vi.fn()
    const onMaxMarkersReachedMock = vi.fn()
    const updateSelectedPointMock = vi.fn()

    renderHook(() =>
      useAddMarkersToMap({
        ...defaultProps,
        features: containerAssets,
        onMaxMarkersReached: onMaxMarkersReachedMock,
        onSelectedMarkersChange: onSelectedMarkersChangeMock,
        updateSelectedPoint: updateSelectedPointMock,
      }),
    )

    const markers = (mockMarkerLayerRef.current as unknown as LeafletMarkerClusterGroup).getLayers()
    const firstMarker = markers[1] // For some reason the first marker is second in this array

    firstMarker.fire('click')

    // @ts-expect-error coordinates always exist in mock data
    const mockCoords = [containerAssets[0].geometry.coordinates[1], containerAssets[0].geometry.coordinates[0]]

    expect(onMaxMarkersReachedMock).not.toHaveBeenCalled()
    expect(onSelectedMarkersChangeMock).toHaveBeenCalledWith([containerAssets[0]])
    expect(updateSelectedPointMock).toHaveBeenCalledWith({ lat: mockCoords[0], lng: mockCoords[1] })
  })
})

describe('createClusterIcon', () => {
  it('creates a cluster icon with the correct properties and disables keyboard', () => {
    const mockCluster = {
      getChildCount: () => 7,
      options: {},
    } as unknown as MarkerCluster

    const icon = createClusterIcon(mockCluster)

    expect(mockCluster.options.keyboard).toBe(false)
    expect(icon.options.html).toBe('7')
    expect(icon.options.className).toBe('meldingen-cluster')
    expect(icon.options.iconSize).toEqual([54, 54])
    expect(icon.options.iconAnchor).toEqual([27, 27])
  })
})
