import { QueueService } from '../services/queueService';
import { OrderService } from '../services/orderService';
import { OrderStatus } from '../types';

jest.mock('../services/orderService');
jest.mock('bullmq');

describe('QueueService', () => {
  let queueService: QueueService;
  let mockOrderService: jest.Mocked<OrderService>;

  beforeEach(() => {
    mockOrderService = new OrderService() as jest.Mocked<OrderService>;
    queueService = new QueueService(mockOrderService);
  });

  test('should add order to queue', async () => {
    const addSpy = jest.spyOn(queueService['orderQueue'], 'add').mockResolvedValue({} as any);

    await queueService.addOrder('test-order-1');

    expect(addSpy).toHaveBeenCalledWith('execute-order', { orderId: 'test-order-1' }, expect.any(Object));
  });

  test('should register status callback', () => {
    const callback = jest.fn();
    
    queueService.registerStatusCallback('test-order-1', callback);
    
    expect(queueService['statusCallbacks'].has('test-order-1')).toBe(true);
  });

  test('should unregister status callback', () => {
    const callback = jest.fn();
    
    queueService.registerStatusCallback('test-order-1', callback);
    queueService.unregisterStatusCallback('test-order-1');
    
    expect(queueService['statusCallbacks'].has('test-order-1')).toBe(false);
  });

  test('should emit status update to registered callback', () => {
    const callback = jest.fn();
    queueService.registerStatusCallback('test-order-1', callback);

    const update = {
      orderId: 'test-order-1',
      status: OrderStatus.ROUTING,
      message: 'Routing order',
    };

    queueService['emitStatusUpdate'](update);

    expect(callback).toHaveBeenCalledWith(update);
  });
});

