# 👟 Sneaker Drop — Backend

Node.js + Express backend for the Limited Edition Sneaker Drop system. Handles real-time inventory, atomic reservations, and drop scheduling.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js |
| Framework | Express |
| Database | PostgreSQL |
| ORM | Prisma |
| Real-time | Socket.io |
| Auth | JWT + bcryptjs |

---

## Project Structure

```
server/
├── prisma/
│   ├── schema.prisma              # Database schema
│   └── migrations/                # Auto-generated migration files
│       └── 20240101000000_init/
│           └── migration.sql
├── src/
│   ├── controllers/               # Request/response logic
│   │   ├── auth.controller.js
│   │   ├── drop.controller.js
│   │   ├── reservation.controller.js
│   │   └── purchase.controller.js
│   ├── services/                  # Business logic + Prisma queries
│   │   ├── auth.service.js
│   │   ├── drop.service.js
│   │   ├── dropScheduler.js       # Drop activation/ending scheduler
│   │   ├── expiryScheduler.js     # Reservation expiry scheduler
│   │   ├── reservation.service.js
│   │   └── purchase.service.js
│   ├── routes/                    # Express route definitions
│   │   ├── auth.routes.js
│   │   ├── drop.routes.js
│   │   ├── reservation.routes.js
│   │   └── purchase.routes.js
│   ├── middlewares/
│   │   └── authenticate.js        # JWT middleware
│   ├── prisma/
│   │   └── client.js              # Prisma client singleton
│   ├── app.js                     # Express app setup
│   ├── socket.js                  # Socket.io singleton
│   └── server.js                  # HTTP server entry point
├── .env.example
└── package.json
```

---

## Getting Started

### Prerequisites

- Node.js v18+
- PostgreSQL running locally
- npm

---

### 1. Install Dependencies

```bash
cd server
npm install
```

---

### 2. Environment Variables

Create a `.env` file in the `server` directory:

```env
DATABASE_URL="postgresql://your_user:your_password@localhost:5432/sneaker_drop"
JWT_SECRET="your_super_secret_jwt_key"
PORT=8000
```

Replace `your_user` and `your_password` with your PostgreSQL credentials.

---

### 3. Database Setup

First create the database in PostgreSQL:

```bash
psql -U postgres
```

```sql
CREATE DATABASE sneaker_drop;
\q
```

---

### 4. Run Prisma Migrations

The migration files are already included in the project under `prisma/migrations/`. You do **not** need to create them — just apply them:

```bash
npx prisma migrate deploy
```

This will apply all existing migrations and create the following tables in your database:

| Table | Description |
|---|---|
| `users` | Registered users |
| `drops` | Merch drop events |
| `reservations` | Active/expired/completed reservations |
| `purchases` | Completed purchases |

And the following enums:

| Enum | Values |
|---|---|
| `drop_status` | `SCHEDULED`, `ACTIVE`, `ENDED` |
| `reservation_status` | `ACTIVE`, `COMPLETED`, `EXPIRED` |

> **Note:** Use `prisma migrate deploy` (not `prisma migrate dev`) when applying existing migrations. `migrate dev` is for creating new migrations during development.

---

### 5. Generate Prisma Client

```bash
npx prisma generate
```

---

### 6. Start the Server

```bash
npm run dev
```

Server runs at `http://localhost:8000`

To verify the server is running:

```
GET http://localhost:8000/api/health
```

Expected response:
```json
{ "success": true, "message": "Server is healthy!" }
```

---

### Optional — View Database in Browser

```bash
npx prisma studio
```

Opens a visual database browser at `http://localhost:5555`

---

## API Endpoints

---

### Auth

#### `POST /api/auth/register`
Register a new user. Returns a JWT token immediately.

**Request Body:**
```json
{
  "username": "sneakerhead99",
  "email": "test@test.com",
  "password": "password123"
}
```

**Response `201`:**
```json
{
  "success": true,
  "message": "User registered successfully.",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": "uuid",
      "username": "sneakerhead99",
      "email": "test@test.com",
      "createdAt": "2026-03-01T10:00:00.000Z"
    }
  }
}
```

---

#### `POST /api/auth/login`
Login with email and password.

**Request Body:**
```json
{
  "email": "test@test.com",
  "password": "password123"
}
```

**Response `200`:**
```json
{
  "success": true,
  "message": "Login successful.",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": "uuid",
      "username": "sneakerhead99",
      "email": "test@test.com"
    }
  }
}
```

---

### Drops

#### `GET /api/drops`
Get all active drops with top 3 recent purchasers. No auth required.

**No request body.**

**Response `200`:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "name": "Air Jordan 1 - Chicago",
      "description": "The iconic Air Jordan 1 in the classic Chicago colorway.",
      "price": "180.00",
      "totalStock": 10,
      "availableStock": 8,
      "imageUrl": "https://example.com/aj1-chicago.png",
      "startsAt": "2026-03-01T10:00:00.000Z",
      "endsAt": "2026-03-15T18:00:00.000Z",
      "status": "ACTIVE",
      "createdAt": "2026-03-01T09:00:00.000Z",
      "recentPurchasers": ["jordan23", "kicks4eva"]
    }
  ]
}
```

---

#### `POST /api/drops`
Create a new merch drop. `startsAt` and `endsAt` cannot exceed 24 days from now.

**Request Body:**
```json
{
  "name": "Air Jordan 1 - Chicago",
  "description": "The iconic Air Jordan 1 in the classic Chicago colorway.",
  "price": 180.00,
  "totalStock": 10,
  "imageUrl": "https://example.com/aj1-chicago.png",
  "startsAt": "2026-03-05T10:00:00.000Z",
  "endsAt": "2026-03-15T18:00:00.000Z"
}
```

> `description`, `imageUrl`, and `endsAt` are optional.

**Response `201`:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "name": "Air Jordan 1 - Chicago",
    "description": "The iconic Air Jordan 1 in the classic Chicago colorway.",
    "price": "180.00",
    "totalStock": 10,
    "availableStock": 10,
    "imageUrl": "https://example.com/aj1-chicago.png",
    "startsAt": "2026-03-05T10:00:00.000Z",
    "endsAt": "2026-03-15T18:00:00.000Z",
    "status": "SCHEDULED",
    "createdAt": "2026-03-01T09:00:00.000Z"
  }
}
```

---

#### `PATCH /api/drops/:id/activate`
Manually activate a scheduled drop before its `startsAt`. Fails if drop is already `ACTIVE` or `ENDED`.

**No request body.**

**Response `200`:**
```json
{
  "success": true,
  "message": "Drop activated successfully.",
  "data": {
    "id": "uuid",
    "name": "Air Jordan 1 - Chicago",
    "status": "ACTIVE",
    ...
  }
}
```

---

#### `PATCH /api/drops/:id/end`
Manually end an active drop. Fails if there are active reservations on the drop.

**No request body.**

**Response `200`:**
```json
{
  "success": true,
  "message": "Drop ended successfully."
}
```

**Response `409` — Active reservations exist:**
```json
{
  "success": false,
  "message": "Cannot end drop while there are active reservations. Wait for them to expire or complete."
}
```

---

#### `PATCH /api/drops/:id/stock`
Update total stock. Recalculates available stock automatically. Cannot be used on `ENDED` drops.

**Request Body:**
```json
{
  "totalStock": 20
}
```

**Response `200`:**
```json
{
  "success": true,
  "message": "Stock updated successfully.",
  "data": {
    "id": "uuid",
    "name": "Air Jordan 1 - Chicago",
    "totalStock": 20,
    "availableStock": 18,
    ...
  }
}
```

---

### Reservations

> All reservation endpoints require `Authorization: Bearer <token>` header.

#### `POST /api/reservations`
Reserve a drop. Atomically decrements stock. Reservation expires in 60 seconds.

**Request Body:**
```json
{
  "dropId": "uuid"
}
```

**Response `201`:**
```json
{
  "success": true,
  "message": "Item reserved successfully. You have 60 seconds to complete your purchase.",
  "data": {
    "reservationId": "uuid",
    "dropId": "uuid",
    "expiresAt": "2026-03-01T10:01:00.000Z",
    "drop": {
      "id": "uuid",
      "name": "Air Jordan 1 - Chicago",
      "price": "180.00",
      "availableStock": 7
    }
  }
}
```

---

#### `GET /api/reservations/active`
Get the current user's active reservation with seconds remaining.

**No request body.**

**Response `200` — Active reservation found:**
```json
{
  "success": true,
  "data": {
    "reservationId": "uuid",
    "dropId": "uuid",
    "status": "ACTIVE",
    "reservedAt": "2026-03-01T10:00:00.000Z",
    "expiresAt": "2026-03-01T10:01:00.000Z",
    "secondsRemaining": 45,
    "drop": {
      "id": "uuid",
      "name": "Air Jordan 1 - Chicago",
      "price": "180.00",
      "imageUrl": "https://example.com/aj1-chicago.png"
    }
  }
}
```

**Response `200` — No active reservation:**
```json
{
  "success": true,
  "message": "No active reservation found.",
  "data": null
}
```

---

#### `DELETE /api/reservations/:dropId`
Cancel an active reservation. Returns stock back to the drop.

**No request body.**

**Response `200`:**
```json
{
  "success": true,
  "message": "Reservation cancelled successfully.",
  "data": {
    "id": "uuid",
    "status": "EXPIRED",
    ...
  }
}
```

---

### Purchases

> Requires `Authorization: Bearer <token>` header.

#### `POST /api/purchases`
Complete a purchase. User must have an active non-expired reservation for the drop.

**Request Body:**
```json
{
  "dropId": "uuid"
}
```

**Response `201`:**
```json
{
  "success": true,
  "message": "Purchase completed successfully.",
  "data": {
    "purchaseId": "uuid",
    "dropId": "uuid",
    "pricePaid": "180.00",
    "purchasedAt": "2026-03-01T10:00:45.000Z",
    "drop": {
      "id": "uuid",
      "name": "Air Jordan 1 - Chicago",
      "price": "180.00"
    },
    "purchasedBy": "sneakerhead99"
  }
}
```

**Response `404` — No active reservation:**
```json
{
  "success": false,
  "message": "No active reservation found for this drop. Please reserve the item first."
}
```

**Response `400` — Reservation expired:**
```json
{
  "success": false,
  "message": "Your reservation has expired. Please reserve the item again."
}
```

---

## WebSocket Events

| Event | Direction | Description |
|---|---|---|
| `drop:activated` | Server → Client | Drop went live |
| `drop:ended` | Server → Client | Drop ended |
| `stock:updated` | Server → Client | Stock count changed |
| `feed:updated` | Server → Client | Top 3 purchasers updated |
| `reservation:expired` | Server → Client | Reservation expired |

---

## Architecture Decisions

### 60-Second Reservation Expiry

When a user reserves an item, a precise `setTimeout` is scheduled for **exactly** when the reservation expires:

```js
const delay = new Date(reservation.expiresAt) - new Date();
setTimeout(() => expireSingleReservation(reservation.id, reservation.dropId), delay);
```

When it fires:
1. Checks reservation is still `ACTIVE` (user may have purchased before timer fired)
2. Runs a DB transaction — marks reservation `EXPIRED` + increments `availableStock` by 1
3. Emits `stock:updated` and `reservation:expired` to all clients instantly

This was chosen over polling (e.g. every 10 seconds) because it fires at the **exact millisecond** — keeping the frontend countdown and backend stock update perfectly in sync.

**On server restart:** `rescheduleOnStartup()` re-schedules timeouts for all still-active reservations. Reservations that expired during downtime are expired immediately.

---

### Drop Scheduling

When a drop is created, `setTimeout` timers are scheduled for `startsAt` and `endsAt`. On server restart, `rescheduleDropsOnStartup()` handles all missed scenarios:

| Case | Condition | Action |
|---|---|---|
| 1 | `SCHEDULED`, `startsAt` future | Schedule activation |
| 2 | `SCHEDULED`, `startsAt` passed, `endsAt` future | Activate now + schedule ending |
| 3 | `SCHEDULED`, both passed during downtime | Skip to `ENDED` directly |
| 4 | `ACTIVE`, `endsAt` future | Schedule ending |
| 5 | `ACTIVE`, `endsAt` passed | End immediately |

> **Constraint:** `startsAt` and `endsAt` cannot be more than **24 days** in the future due to Node.js `setTimeout` 32-bit integer limit (~24.8 days max).

---

### Oversell Prevention

The reservation uses a single **atomic SQL operation** to prevent multiple users from claiming the last item simultaneously:

```sql
UPDATE drops
SET available_stock = available_stock - 1
WHERE id = $dropId
AND available_stock > 0
```

PostgreSQL places an exclusive row-level lock on the drop row. The stock check and decrement happen as one indivisible unit. If 100 users hit Reserve simultaneously, only the first one with available stock succeeds — the rest get 0 affected rows and receive an `OUT_OF_STOCK` error.

---

## Key Constraints

- One active reservation per user at a time across all drops
- Reservations expire after 60 seconds
- A drop cannot be manually ended if it has active reservations
- `startsAt` and `endsAt` max 24 days in the future
- Stock updates not allowed on `ENDED` drops