import { Component, computed, input } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import type { PriceBreakdown } from '../core/models';

/** Coloured pill for any status value. */
@Component({
  selector: 'app-status',
  template: `<span class="badge" [class]="'badge badge-' + value()">{{ value() }}</span>`,
})
export class StatusBadge {
  readonly value = input.required<string>();
}

/** Itemised fare / bill. */
@Component({
  selector: 'app-price-breakdown',
  imports: [CurrencyPipe],
  template: `
    @let p = price();
    <table class="breakdown">
      <tr>
        <td>{{ p.km }} km × {{ p.ratePerKm | currency: 'INR' : 'symbol' : '1.0-2' }}</td>
        <td>{{ p.kmCharge | currency: 'INR' : 'symbol' : '1.0-2' }}</td>
      </tr>
      <tr>
        <td>Night stay ({{ p.nights }} {{ p.nights === 1 ? 'night' : 'nights' }})</td>
        <td>{{ p.nightStayCharge | currency: 'INR' : 'symbol' : '1.0-0' }}</td>
      </tr>
      @if (showDetention()) {
        <tr>
          <td>Detention ({{ delay() }} late)</td>
          <td>{{ p.detentionCharge | currency: 'INR' : 'symbol' : '1.0-0' }}</td>
        </tr>
      }
      <tr class="total">
        <td>{{ label() }}</td>
        <td>{{ p.total | currency: 'INR' : 'symbol' : '1.0-2' }}</td>
      </tr>
      @if (showEarnings()) {
        <tr class="muted">
          <td>Owner earning</td>
          <td>{{ p.ownerEarning | currency: 'INR' : 'symbol' : '1.0-2' }}</td>
        </tr>
        <tr class="muted">
          <td>Platform earning</td>
          <td>{{ p.platformEarning | currency: 'INR' : 'symbol' : '1.0-2' }}</td>
        </tr>
      }
    </table>
  `,
})
export class PriceBreakdownView {
  readonly price = input.required<PriceBreakdown>();
  readonly label = input('Total');
  readonly showDetention = input(true);
  readonly showEarnings = input(false);
  protected readonly delay = computed(() => {
    const m = this.price().delayMinutes;
    return `${Math.floor(m / 60)}h ${m % 60}m`;
  });
}

/** Converts a Date to the value a <input type="datetime-local"> expects. */
export function toLocalInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Converts a datetime-local value to an ISO string for the API. */
export function localInputToIso(value: string): string {
  return new Date(value).toISOString();
}
