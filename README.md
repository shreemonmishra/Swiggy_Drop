# Swiggy Drop (Crumbly) — Campus & Neighbourhood Food Delivery Platform

A full-stack food delivery and campus hostel-pooling platform built with **React**, **Vite**, **Node.js**, **Express**, **Socket.IO**, and **MongoDB** (with automatic in-memory demo data fallback).

---

## Key Features

- **Storefront & Discovery:** Swiggy-inspired hero, food categories, restaurant discovery, search, veg-only filtering, offers, and persistent cart/orders for authenticated users.
- **Craving-to-Cart AI & Study-Squad Combos (`/craving-ai`):** Natural-language squad craving & budget solver assembling cross-vertical **Food + Instamart + Dineout** bundles via Swiggy MCP (`POST /api/ai-combo/generate`) with deterministic fallback.
- **Mess-Skip & Pocket-Money Ledger (`/mess-ledger`):** One-click *"Skipping Mess Tonight"* trade-in minting `+₹65` Swiggy Campus Credits, roommate split-tabs ledger (`To Receive` / `To Pay`), and one-tap checkout credit redemption.
- **Hostel Drops & Splits (`/hostel-splits`):** AI Group Order planner, Hostel FlexDrop (₹0 gate batching), Hostel Relay (₹50 runner bounty), and Exam Night Survival kits.
- **Dual-Role Pool Hub (`/pool-hub`):** Switch between **At the Door (Picker View)** and **Workspace Delivery View**, claim door pickups, and manage 2–3 order pools.
- **IST-Synchronized Live Tracking & Pool Mate Handoff (`/orders/:id` & `/orders/:id/pool-handoff`):** Rapid `Asia/Kolkata` (IST) countdown (`5 mins → 1 min`), Socket.IO live updates, Rider Handover Master OTP (`4829`), per-mate QR/OTP verification, and **+₹25 Swiggy Cash** token reward.

---

## Project Structure

```text
Swiggy_Drop/
├── package.json              # Root scripts (dev, dev:frontend, build, test)
├── README.md
├── backend/
│   ├── package.json
│   ├── src/
│   │   ├── config/           # Database connection (MongoDB + in-memory fallback)
│   │   ├── lib/              # MCP client, budget solver, batch & relay engines
│   │   ├── middleware/       # JWT auth & role guards
│   │   ├── routes/           # auth, restaurants, foods, cart, orders, pool, aiCombo, flexdrop, relay, etc.
│   │   ├── utils/            # Seed data & validation helpers
│   │   └── server.js         # Express + Socket.IO entrypoint (port 4000)
│   └── test/                 # Node test runner suite (campus.test.js)
└── frontend/
    ├── package.json
    ├── vite.config.js        # Vite dev server (port 5173) + /api & /socket.io proxy
    └── src/
        ├── components/       # Header, CampusHub, CravingToCartAI, MessSkipLedgerCard, CartDrawer, etc.
        ├── context/          # StoreContext & OpsTelemetryContext
        ├── pages/            # Home, Restaurants, Checkout, TrackOrder, PoolHub, PoolOrderHandoff, etc.
        ├── services/         # API client
        └── styles.css        # Responsive design system
```

---

## Getting Started

### 1. Install Dependencies

```bash
npm --prefix backend install
npm --prefix frontend install
```

### 2. Run in Development

Open two terminals in the repository root:

**Backend (`http://localhost:4000`):**
```bash
npm run dev
```

**Frontend (`http://localhost:5173`):**
```bash
npm run dev:frontend
```

### 3. Build & Test

```bash
npm test          # Runs backend test suite (backend/test/campus.test.js)
npm run build     # Builds frontend production bundle into frontend/dist
```

---

## Core API Endpoints

- **Auth:** `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- **Discovery:** `GET /api/restaurants`, `GET /api/foods`, `GET /api/coupons`
- **Orders & Pool Handoff:** `POST /api/orders`, `GET /api/orders`, `GET /api/orders/:id`, `POST /api/orders/:id/rider-handover`, `POST /api/orders/:id/pool-handoff/complete`
- **Pools & Campus:** `GET /api/pools`, `POST /api/pools/join-or-create`, `POST /api/pools/:poolId/claim-picker`, `POST /api/ai-combo/generate`, `GET/POST /api/flexdrop`, `GET/POST /api/relay`, `POST /api/exam-survival`
