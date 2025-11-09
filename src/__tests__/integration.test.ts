import Fastify from 'fastify';
import websocket from '@fastify/websocket';
import { initializeDatabase } from '../config/database';
import { OrderService } from '../services/orderService';
import { QueueService } from '../services/queueService';
import { orderRoutes } from '../routes/orders';
import { setupWebSocket } from '../websocket/handler';
import { OrderType } from '../types';

// Mock database and Redis for integration tests
jest.mock('../config/database');
jest.mock('../config/redis');

describe('Integration Tests', () => {
  let app: any;
  let orderService: OrderService;
  let queueService: QueueService;

  beforeAll(async () => {
    app = Fastify({ logger: false });
    await app.register(websocket);

    await initializeDatabase();
    orderService = new OrderService();
    queueService = new QueueService(orderService);

    await app.register(orderRoutes, { orderService, queueService });
    setupWebSocket(app, orderService, queueService);

    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  test('should create order via POST /api/orders/execute', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/orders/execute',
      payload: {
        type: OrderType.MARKET,
        tokenIn: 'SOL',
        tokenOut: 'USDC',
        amountIn: 100,
        slippageTolerance: 0.01,
      },
    });

    expect(response.statusCode).toBe(201);
    const body = JSON.parse(response.body);
    expect(body.orderId).toBeDefined();
    expect(body.status).toBe('pending');
  });

  test('should validate order request', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/orders/execute',
      payload: {
        type: 'invalid',
        tokenIn: '',
        amountIn: -100,
      },
    });

    expect(response.statusCode).toBe(400);
  });

  test('should get order status via GET /api/orders/:orderId', async () => {
    // First create an order
    const createResponse = await app.inject({
      method: 'POST',
      url: '/api/orders/execute',
      payload: {
        type: OrderType.MARKET,
        tokenIn: 'SOL',
        tokenOut: 'USDC',
        amountIn: 100,
        slippageTolerance: 0.01,
      },
    });

    const { orderId } = JSON.parse(createResponse.body);

    // Then get the order
    const getResponse = await app.inject({
      method: 'GET',
      url: `/api/orders/${orderId}`,
    });

    expect(getResponse.statusCode).toBe(200);
    const order = JSON.parse(getResponse.body);
    expect(order.id).toBe(orderId);
  });

  test('should return 404 for non-existent order', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/orders/non-existent',
    });

    expect(response.statusCode).toBe(404);
  });

  test('should get queue metrics', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/api/queue/metrics',
    });

    expect(response.statusCode).toBe(200);
    const metrics = JSON.parse(response.body);
    expect(metrics).toHaveProperty('waiting');
    expect(metrics).toHaveProperty('active');
    expect(metrics).toHaveProperty('completed');
    expect(metrics).toHaveProperty('failed');
  });

  test('should handle health check', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/health',
    });

    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body.status).toBe('ok');
  });
});

