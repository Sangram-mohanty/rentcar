import {
  Component,
  ElementRef,
  OnDestroy,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
  viewChildren,
} from '@angular/core';
import { GOOGLE_MAPS_MAP_ID, GOOGLE_MAPS_REGION } from '../core/config';
import { MapsService, type GoogleLibs } from '../core/maps.service';
import type { GeoPoint } from '../core/models';

type Kind = 'pickup' | 'drop';

export interface PickedPlace {
  address: string;
  point: GeoPoint;
  /** City / town of the place, used to filter cars. */
  city?: string;
}

export interface TripRoute {
  pickup: PickedPlace | null;
  drop: PickedPlace | null;
  /** One-way driving distance, when both points are set and a route was found. */
  distanceKm: number | null;
  durationMin: number | null;
}

const INDIA_CENTER: GeoPoint = { lat: 22.5, lng: 82.5 };
const LABEL: Record<Kind, string> = { pickup: 'pickup', drop: 'drop' };

/**
 * Pickup & drop selection with Google Maps:
 * address search (Places autocomplete), tap-on-map, draggable pins,
 * "use my location", and the driving route + distance between the two points.
 */
@Component({
  selector: 'app-location-picker',
  template: `
    <div class="lp-fields">
      @for (kind of kinds(); track kind) {
        <div class="field">
          <label>
            <span class="dot" [class]="'dot dot-' + kind"></span>
            {{ kind === 'pickup' ? 'Pickup location' : 'Drop / destination' }}
          </label>
          <div class="lp-row">
            <div class="ac-host" #acHost [attr.data-kind]="kind"></div>
            @if (kind === 'pickup') {
              <button type="button" class="btn btn-ghost btn-sm" (click)="useMyLocation()" [disabled]="status() !== 'ready'">
                📍 My location
              </button>
            }
            @if (pickupOnly()) {
              <button type="button" class="btn btn-sm" [class.btn-ghost]="!mapOpen()" (click)="mapOpen.set(!mapOpen())"
                      [disabled]="status() !== 'ready'">
                🗺️ {{ mapOpen() ? 'Hide map' : 'Map' }}
              </button>
            } @else {
              <button type="button" class="btn btn-sm" [class.btn-ghost]="mode() !== kind" (click)="mode.set(kind)"
                      [disabled]="status() !== 'ready'">
                Pick on map
              </button>
            }
          </div>
          @if (kind === 'pickup' ? pickup() : drop(); as place) {
            <span class="hint">✔ {{ place.address }}</span>
          }
        </div>
      }
    </div>

    <div class="lp-map-wrap" [class.lp-hidden]="pickupOnly() && !mapOpen()" [class.lp-small]="pickupOnly()">
      <div class="lp-map" #mapEl></div>
      @if (status() === 'loading') {
        <div class="lp-overlay">Loading Google Maps…</div>
      }
      @if (status() === 'ready') {
        <div class="lp-tip">Tap the map to set the <strong>{{ label[mode()] }}</strong> point · drag pins to adjust</div>
      }
    </div>

    @if (route(); as r) {
      <div class="lp-route">🛣️ Driving route: <strong>{{ r.km }} km</strong> · about {{ duration(r.minutes) }}</div>
    }
    @if (error()) {
      <div class="alert alert-error" style="margin-top: 0.5rem">{{ error() }}</div>
    }
  `,
  styles: `
    .lp-fields { display: grid; gap: 0.9rem; }
    .lp-row { display: flex; gap: 0.5rem; align-items: center; }
    .ac-host { flex: 1; min-width: 0; }
    .ac-host gmp-place-autocomplete { width: 100%; }
    .dot { display: inline-block; width: 10px; height: 10px; border-radius: 50%; margin-right: 4px; }
    .dot-pickup { background: #16a34a; }
    .dot-drop { background: #dc2626; }
    .lp-map-wrap { position: relative; margin-top: 0.9rem; }
    .lp-hidden { display: none; }
    .lp-small .lp-map { height: 260px; }
    .lp-map { height: 340px; border-radius: 10px; background: #e2e8f0; }
    .lp-overlay { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; color: #475569; }
    .lp-tip { position: absolute; left: 50%; bottom: 10px; transform: translateX(-50%); background: rgb(15 23 42 / 0.8);
              color: #fff; font-size: 0.8rem; padding: 0.3rem 0.7rem; border-radius: 999px; white-space: nowrap; pointer-events: none; }
    .lp-route { margin-top: 0.6rem; background: #eff6ff; color: #1e3a8a; padding: 0.5rem 0.75rem; border-radius: 8px; }
  `,
})
export class LocationPicker implements OnDestroy {
  private readonly maps = inject(MapsService);

  /** Only choose a pickup point (no drop / route), with a collapsible map. */
  readonly pickupOnly = input(false);
  /** Place to show when the picker opens (e.g. chosen on the search page). */
  readonly initialPickup = input<PickedPlace | null>(null);

  /** Emits whenever pickup, drop or the route changes. */
  readonly changed = output<TripRoute>();
  /** Emits if Google Maps can't be used (bad key, API not enabled, offline). */
  readonly failed = output<string>();

  protected readonly kinds = computed<Kind[]>(() => (this.pickupOnly() ? ['pickup'] : ['pickup', 'drop']));
  protected readonly mapOpen = signal(false);
  protected readonly label = LABEL;
  protected readonly status = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly error = signal('');
  protected readonly mode = signal<Kind>('pickup');
  protected readonly pickup = signal<PickedPlace | null>(null);
  protected readonly drop = signal<PickedPlace | null>(null);
  protected readonly route = signal<{ km: number; minutes: number } | null>(null);

  private readonly mapEl = viewChild.required<ElementRef<HTMLDivElement>>('mapEl');
  private readonly acHosts = viewChildren<ElementRef<HTMLElement>>('acHost');

  private libs?: GoogleLibs;
  private map?: google.maps.Map;
  private geocoder?: google.maps.Geocoder;
  private readonly inputs: Partial<Record<Kind, google.maps.places.PlaceAutocompleteElement>> = {};
  private readonly markers: Partial<Record<Kind, google.maps.marker.AdvancedMarkerElement>> = {};
  private polylines: google.maps.Polyline[] = [];
  private routeRequest = 0;

  constructor() {
    afterNextRender(() => this.init());
  }

  ngOnDestroy(): void {
    const w = window as unknown as { gm_authFailure?: () => void };
    delete w.gm_authFailure;
    this.polylines.forEach((p) => p.setMap(null));
  }

  private async init(): Promise<void> {
    // Google calls this global when the key is invalid or the referrer is not allowed.
    (window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () =>
      this.fail('Google Maps rejected the API key (check the key, enabled APIs and allowed websites).');
    try {
      const libs = (this.libs = await this.maps.load());
      this.map = new libs.maps.Map(this.mapEl().nativeElement, {
        center: INDIA_CENTER,
        zoom: 5,
        mapId: GOOGLE_MAPS_MAP_ID,
        clickableIcons: false,
        streetViewControl: false,
        mapTypeControl: false,
        fullscreenControl: false,
      });
      this.geocoder = new libs.geocoding.Geocoder();
      this.map.addListener('click', (e: google.maps.MapMouseEvent) => {
        if (e.latLng) this.setFromCoordinates(this.mode(), e.latLng.toJSON());
      });
      for (const { nativeElement: host } of this.acHosts()) {
        this.createAutocomplete(host.dataset['kind'] as Kind, host);
      }
      this.status.set('ready');
      const initial = this.initialPickup();
      if (initial) {
        if (this.inputs.pickup) this.inputs.pickup.value = initial.address;
        this.setPlace('pickup', initial, true);
      }
    } catch (e) {
      this.fail(`Could not load Google Maps: ${e instanceof Error ? e.message : e}`);
    }
  }

  private fail(message: string): void {
    this.status.set('error');
    this.error.set(message);
    this.failed.emit(message);
  }

  private createAutocomplete(kind: Kind, host: HTMLElement): void {
    const input = new this.libs!.places.PlaceAutocompleteElement({ includedRegionCodes: [GOOGLE_MAPS_REGION] });
    input.placeholder = kind === 'pickup' ? 'Search pickup address' : 'Search destination';
    input.addEventListener('gmp-select', async (event) => {
      try {
        const place = event.placePrediction.toPlace();
        await place.fetchFields({ fields: ['displayName', 'formattedAddress', 'location', 'addressComponents'] });
        if (!place.location) return;
        const name = place.displayName ?? '';
        const formatted = place.formattedAddress ?? name;
        const address = name && !formatted.startsWith(name) ? `${name}, ${formatted}` : formatted;
        const city = cityFrom((place.addressComponents ?? []).map((c) => ({ name: c.longText ?? '', types: c.types })));
        this.setPlace(kind, { address, point: place.location.toJSON(), city }, true);
      } catch (e) {
        this.error.set(`Could not load that place: ${e instanceof Error ? e.message : e}`);
      }
    });
    host.appendChild(input);
    this.inputs[kind] = input;
  }

  protected useMyLocation(): void {
    this.mapOpen.set(true);
    if (!navigator.geolocation) {
      this.error.set('Your browser cannot share its location.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => this.setFromCoordinates('pickup', { lat: pos.coords.latitude, lng: pos.coords.longitude }, true),
      () => this.error.set('Location permission was denied. Search or tap the map instead.'),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  /** Map tap, pin drag or GPS: look up the address of the coordinates. */
  private async setFromCoordinates(kind: Kind, point: GeoPoint, pan = false): Promise<void> {
    let address = `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`;
    let city: string | undefined;
    try {
      const { results } = await this.geocoder!.geocode({ location: point });
      if (results[0]?.formatted_address) address = results[0].formatted_address;
      city = cityFrom((results[0]?.address_components ?? []).map((c) => ({ name: c.long_name, types: c.types })));
    } catch {
      // Keep the coordinates as the address if reverse geocoding fails.
    }
    const input = this.inputs[kind];
    if (input) input.value = address;
    this.setPlace(kind, { address, point, city }, pan);
  }

  private setPlace(kind: Kind, place: PickedPlace, pan: boolean): void {
    this.error.set('');
    (kind === 'pickup' ? this.pickup : this.drop).set(place);
    this.placeMarker(kind, place.point);
    if (kind === 'pickup' && !this.drop() && !this.pickupOnly()) this.mode.set('drop');
    if (pan && !(this.pickup() && this.drop())) {
      this.map!.panTo(place.point);
      this.map!.setZoom(15);
    }
    this.updateRoute();
  }

  private placeMarker(kind: Kind, point: GeoPoint): void {
    const existing = this.markers[kind];
    if (existing) {
      existing.position = point;
      return;
    }
    const pin = new this.libs!.marker.PinElement({
      glyphText: kind === 'pickup' ? 'P' : 'D',
      background: kind === 'pickup' ? '#16a34a' : '#dc2626',
      borderColor: '#ffffff',
      glyphColor: '#ffffff',
    });
    const marker = new this.libs!.marker.AdvancedMarkerElement({
      map: this.map,
      position: point,
      gmpDraggable: true,
      title: kind === 'pickup' ? 'Pickup (drag to adjust)' : 'Drop (drag to adjust)',
      content: pin,
    });
    marker.addEventListener('gmp-dragend', () => {
      const p = toLiteral(marker.position);
      if (p) this.setFromCoordinates(kind, p);
    });
    this.markers[kind] = marker;
  }

  private async updateRoute(): Promise<void> {
    const request = ++this.routeRequest;
    this.polylines.forEach((p) => p.setMap(null));
    this.polylines = [];
    const a = this.pickup();
    const b = this.drop();
    if (!a || !b || this.pickupOnly()) {
      this.route.set(null);
      this.emit();
      return;
    }
    const bounds = new google.maps.LatLngBounds();
    bounds.extend(a.point);
    bounds.extend(b.point);
    this.map!.fitBounds(bounds, 60);

    try {
      const { routes } = await this.libs!.routes.Route.computeRoutes({
        origin: a.point,
        destination: b.point,
        travelMode: 'DRIVING',
        region: GOOGLE_MAPS_REGION,
        fields: ['distanceMeters', 'durationMillis', 'path'],
      });
      if (request !== this.routeRequest) return; // a newer request superseded this one
      const best = routes?.[0];
      if (best?.distanceMeters == null) {
        this.route.set(null);
        this.error.set('No driving route found between these two points.');
      } else {
        this.route.set({
          km: Math.round(best.distanceMeters / 100) / 10,
          minutes: Math.round((best.durationMillis ?? 0) / 60000),
        });
        this.polylines = best.createPolylines();
        this.polylines.forEach((p) => p.setMap(this.map!));
      }
    } catch (e) {
      if (request !== this.routeRequest) return;
      this.route.set(null);
      this.error.set(`Could not calculate the route: ${e instanceof Error ? e.message : e}`);
    }
    this.emit();
  }

  private emit(): void {
    const r = this.route();
    this.changed.emit({
      pickup: this.pickup(),
      drop: this.drop(),
      distanceKm: r?.km ?? null,
      durationMin: r?.minutes ?? null,
    });
  }

  protected duration(minutes: number): string {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return h ? `${h} h ${m} min` : `${m} min`;
  }
}

/** Picks the city / town name from Google address components. */
function cityFrom(components: { name: string; types: string[] }[]): string | undefined {
  for (const type of ['locality', 'postal_town', 'administrative_area_level_3', 'administrative_area_level_2']) {
    const match = components.find((c) => c.types.includes(type));
    if (match?.name) return match.name;
  }
  return undefined;
}

function toLiteral(
  pos: google.maps.LatLng | google.maps.LatLngLiteral | google.maps.LatLngAltitudeLiteral | null | undefined,
): GeoPoint | null {
  if (!pos) return null;
  if (pos instanceof google.maps.LatLng) return pos.toJSON();
  return { lat: pos.lat, lng: pos.lng };
}
