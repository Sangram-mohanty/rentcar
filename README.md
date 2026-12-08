# RentCar

A web app for renting a car with a driver. It has three kinds of users:

- **Customers** register with their PAN card, search for free cars and book them.
- **Car owners** register with their PAN card, list their cars and see their earnings.
- **Admin** verifies PAN cards, approves cars, manages drivers and runs each trip (assign driver → start → complete).

| Folder    | What it is                                                   |
| --------- | ------------------------------------------------------------ |
| `client/` | Angular 22 frontend                                          |
| `server/` | NestJS 12 microservices (API gateway + 4 services), MongoDB  |

## Pricing

All amounts are in INR and can be changed in `server/.env`.

| Rule                 | Default | How it's applied                                                                 |
| -------------------- | ------- | -------------------------------------------------------------------------------- |
| Customer rate        | ₹16/km  | Charged on actual km (end odometer − start odometer)                             |
| Owner rate           | ₹13/km  | Paid to the car owner. The ₹3/km difference is the platform's margin             |
| Detention (late)     | ₹2,000  | For **every full 2 hours** past the scheduled return. Under 2h = ₹0, 2h–3h59 = ₹2,000, 4h–5h59 = ₹4,000 |
| Night stay           | ₹1,000  | Per night, counted as each midnight (IST) the trip passes                        |

The customer sees an estimate when booking (estimated km + nights). The final bill is made when the admin completes the trip. Night-stay and detention charges are counted as platform earnings; owners earn ₹13 × km.
The rules live in [server/libs/common/src/pricing.ts](server/libs/common/src/pricing.ts) and are covered by unit tests.

## Architecture

```
 Angular client (:4500)
        │  HTTP + JWT
        ▼
 API gateway (:3300/api)  ── validation, auth, roles
        │  TCP (NestJS microservices)
        ├── auth-service    (:4301)  users, login, PAN status     → db rentcar_auth
        ├── car-service     (:4302)  owners' cars, approval       → db rentcar_cars
        ├── driver-service  (:4303)  drivers (admin only)         → db rentcar_drivers
        └── booking-service (:4304)  bookings, pricing, billing   → db rentcar_bookings
                                     (calls auth, car and driver services)
```

## PAN validation

- The format is checked on both client and server: `ABCPE1234F` (5 letters, 4 digits, 1 letter; the 4th letter is the holder type).
- Each PAN can be registered only once.
- New accounts start as **pending**. The admin verifies or rejects the PAN on the *Users & PAN* page. Customers can't book until their PAN is verified.
- No document upload or government KYC check yet (see "Next steps").

## Booking flow

1. Customer searches by city and dates. Only approved cars that the owner hasn't paused and that are free for the whole slot are shown.
2. Customer books → status **pending**. Overlapping bookings for the same car are refused.
3. Admin assigns an active driver (license valid, no other trip at that time) → **confirmed**.
4. Admin starts the trip with the odometer reading → **ongoing**.
5. Admin completes the trip with the end odometer and actual return time → **completed**, and the bill is generated.

Customers can cancel while a booking is pending or confirmed. The admin can cancel anything that isn't completed.

## Running locally

Requirements: Node.js 22+, Docker (for MongoDB) or your own MongoDB.

```bash
# 1. MongoDB (runs on port 27037 so it won't clash with other local Mongo instances)
docker compose up -d

# 2. Backend: all 5 services in one terminal
cd server
cp .env.example .env      # then change JWT_SECRET and ADMIN_PASSWORD
npm install
npm run dev               # or: npm start (no file watching)

# 3. Frontend, in another terminal
cd client
npm install
npm start                 # http://localhost:4500
```

The first start creates the admin account from `ADMIN_EMAIL` / `ADMIN_PASSWORD` (default `admin@rentcar.local` / `Admin@123`). **Change the password in `.env` before deploying.**

Tests: `cd server && npm test`

## Google Maps (pickup & drop)

On the booking page customers can search an address, tap the map, drag the pins or use their current location.
The driving distance between pickup and drop fills in the estimated km (tick "Round trip" to double it).
Coordinates are saved with the booking, and every booking list has a **🗺️ Directions** link that opens Google Maps for the driver.

To turn it on:

1. In [Google Cloud Console](https://console.cloud.google.com/), create a project with billing enabled.
2. Enable **Maps JavaScript API**, **Places API (New)**, **Routes API** and **Geocoding API**.
3. Create an API key and restrict it to **HTTP referrers** (e.g. `http://localhost:4500/*` and your real domain) and to those four APIs.
4. Put the key in [client/src/app/core/config.ts](client/src/app/core/config.ts) as `GOOGLE_MAPS_API_KEY`.
   For production, also create a Map ID in Google Cloud and set `GOOGLE_MAPS_MAP_ID` (the default `DEMO_MAP_ID` is for development).

Without a key, or if the key is rejected, the booking page falls back to plain text address fields. The Directions links work either way.

## Main API endpoints

| Method | Path                                   | Who      |
| ------ | -------------------------------------- | -------- |
| POST   | `/api/auth/register`, `/api/auth/login`| anyone   |
| GET    | `/api/cars/available?startTime&endTime&city&minSeats` | anyone |
| POST   | `/api/pricing/estimate`                | anyone   |
| POST   | `/api/bookings`                        | customer |
| GET    | `/api/bookings`                        | customer (own) / owner (their cars) |
| PATCH  | `/api/bookings/:id/cancel`             | customer / admin |
| GET/POST/PATCH | `/api/owner/cars`              | owner    |
| GET    | `/api/admin/stats`                     | admin    |
| GET/PATCH | `/api/admin/users`, `/:id/pan`, `/:id/active` | admin |
| GET/PATCH | `/api/admin/cars`, `/:id/status`    | admin    |
| CRUD   | `/api/admin/drivers`                   | admin    |
| GET/PATCH | `/api/admin/bookings`, `/:id/assign-driver`, `/:id/start`, `/:id/complete` | admin |

## Next steps (not built yet)

- PAN card photo upload and an automated KYC/PAN API check
- Online payments (e.g. Razorpay) and owner payouts
- SMS/email notifications
- Car photo upload (currently a photo URL)
- A message broker (RabbitMQ/Kafka) instead of direct TCP between services, and Dockerfiles for each service
