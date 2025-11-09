import { OrderService } from '../services/orderService';
import { OrderType, OrderStatus } from '../types';
import { db } from '../config/database';
import { redis } from '../config/redis';

jest.mock('../config/database');
jest.mock('../config/redis');

describe('OrderService', () => {
  let orderService: OrderService;

  beforeEach(() => {
    orderService = new OrderService();
    jest.clearAllMocks();
  });

  test('should create order', async () => {
    const mockOrder = {
      id: 'test-order-1',
      userId: 'user-1',
      type: OrderType.MARKET,
      tokenIn: 'SOL',
      tokenOut: 'USDC',
      amountIn: 100,
      slippageTolerance: 0.01,
      status: OrderStatus.PENDING,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    (db.query as jest.Mock).mockResolvedValue({ rows: [] });
    (redis.setex as jest.Mock).mockResolvedValue('OK');

    const order = await orderService.createOrder({
      type: OrderType.MARKET,
      tokenIn: 'SOL',
      tokenOut: 'USDC',
      amountIn: 100,
      slippageTolerance: 0.01,
      userId: 'user-1',
    });

    expect(order.id).toBeDefined();
    expect(order.type).toBe(OrderType.MARKET);
    expect(order.status).toBe(OrderStatus.PENDING);
    expect(db.query).toHaveBeenCalled();
    expect(redis.setex).toHaveBeenCalled();
  });

  test('should update order status', async () => {
    (db.query as jest.Mock).mockResolvedValue({ rows: [] });
    (redis.get as jest.Mock).mockResolvedValue(null);
    (redis.setex as jest.Mock).mockResolvedValue('OK');

    await orderService.updateOrderStatus('test-order-1', OrderStatus.ROUTING, {
      selectedDex: 'raydium' as any,
      quotePrice: 1.5,
    });

    expect(db.query).toHaveBeenCalled();
    expect(redis.setex).toHaveBeenCalled();
  });

  test('should get order by ID from cache', async () => {
    const mockOrder = {
      id: 'test-order-1',
      type: OrderType.MARKET,
      status: OrderStatus.PENDING,
    };

    (redis.get as jest.Mock).mockResolvedValue(JSON.stringify(mockOrder));

    const order = await orderService.getOrder('test-order-1');

    expect(order).toEqual(mockOrder);
    expect(redis.get).toHaveBeenCalledWith('order:test-order-1');
    expect(db.query).not.toHaveBeenCalled();
  });

  test('should get order from database when not in cache', async () => {
    const mockRow = {
      id: 'test-order-1',
      user_id: 'user-1',
      type: OrderType.MARKET,
      token_in: 'SOL',
      token_out: 'USDC',
      amount_in: '100',
      amount_out: null,
      slippage_tolerance: '0.01',
      status: OrderStatus.PENDING,
      selected_dex: null,
      quote_price: null,
      executed_price: null,
      tx_hash: null,
      error: null,
      created_at: new Date(),
      updated_at: new Date(),
    };

    (redis.get as jest.Mock).mockResolvedValue(null);
    (db.query as jest.Mock).mockResolvedValue({ rows: [mockRow] });

    const order = await orderService.getOrder('test-order-1');

    expect(order).toBeDefined();
    expect(order?.id).toBe('test-order-1');
    expect(db.query).toHaveBeenCalled();
  });
});

