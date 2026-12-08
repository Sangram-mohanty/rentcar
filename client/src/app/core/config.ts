/** Base URL of the API gateway (server/apps/api-gateway). */
export const API_URL = 'http://localhost:3300/api';

/**
 * Google Maps browser key. Leave empty to use plain text address fields.
 * Enable these APIs on the key's Google Cloud project:
 *   Maps JavaScript API, Places API (New), Routes API, Geocoding API.
 * Restrict the key to your website's domains (HTTP referrers) in Google Cloud.
 */
export const GOOGLE_MAPS_API_KEY = '';

/**
 * Map ID needed for draggable pins (AdvancedMarkerElement).
 * 'DEMO_MAP_ID' works for development; create your own Map ID in Google Cloud for production.
 */
export const GOOGLE_MAPS_MAP_ID = 'DEMO_MAP_ID';

/** Country used to bias address search ('in' = India). */
export const GOOGLE_MAPS_REGION = 'in';
