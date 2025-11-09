import Fastify from 'fastify';
import websocket from '@fastify/websocket';
import { OrderService } from '../services/orderService';
import { QueueService } from '../services/queueService';
import { orderRoutes } from '../routes/orders';
import { OrderType } from '../types';

jest.mock('../services/orderService');
jest.mock('../services/queueService');
jest.mock('../config/database');
jest.mock('../config/redis');

describe('Routes', () => {
  let app: any;
  let orderService: jest.Mocked<OrderService>;
  let queueService: jest.Mocked<QueueService>;

  beforeAll(async () => {
    app = Fastify({ logger: false });
    await app.register(websocket);

    orderService = new OrderService() as jest.Mocked<OrderService>;
    queueService = new QueueService(orderService) as jest.Mocked<QueueService>;

    await app.register(orderRoutes, { orderService, queueService });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  test('should list orders', async () => {
    const mockOrders = [
      {
        id: 'order-1',
        type: OrderType.MARKET,
        status: 'pending',
        tokenIn: 'SOL',
        tokenOut: 'USDC',
        amountIn: 100,
      },
    ];

    (orderService.getOrder as jest.Mock).mockResolvedValue(mockOrders[0]);

    const response = await app.inject({
      method: 'GET',
      url: '/api/orders',
    });

    expect(response.statusCode).toBe(200);
  });

  test('should handle invalid order type', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/orders/execute',
      payload: {
        type: 'invalid-type',
        tokenIn: 'SOL',
        tokenOut: 'USDC',
        amountIn: 100,
        slippageTolerance: 0.01,
      },
    });

    expect(response.statusCode).toBe(400);
  });

  test('should handle missing required fields', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/orders/execute',
      payload: {
        type: OrderType.MARKET,
        // Missing required fields
      },
    });

    expect(response.statusCode).toBe(400);
  });
});

