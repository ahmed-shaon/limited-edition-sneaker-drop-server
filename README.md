# Limited Edition Sneaker Drop Server

A backend server for managing limited-edition sneaker drops with real-time reservations, inventory management, and WebSocket-powered live updates.

## Project Overview

This server enables users to:
- **Register and authenticate** with secure password hashing
- **Browse active sneaker drops** with product information and top purchasers
- **Reserve items** for 60 seconds before they expire
- **Complete purchases** within the reservation window
- **Receive real-time updates** via WebSockets for stock changes and reservation expirations

The system automatically manages inventory, expiring reservations after 60 seconds, and returning stock to the available pool.

## Tech Stack

- **Runtime:** Node.js with ES modules
- **Framework:** Express.js
- **Database:** PostgreSQL with Prisma ORM
- **Authentication:** JWT (JSON Web Tokens) with bcryptjs password hashing
- **Real-time Communication:** Socket.IO
- **Development:** Nodemon for hot reloading
- **Adapter:** Prisma PostgreSQL adapter

### Key Dependencies

```json
{
  "@prisma/adapter-pg": "^7.4.1",
  "@prisma/client": "^7.4.1",
  "bcryptjs": "^3.0.3",
  "cors": "^2.8.6",
  "dotenv": "^17.3.1",
  "express": "^5.2.1",
  "jsonwebtoken": "^9.0.3",
  "pg": "^8.19.0",
  "socket.io": "^4.8.3"
}
```

## Project Structure

```
limited-edition-sneaker-drop-server/
├── prisma/
│   ├── schema.prisma          # Database schema definition
│   └── migrations/             # Database migration history
├── generated/
│   └── prisma/                # Auto-generated Prisma client types
├── src/
│   ├── app.js                 # Express app configuration
│   ├── server.js              # HTTP server entry point
│   ├── socket.js              # WebSocket initialization
│   ├── controllers/           # Route handlers
│   │   ├── auth.controller.js
│   │   ├── drop.controller.js
│   │   ├── reservation.controller.js
│   │   └── purchase.controller.js
│   ├── services/              # Business logic
│   │   ├── auth.service.js
│   │   ├── drop.service.js
│   │   ├── reservation.service.js
│   │   ├── purchase.service.js
│   │   └── expiryScheduler.js # Automatic reservation expiry
│   ├── routes/                # API endpoints
│   │   ├── auth.routes.js
│   │   ├── drop.routes.js
│   │   ├── reservation.routes.js
│   │   └── purchase.routes.js
│   ├── middlewares/           # Authentication & middleware
│   │   └── authenticate.js
│   ├── db/                    # Database configuration
│   │   └── db.js
│   └── jobs/                  # Background jobs
│       └── expiryJob.js
├── package.json
├── prisma.config.js
└── README.md
```

## Getting Started

### Prerequisites

- Node.js (v18 or higher recommended)
- PostgreSQL database
- Environment variables configured

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd limited-edition-sneaker-drop-server
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   Create a `.env` file in the root directory:
   ```
   DATABASE_URL=postgresql://user:password@localhost:5432/sneaker_drops
   PORT=3000
   JWT_SECRET=your_jwt_secret_key
   ```

4. **Set up the database**
   ```bash
   npx prisma migrate dev
   ```

5. **Generate Prisma client**
   ```bash
   npx prisma generate
   ```

### Running the Server

**Development mode** (with hot reloading):
```bash
npm run dev
```

**Production mode**:
```bash
npm start
```

The server will start on `http://localhost:3000` (or your configured PORT).

## API Endpoints

### Authentication

#### Register User
```http
POST /api/auth/register
Content-Type: application/json

{
  "username": "sneaker_fan",
  "email": "user@example.com",
  "password": "secure_password"
}
```

#### Login User
```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "secure_password"
}

Response: { "token": "jwt_token_here" }
```

### Drops

#### Create a Drop
```http
POST /api/drops
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Air Jordan 1",
  "description": "Retro High OG Bred",
  "price": "199.99",
  "totalStock": 100,
  "imageUrl": "https://...",
  "startsAt": "2026-03-01T10:00:00Z",
  "endsAt": "2026-03-01T15:00:00Z"
}
```

#### Get Active Drops
```http
GET /api/drops

Response:
{
  "drops": [
    {
      "id": "uuid",
      "name": "Air Jordan 1",
      "price": "199.99",
      "availableStock": 85,
      "imageUrl": "https://...",
      "startsAt": "2026-03-01T10:00:00Z",
      "topPurchasers": [
        { "username": "user1" },
        { "username": "user2" },
        { "username": "user3" }
      ]
    }
  ]
}
```

### Reservations

#### Create a Reservation
Reserves an item for 60 seconds (protected route)
```http
POST /api/reservations
Authorization: Bearer <token>
Content-Type: application/json

{
  "dropId": "drop-uuid"
}
```

#### Get Active Reservation
Returns the user's current active reservation (protected route)
```http
GET /api/reservations/active
Authorization: Bearer <token>
```

#### Cancel Reservation
Cancels a reservation and returns stock (protected route)
```http
DELETE /api/reservations/:dropId
Authorization: Bearer <token>
```

### Purchases

#### Complete a Purchase
Completes a purchase within the reservation period (protected route)
```http
POST /api/purchases
Authorization: Bearer <token>
Content-Type: application/json

{
  "completionData": "additional_info"
}
```

## Database Schema

### Users
- `id` (UUID, primary key)
- `username` (unique, string)
- `email` (unique, string)
- `passwordHash` (hashed password)
- `createdAt` (timestamp)

### Drops
- `id` (UUID, primary key)
- `name` (string)
- `description` (text, optional)
- `price` (decimal)
- `totalStock` (integer)
- `availableStock` (integer)
- `imageUrl` (URL, optional)
- `startsAt` (timestamp)
- `endsAt` (timestamp, optional)
- `status` (enum: SCHEDULED, ACTIVE, ENDED)
- `createdAt` (timestamp)

### Reservations
- `id` (UUID, primary key)
- `userId` (foreign key)
- `dropId` (foreign key)
- `status` (enum: ACTIVE, COMPLETED, EXPIRED)
- `reservedAt` (timestamp)
- `expiresAt` (timestamp, defaults to 60 seconds from creation)
- `completedAt` (timestamp, optional)

### Purchases
- `id` (UUID, primary key)
- `userId` (foreign key)
- `dropId` (foreign key)
- `reservationId` (unique foreign key)
- `pricePaid` (decimal)
- `purchasedAt` (timestamp)

## Key Features

### 🚀 Real-time Updates
WebSocket events keep clients synchronized:
- **`stock:updated`**: Emitted when inventory changes
- **`reservation:expired`**: Notified when a 60-second reservation expires

### ⏱️ Automatic Reservation Expiry
- Reservations automatically expire after 60 seconds
- Stock is automatically returned to the available pool
- Servers can reschedule active reservations from database on startup

### 🔒 Security
- JWT-based authentication for protected routes
- bcryptjs password hashing
- CORS enabled for cross-origin requests

### 💾 Database Optimization
- Indexed queries on reservation expiry times
- Indexed queries on purchase history per drop
- Transaction-based operations for consistency

## Socket.IO Events

### Client Connection
```javascript
socket.on('connection', (socket) => {
  console.log(`Connected: ${socket.id}`);
});
```

### Real-time Events
```javascript
// Listen for stock updates
socket.on('stock:updated', (data) => {
  // { dropId: "uuid", availableStock: 85 }
});

// Listen for reservation expirations
socket.on('reservation:expired', (data) => {
  // { dropId: "uuid", reservationId: "uuid" }
});
```

## Health Check

```http
GET /api/health

Response: { "success": true, "message": "Server is healthy!" }
```

## Environment Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://user:pass@localhost/db` |
| `PORT` | Server port | `3000` |
| `JWT_SECRET` | Secret key for JWT signing | Your secret key |

## Development Notes

- Uses Prisma v7.4.1 with PostgreSQL adapter
- Auto-generated Prisma client types in `generated/prisma/`
- Migration system for schema versioning
- Nodemon watches `src/server.js` for file changes in development

## License

ISC

## Author

Limited Edition Sneaker Drop Team
