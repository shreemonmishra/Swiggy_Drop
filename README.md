# Swiggy Drop — Campus Pool & Guard Custody

Swiggy Drop is a full-stack campus food-delivery prototype for the last 100 metres between a delivery gate and a hostel room. It reduces rider dwell at campus gates by batching nearby orders into a 15-minute Hostel Pool, lets an eligible student runner deliver sealed neighbour bags, and provides a secure security-guard handover when no pool is available.

The prototype uses clean JavaScript only: React/Vite on the frontend and Node.js/Express/Socket.IO on the backend. MongoDB is optional; the backend has deterministic in-memory fallback data for offline demos.

## Problem statement

Campus deliveries have a predictable operational failure mode: riders spend time locating rooms, waiting at hostel gates, and repeating the same last-100-metre trip for several nearby students. Students also need a reliable fallback after the pool window closes or when a runner is unavailable.

Swiggy Drop addresses this with one unified delivery state:

- **Hostel Pool:** a 15-minute, hostel-scoped batch with ₹0 pooled delivery.
- **Student runner relay:** a verified `@college.edu` runner claims sealed bags, validates a handoff, and receives an idempotent `+₹25 Swiggy Cash` bounty after the recipient OTP is verified.
- **Guard custody:** when no pool is open, the order is sealed and placed at `Main Gate #2 • Rack B-2` with a four-digit collection OTP.
- **INV-2 confirmation:** the backend rejects unconfirmed campus orders with HTTP `403` unless `userConfirmed` equals `EXPLICIT_USER_CONFIRM`.

## Campus unit economics

Every campus checkout is calculated as an all-in bill:

```text
items subtotal
+ ₹15 packaging
+ ₹6 platform fee
+ estimated GST (5% of items)
+ delivery fee (₹0 for an open Hostel Pool, otherwise the configured custody route)
- optional Mess-Skip Campus Credits
= total payable
```

Food MCP plans and confirmation requests are capped at **₹1,000**. The Judge/Ops View surfaces the target operating impact:

- `+₹94/order Margin`
- `14m Dwell Saved`
- `4.2x AOV`

These are demo telemetry KPIs, while route responses also carry trace and unit-economics metadata.

## MCP architecture

`backend/src/lib/mcp-client.js` is the single MCP gateway. It supports three Swiggy MCP domains:

- **Food MCP:** `https://mcp.swiggy.com/food`
  - restaurant/address resolution, cart updates, food status, and optional COD order placement.
- **Instamart MCP:** `https://mcp.swiggy.com/im`
  - Exam Night Survival failover when food delivery is unavailable or late.
- **Dineout MCP:** `https://mcp.swiggy.com/dineout`
  - `search_restaurants_dineout` and `get_available_slots` for campus-area group deals.

Without `SWIGGY_AUTH_TOKEN`, calls use deterministic local fixtures and are visibly returned as `degraded: true`. With a valid token, the same client can call the live MCP servers. Live food order placement remains disabled unless `EXECUTE_LIVE_COD_ORDER=true` is explicitly set.

## Unified Pool & Guard state machine

`backend/src/lib/pool-relay-engine.js` is the only source of truth for pool, relay, runner wallet, and guard custody state. The deleted legacy batch and relay engines must not be reintroduced.

```text
OPEN_POOL (15-minute window)
  ├─ join / add participant
  ├─ ₹0 delivery, participant count, per-person split
  └─ close → pooled relay / gate handoff

NO_OPEN_POOL
  └─ SECURITY_GUARD → AT_GATE_WITH_SECURITY_GUARD
       ├─ Main Gate #2 • Rack B-2
       ├─ four-digit collection OTP
       └─ verified collection → COLLECTED

POOLED_RELAY
  └─ eligible student runner
       ├─ claim sealed bags
       ├─ verify gate handoff
       ├─ verify recipient doorstep OTP
       └─ +₹25 Swiggy Cash (idempotent ledger payout)
```

Curfew and gate-lockout behavior are intentionally not part of this state machine.

## Important routes

- `GET /api/pool` and `GET /api/pools` — live Hostel Pool state.
- `POST /api/pool/join-or-create` — join the current pool or create the next pool.
- `POST /api/pools/:poolId/claim-picker` — claim a pool pickup role.
- `GET /api/dineout` — Dineout deals, available slots, MCP traces, and degraded status.
- `GET/POST /api/flexdrop` — compatibility route backed by the unified engine.
- `GET/POST /api/relay` — runner opportunities, doorstep OTP verification, neighbour reward, and guard collection.
- `POST /api/confirm` — INV-2-gated all-in campus confirmation.
- `POST /api/exam-survival` — Food-to-Instamart Exam Night Survival failover.
- `POST /api/ai-combo/generate` — Food + Instamart + Dineout combo planning.

## Project structure

```text
Swiggy_Drop/
├── README.md
├── backend/
│   ├── data/simulation-fixtures.json
│   ├── src/
│   │   ├── app.js                 # Express app and route registration
│   │   ├── server.js              # HTTP + Socket.IO + database entrypoint
│   │   ├── lib/
│   │   │   ├── mcp-client.js
│   │   │   ├── pool-relay-engine.js
│   │   │   ├── budget-solver.js
│   │   │   └── exam-survival.js
│   │   └── routes/
│   └── test/campus.test.js
└── frontend/
    ├── package.json
    └── src/
        ├── components/
        ├── context/
        ├── pages/
        ├── services/api.js
        └── styles.css
```

## Install, run, test, and build

From the repository root:

```bash
npm --prefix backend install
npm --prefix frontend install
```

Run the backend on port `4000`:

```bash
cd backend
npm run dev
```

Run the Vite frontend on port `5173` in a second terminal:

```bash
cd frontend
npm run dev
```

Run the backend tests:

```bash
cd backend
npm test
```

Build the frontend production bundle:

```bash
cd frontend
npm run build
```

Equivalent root scripts, when available:

```bash
npm test
npm run build
```

## Offline degraded mode and live MCP mode

### Offline mode (default)

No token is required. The MCP client uses `backend/data/simulation-fixtures.json`, returns deterministic data, and marks responses with `degraded: true`. This is the recommended mode for local evaluation and UI work.

### Live MCP mode

Set the token in the backend process environment; never hardcode it:

```bash
# PowerShell
$env:SWIGGY_AUTH_TOKEN = "<your-token>"

# macOS/Linux
export SWIGGY_AUTH_TOKEN="<your-token>"
```

Then start the backend normally. The MCP client sends the token only to the configured Swiggy MCP endpoints. For the intentionally disabled live COD placement path, additionally opt in explicitly:

```bash
# PowerShell
$env:EXECUTE_LIVE_COD_ORDER = "true"

# macOS/Linux
export EXECUTE_LIVE_COD_ORDER=true
```

Do not commit `.env` files, tokens, credentials, or generated build artifacts.
