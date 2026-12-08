import type { GeoPoint } from '../core/models';

interface Trip {
  pickupLocation: string;
  dropLocation: string;
  pickupPoint?: GeoPoint | null;
  dropPoint?: GeoPoint | null;
}

/**
 * Google Maps directions link from pickup to drop. Opens the Google Maps app on phones.
 * Works without an API key; uses exact coordinates when the customer picked them on the map.
 */
export function directionsUrl(trip: Trip): string {
  const where = (point: GeoPoint | null | undefined, text: string) =>
    encodeURIComponent(point ? `${point.lat},${point.lng}` : text);
  return (
    'https://www.google.com/maps/dir/?api=1' +
    `&origin=${where(trip.pickupPoint, trip.pickupLocation)}` +
    `&destination=${where(trip.dropPoint, trip.dropLocation)}` +
    '&travelmode=driving'
  );
}
