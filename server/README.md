# RentCar server

NestJS microservices: `api-gateway` (HTTP) plus `auth-service`, `car-service`, `driver-service` and `booking-service` (TCP).
See the [root README](../README.md) for the architecture, pricing rules and how to run everything.

```bash
cp .env.example .env
npm install
npm run dev        # build + watch + run all 5 services
npm test           # unit tests (pricing, PAN validation)
```

Run a single service: `npm run build && npm run start:booking-service` (and so on).
