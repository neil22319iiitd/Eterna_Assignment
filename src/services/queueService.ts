import { Queue, Worker, Job } from 'bullmq';
import { redisConnection } from '../config/redis';
import { OrderService } from './orderService';
import { OrderStatusUpdate } from '../types';

export class QueueService {
  private orderQueue: Queue;
  private worker: Worker;
  private orderService: OrderService;
  private statusCallbacks: Map<string, (update: OrderStatusUpdate) => void> = new Map();

  constructor(orderService: OrderService) {
    this.orderService = orderService;

    // Create queue with concurrency limit (10 concurrent orders)
    this.orderQueue = new Queue('order-execution', {
      connection: redisConnection,
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000, // Start with 2 seconds, then 4s, then 8s
        },
        removeOnComplete: {
          age: 3600, // Keep completed jobs for 1 hour
          count: 1000, // Keep last 1000 jobs
        },
        removeOnFail: {
          age: 86400, // Keep failed jobs for 24 hours
        },
      },
    });

    // Create worker with concurrency limit
    this.worker = new Worker(
      'order-execution',
      async (job: Job) => {
        const { orderId } = job.data;
        await this.processOrder(orderId);
      },
      {
        connection: redisConnection,
        concurrency: 10, // Process up to 10 orders concurrently
        limiter: {
          max: 100, // Max 100 jobs
          duration: 60000, // Per minute
        },
      }
    );

    this.setupWorkerHandlers();
  }

  /**
   * Add order to queue
   */
  async addOrder(orderId: string): Promise<void> {
    await this.orderQueue.add('execute-order', { orderId }, {
      jobId: orderId, // Use orderId as jobId to prevent duplicates
    });
  }

  /**
   * Register callback for status updates
   */
  registerStatusCallback(orderId: string, callback: (update: OrderStatusUpdate) => void): void {
    this.statusCallbacks.set(orderId, callback);
  }

  /**
   * Unregister status callback
   */
  unregisterStatusCallback(orderId: string): void {
    this.statusCallbacks.delete(orderId);
  }

  /**
   * Emit status update to registered callbacks
   */
  private emitStatusUpdate(update: OrderStatusUpdate): void {
    const callback = this.statusCallbacks.get(update.orderId);
    if (callback) {
      callback(update);
    }
  }

  /**
   * Process order execution
   */
  private async processOrder(orderId: string): Promise<void> {
    try {
      // Get current order status
      const order = await this.orderService.getOrder(orderId);
      if (!order) {
        throw new Error(`Order ${orderId} not found`);
      }

      // Emit initial pending status
      this.emitStatusUpdate({
        orderId: order.id,
        status: order.status,
        message: 'Order queued for processing',
      });

      // Execute order with status callback for real-time updates
      await this.orderService.executeOrder(orderId, (status, data) => {
        this.emitStatusUpdate({
          orderId,
          status: status as any,
          message: data?.message,
          data: {
            selectedDex: data?.selectedDex,
            quotePrice: data?.quotePrice,
            executedPrice: data?.executedPrice,
            amountOut: data?.amountOut,
            txHash: data?.txHash,
            error: data?.error,
          },
        });
      });
    } catch (error: any) {
      const order = await this.orderService.getOrder(orderId);
      if (order) {
        this.emitStatusUpdate({
          orderId: order.id,
          status: order.status,
          data: {
            error: error.message,
          },
        });
      }
      throw error; // Re-throw to trigger retry logic
    }
  }

  /**
   * Setup worker event handlers
   */
  private setupWorkerHandlers(): void {
    this.worker.on('completed', (job: Job) => {
      console.log(`Job ${job.id} completed successfully`);
    });

    this.worker.on('failed', (job: Job | undefined, error: Error) => {
      console.error(`Job ${job?.id} failed:`, error.message);
    });

    this.worker.on('error', (error: Error) => {
      console.error('Worker error:', error);
    });
  }

  /**
   * Get queue metrics
   */
  async getQueueMetrics(): Promise<{
    waiting: number;
    active: number;
    completed: number;
    failed: number;
  }> {
    const [waiting, active, completed, failed] = await Promise.all([
      this.orderQueue.getWaitingCount(),
      this.orderQueue.getActiveCount(),
      this.orderQueue.getCompletedCount(),
      this.orderQueue.getFailedCount(),
    ]);

    return { waiting, active, completed, failed };
  }

  /**
   * Graceful shutdown
   */
  async shutdown(): Promise<void> {
    await this.worker.close();
    await this.orderQueue.close();
  }
}

