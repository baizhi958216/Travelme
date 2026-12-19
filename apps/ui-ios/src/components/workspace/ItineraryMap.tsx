import type { ItineraryItemDTO, TripDetailDTO } from '@travelme/shared'
import { GoogleItineraryMap } from './GoogleItineraryMap'

interface ItineraryMapProps {
  trip: TripDetailDTO
  activeDay: number | 'all'
  onChangeActiveDay: (day: number | 'all') => void
  focusedItemId: string | null
  onSelectItem: (item: ItineraryItemDTO) => void
  onBatchGeocode: () => Promise<void>
  geocoding: boolean
}

export function ItineraryMap(props: ItineraryMapProps) {
  return <GoogleItineraryMap {...props} />
}
