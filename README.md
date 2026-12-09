# Crumbly

Crumbly is an open-source campus food delivery prototype built for hostel communities, neighbourhood restaurants, and student-led last-100-metre delivery. It combines a responsive React experience with an Express API, deterministic group ordering, pooled hostel delivery, security-desk custody, runner credits, and safe fallback data for local demos.

> Crumbly uses original branding, UI, sample content, and demo data. It is an independent project and is not affiliated with any food-delivery company.

## Highlights

- Restaurant discovery, search, menus, cart, checkout, coupons, offers, orders, profiles, favourites, and reorder flows.
- AI-assisted group-order UX backed by deterministic server-side dietary, budget, packaging, tax, and per-person split calculations.
- Hostel FlexDrop pools with 15-minute batching, pooled delivery, lecture-break slots, and mess-skip dinner slots.
- Student runner relay with eligibility checks, tamper-seal handoff confirmation, recipient Delivery OTPs, and idempotent runner credits.
- Security Guard Custody fallback when a hostel pool is unavailable, including a collection OTP and deterministic rack assignment.
- Exam Night Survival failover from Food MCP to Instamart MCP for under-₹299 essentials bundles.
- Judge/Ops telemetry showing MCP traces, degraded fallback mode, latency, and unit economics.
- Optional MongoDB, Razorpay, Cloudinary, Google Maps, Socket.IO, and live MCP integrations.
- Safe local simulation mode when external credentials are missing, expired, or rate-limited.

## Project structure

```text
.
├── backend/
│   ├── .env.example          # Backend environment template
│   ├── data/                 # Simulation fixtures and campus seed data
│   ├── scripts/              # Local backend development helpers
│   ├── src/
│   │   ├── config/           # Database configuration
│   │   ├── controllers/      # Reserved controller layer
│   │   ├── lib/              # Billing, MCP, pooling, relay, and domain logic
│   │   ├── middleware/       # Authentication and request middleware
│   │   ├── models/           # Mongoose schemas
│   │   ├── routes/           # Express API route handlers
│   │   ├── utils/            # Validation and seed helpers
│   │   └── server.js         # Express + Socket.IO server entry point
│   └── test/                 # Node test runner coverage
├── frontend/
│   ├── .env.example          # Frontend environment template
│   ├── src/
│   │   ├── components/       # Reusable UI and campus feature surfaces
│   │   ├── context/          # Store and telemetry state
│   │   ├── data/             # Frontend catalogue data
│   │   ├── pages/             # Route-level views
│   │   └── services/          # API client and browser integrations
│   ├── index.html
│   ├── tailwind.config.js
│   └── vite.config.js
├── LICENSE
├── package.json              # Workspace convenience scripts
└── README.md
```

## Prerequisites

- Node.js 18 or newer
- npm 9 or newer
- MongoDB is optional; the backend uses in-memory fallback data when `MONGODB_URI` is not available.

## Quick start

Clone the repository and install both application packages:

```bash
git clone https://github.com/nick2726/Swiggy.git
cd Swiggy
npm install --prefix backend
npm install --prefix frontend
```

Create local environment files:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

On Windows PowerShell, use:

```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```

Start the API and frontend in separate terminals:

```bash
npm run dev
npm run dev:frontend
```

Open [http://localhost:5173](http://localhost:5173). The Vite development server proxies `/api` and `/socket.io` to the backend at `http://localhost:4000`.

## Useful commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Express backend in development mode |
| `npm run dev:frontend` | Start the Vite frontend |
| `npm run build` | Build the frontend for production |
| `npm test` | Run the backend test suite |
| `npm start` | Start the backend without the development helper |
| `npm --prefix frontend run preview` | Preview the built frontend locally |

## Configuration

### Backend

Copy `backend/.env.example` to `backend/.env` and set only the integrations you need:

| Variable | Purpose | Default / notes |
| --- | --- | --- |
| `PORT` | Express API port | `4000` |
| `CLIENT_URL` | Allowed frontend origin | `http://localhost:5173` |
| `MONGODB_URI` | MongoDB connection string | In-memory mode when absent |
| `JWT_SECRET` | JWT signing secret | Replace in any shared environment |
| `SWIGGY_AUTH_TOKEN` | Optional Food/Instamart MCP token | Fixture mode when absent or unavailable |
| `EXECUTE_LIVE_COD_ORDER` | Enables live COD placement | Must remain `false` unless explicitly configured |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | Razorpay payments | Optional |
| `LLM_API_KEY` | Optional LLM provider key placeholder | Reserved in `backend/.env.example` |
| `GOOGLE_MAPS_API_KEY` | Location/geocoding integration placeholder | Optional; manual location fallback remains available |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | Media upload placeholders | Optional |

### Frontend

Copy `frontend/.env.example` to `frontend/.env`:

| Variable | Purpose |
| --- | --- |
| `VITE_API_URL` | API base path; use `/api` for the Vite proxy |
| `VITE_SOCKET_URL` | Optional Socket.IO URL; blank uses the current origin |

Never commit `.env` files, API keys, access tokens, database credentials, or payment secrets. The repository ignores local environment files while keeping both `.env.example` files tracked.

## API overview

The backend exposes the following route groups under `/api`:

- `GET /api/health` — API health check (`ok`, `service`, `time`).
- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout` — authentication.
- `GET /api/restaurants`, `GET /api/restaurants/:id` — restaurant discovery and details.
- `GET /api/restaurants/campus` — open campus restaurants resolved through the Food MCP abstraction.
- `GET /api/foods`, `GET /api/foods/:id` — food search and item lookup.
- `GET /api/cart`, `POST /api/cart`, `PUT /api/cart/:foodId`, `DELETE /api/cart` — cart operations.
- `POST /api/orders`, `GET /api/orders`, `GET /api/orders/:id`, `PUT /api/orders/:id/status` — order lifecycle.
- `POST /api/payments/create-order`, `POST /api/payments/verify` — payment integration endpoints.
- `GET /api/coupons`, `POST /api/coupons/validate` — coupon discovery and validation.
- `GET /api/admin/overview`, `GET /api/admin/orders` — admin metrics and order overview.
- `POST /api/group-plan` — deterministic group meal planning.
- `GET /api/flexdrop`, `POST /api/flexdrop` — hostel pool state and participation.
- `POST /api/confirm` — explicit checkout confirmation and deterministic billing.
- `GET /api/relay`, `POST /api/relay` — runner relay and security custody actions.
- `POST /api/exam-survival` — Food-to-Instamart late-night failover.

All Food and Instamart MCP requests are made by the backend. The React client never calls an MCP endpoint directly.

## Safety and demo behavior

Crumbly is designed to be safe to run locally:

- The checkout confirmation route requires the exact `EXPLICIT_USER_CONFIRM` confirmation literal.
- Live COD order placement is disabled unless `EXECUTE_LIVE_COD_ORDER=true` is explicitly enabled.
- Deterministic billing is performed on the server; totals are not delegated to an LLM.
- The primary hostel address is resolved before downstream MCP calls and its `addressId` is reused.
- Missing, expired, or rate-limited MCP credentials automatically switch to realistic fixture data with degraded telemetry.
- Runner credits and security collection are idempotent to prevent duplicate payouts or duplicate collection state changes.

## Testing

Run the backend tests:

```bash
npm test
```

Build the frontend:

```bash
npm run build
```

The test suite covers campus restaurant fallback behavior, deterministic group planning, pool participation, runner relay verification, security custody collection, and idempotency safeguards.

## Production deployment

1. Install production dependencies and build the static frontend bundle:

   ```bash
   npm install --prefix backend --omit=dev
   npm install --prefix frontend
   npm run build
   ```

2. Configure backend environment variables in your host (or `backend/.env`):
   - Set a strong random `JWT_SECRET`.
   - Set `CLIENT_URL` to your deployed frontend origin (for CORS and Socket.IO).
   - Set `MONGODB_URI` if using persistent MongoDB storage.
   - Keep `EXECUTE_LIVE_COD_ORDER=false` unless live COD placement is intentionally enabled.
3. Start the backend API with `npm start` (`node src/server.js` inside `backend/`).
4. Serve `frontend/dist/` from a static host or reverse proxy (such as Nginx, Vercel, or Cloudflare Pages) and proxy `/api` and `/socket.io` requests to the backend service (or set `VITE_API_URL` and `VITE_SOCKET_URL` at build time if hosting the API on a separate domain).

## Contributing

Contributions are welcome. Before opening a pull request:

1. Create a focused branch from the default branch.
2. Keep new code in JavaScript or JSX to match the project.
3. Do not commit credentials, generated `dist/` output, or `node_modules/`.
4. Run `npm test` and `npm run build`.
5. Explain user-visible changes and any new environment variables in the pull request.
6. Preserve the server-only MCP boundary and the explicit checkout confirmation gate.

For larger changes, open an issue first with the problem, proposed approach, and testing plan.

## License

This project is released under the [MIT License](LICENSE).

## Acknowledgements

Crumbly uses open-source software including React, Vite, Express, MongoDB/Mongoose, Socket.IO, Razorpay's Node SDK, Lucide React, and other dependencies listed in the package manifests.
