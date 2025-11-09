# DEX Order Execution Engine

A high-performance order execution engine for decentralized exchanges (DEXs) with intelligent routing, real-time WebSocket updates, and robust queue management.

## 🎯 Overview

This engine processes market orders by intelligently routing them to the best DEX (Raydium or Meteora) based on price and liquidity. It provides real-time status updates via WebSocket and handles concurrent order processing with retry logic.

## 🏗️ Architecture

### Order Type Selection: Market Orders

**Why Market Orders?**
Market orders are the most straightforward and commonly used order type in DEX trading. They provide immediate execution at the current market price, making them ideal for demonstrating the core routing and execution logic. Market orders eliminate the complexity of price monitoring and order matching, allowing us to focus on the critical aspects: DEX routing, queue management, and real-time status updates.

**Extending to Other Order Types:**
- **Limit Orders**: Add a price monitoring service that checks market prices against the limit price. When the condition is met, trigger the same execution flow. Store limit orders in a separate queue with price conditions.
- **Sniper Orders**: Implement event listeners for token launches/migrations. When a target event is detected (e.g., new pool creation, token migration), automatically execute the order using the same routing logic.

### Key Components

1. **DEX Router** (`src/services/dexRouter.ts`)
   - Fetches quotes from both Raydium and Meteora concurrently
   - Selects the best execution venue based on output amount
   - Simulates realistic network delays and price variations

2. **Order Service** (`src/services/orderService.ts`)
   - Manages order lifecycle
   - Persists orders to PostgreSQL
   - Caches active orders in Redis

3. **Queue Service** (`src/services/queueService.ts`)
   - Processes up to 10 concurrent orders
   - Handles 100 orders/minute throughput
   - Implements exponential backoff retry (≤3 attempts)
   - Manages WebSocket status callbacks

4. **WebSocket Handler** (`src/websocket/handler.ts`)
   - Provides real-time status updates
   - Handles connection lifecycle
   - Auto-closes on order completion

## 🚀 Features

- ✅ **Market Order Execution** - Immediate execution at best available price
- ✅ **Intelligent DEX Routing** - Automatically selects best DEX (Raydium/Meteora)
- ✅ **Real-time Updates** - WebSocket streaming of order status
- ✅ **Queue Management** - Concurrent processing with rate limiting
- ✅ **Retry Logic** - Exponential backoff for failed orders
- ✅ **Error Handling** - Comprehensive error tracking and reporting
- ✅ **Database Persistence** - PostgreSQL for order history
- ✅ **Redis Caching** - Fast access to active orders

## 📋 Prerequisites

- Node.js 18+ 
- PostgreSQL 14+
- Redis 6+
- npm or yarn

## 🛠️ Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd Backend_Task
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env
   ```
   Edit `.env` with your configuration:
   ```env
   PORT=3000
   REDIS_HOST=localhost
   REDIS_PORT=6379
   POSTGRES_HOST=localhost
   POSTGRES_PORT=5432
   POSTGRES_DB=dex_orders
   POSTGRES_USER=postgres
   POSTGRES_PASSWORD=postgres
   ```

4. **Start PostgreSQL and Redis**
   ```bash
   # PostgreSQL
   # Ensure PostgreSQL is running and create database:
   createdb dex_orders

   # Redis
   # Ensure Redis is running (default port 6379)
   ```

5. **Build and run**
   ```bash
   # Build TypeScript
   npm run build

   # Start server
   npm start

   # Or run in development mode
   npm run dev
   ```

The server will start on `http://localhost:3000`

## 📡 API Endpoints

### POST `/api/orders/execute`
Create a new market order.

**Request Body:**
```json
{
  "type": "market",
  "tokenIn": "SOL",
  "tokenOut": "USDC",
  "amountIn": 100,
  "slippageTolerance": 0.01,
  "userId": "user-123" // optional
}
```

**Response:**
```json
{
  "orderId": "uuid-here",
  "status": "pending",
  "message": "Order created successfully. Connect via WebSocket for live updates."
}
```

### GET `/api/orders/:orderId`
Get order status by ID.

**Response:**
```json
{
  "id": "uuid-here",
  "type": "market",
  "tokenIn": "SOL",
  "tokenOut": "USDC",
  "amountIn": 100,
  "status": "confirmed",
  "selectedDex": "raydium",
  "executedPrice": 1.5,
  "txHash": "0x...",
  "createdAt": "2024-01-01T00:00:00Z"
}
```

### GET `/api/orders`
List orders with optional filters.

**Query Parameters:**
- `userId` (optional) - Filter by user ID
- `status` (optional) - Filter by status
- `limit` (default: 50) - Number of results
- `offset` (default: 0) - Pagination offset

### GET `/api/queue/metrics`
Get queue processing metrics.

**Response:**
```json
{
  "waiting": 5,
  "active": 3,
  "completed": 100,
  "failed": 2
}
```

### WebSocket `/ws/orders/:orderId`
Connect to real-time order status updates.

**Connection:**
```javascript
const ws = new WebSocket('ws://localhost:3000/ws/orders/ORDER_ID');

ws.onmessage = (event) => {
  const update = JSON.parse(event.data);
  console.log('Status:', update.status);
  // Status values: pending, routing, building, submitted, confirmed, failed
};
```

**Status Updates:**
```json
{
  "orderId": "uuid-here",
  "status": "routing",
  "message": "Comparing DEX prices",
  "data": {
    "selectedDex": "raydium",
    "quotePrice": 1.5
  }
}
```

## 🔄 Order Execution Flow

1. **Order Submission** (`pending`)
   - User submits order via POST `/api/orders/execute`
   - Order is created and queued
   - OrderId is returned

2. **DEX Routing** (`routing`)
   - System fetches quotes from Raydium and Meteora concurrently
   - Compares prices and selects best execution venue
   - Logs routing decision

3. **Transaction Building** (`building`)
   - Prepares transaction for selected DEX
   - Applies slippage protection

4. **Transaction Submission** (`submitted`)
   - Transaction is sent to the network

5. **Confirmation** (`confirmed`)
   - Transaction is confirmed
   - Final execution price and txHash are returned

6. **Failure Handling** (`failed`)
   - If any step fails, order status is set to `failed`
   - Error message is included
   - Retry logic attempts up to 3 times with exponential backoff

## 🧪 Testing

Run the test suite:
```bash
# Run all tests
npm test

# Run with coverage
npm run test:coverage

# Watch mode
npm run test:watch
```

**Test Coverage:**
- ✅ DEX Router (quote fetching, best DEX selection)
- ✅ Order Service (CRUD operations, status updates)
- ✅ Queue Service (job processing, callbacks)
- ✅ API Routes (validation, error handling)
- ✅ Integration tests (end-to-end flows)

## 📦 Postman Collection

Import `postman_collection.json` into Postman or Insomnia to test the API.

**Setup:**
1. Import the collection
2. Set `base_url` variable to your server URL (default: `http://localhost:3000`)
3. Use the "Create Market Order" request to get an `orderId`
4. Set the `order_id` variable for subsequent requests

## 🏗️ Project Structure

```
Backend_Task/
├── src/
│   ├── __tests__/          # Test files
│   ├── config/             # Database and Redis configuration
│   ├── routes/             # API routes
│   ├── services/           # Business logic
│   ├── types/              # TypeScript types
│   ├── websocket/          # WebSocket handlers
│   └── index.ts            # Application entry point
├── dist/                   # Compiled JavaScript
├── postman_collection.json # Postman/Insomnia collection
├── package.json
├── tsconfig.json
└── README.md
```

## 🔧 Configuration

### Queue Settings
- **Concurrency**: 10 concurrent orders
- **Rate Limit**: 100 orders/minute
- **Retry Attempts**: 3 with exponential backoff
- **Backoff Delay**: 2s, 4s, 8s

### DEX Simulation
- **Network Delay**: 200-400ms per quote
- **Price Variance**: 2-5% between DEXs
- **Execution Delay**: 2-3 seconds
- **Failure Rate**: 5% (for testing retry logic)

## 🚢 Deployment

### Environment Variables for Production
```env
NODE_ENV=production
PORT=3000
REDIS_HOST=your-redis-host
POSTGRES_HOST=your-postgres-host
```

### Build for Production
```bash
npm run build
npm start
```

### Docker (Optional)
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY dist ./dist
CMD ["node", "dist/index.js"]
```

## 📊 Monitoring

- **Queue Metrics**: GET `/api/queue/metrics`
- **Health Check**: GET `/health`
- **Logs**: Structured logging with Pino

## 🔐 Security Considerations

- Input validation with Zod schemas
- SQL injection prevention (parameterized queries)
- Rate limiting on queue
- WebSocket connection validation

## 🐛 Troubleshooting

**Redis Connection Issues:**
- Ensure Redis is running: `redis-cli ping`
- Check REDIS_HOST and REDIS_PORT in `.env`

**PostgreSQL Connection Issues:**
- Verify database exists: `psql -l`
- Check connection credentials in `.env`
- Ensure database is accessible

**WebSocket Connection Issues:**
- Verify WebSocket upgrade header
- Check server logs for connection errors
- Ensure orderId exists before connecting

## 📝 License

MIT

## 👥 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## 📞 Support

For issues and questions, please open an issue on GitHub.

---

**Note**: This is a mock implementation for demonstration purposes. For production use with real DEXs, integrate actual SDKs:
- Raydium: `@raydium-io/raydium-sdk-v2`
- Meteora: `@meteora-ag/dynamic-amm-sdk`

