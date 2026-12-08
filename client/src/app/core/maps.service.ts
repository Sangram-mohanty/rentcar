import { Injectable } from '@angular/core';
import { importLibrary, setOptions } from '@googlemaps/js-api-loader';
import { GOOGLE_MAPS_API_KEY, GOOGLE_MAPS_REGION } from './config';

export interface GoogleLibs {
  maps: google.maps.MapsLibrary;
  marker: google.maps.MarkerLibrary;
  places: google.maps.PlacesLibrary;
  routes: google.maps.RoutesLibrary;
  geocoding: google.maps.GeocodingLibrary;
}

/** Loads the Google Maps JavaScript API once, on first use. */
@Injectable({ providedIn: 'root' })
export class MapsService {
  readonly enabled = GOOGLE_MAPS_API_KEY.trim().length > 0;
  private libs?: Promise<GoogleLibs>;

  load(): Promise<GoogleLibs> {
    if (!this.enabled) return Promise.reject(new Error('Google Maps API key is not configured'));
    this.libs ??= (async () => {
      setOptions({ key: GOOGLE_MAPS_API_KEY, v: 'weekly', region: GOOGLE_MAPS_REGION.toUpperCase(), language: 'en' });
      const [maps, marker, places, routes, geocoding] = await Promise.all([
        importLibrary('maps'),
        importLibrary('marker'),
        importLibrary('places'),
        importLibrary('routes'),
        importLibrary('geocoding'),
      ]);
      return { maps, marker, places, routes, geocoding };
    })();
    return this.libs;
  }
}
