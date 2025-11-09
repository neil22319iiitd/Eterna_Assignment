import Fastify from 'fastify';
import websocket from '@fastify/websocket';
import { initializeDatabase } from './config/database';
import { OrderService } from './services/orderService';
import { QueueService } from './services/queueService';
import { orderRoutes } from './routes/orders';
import { setupWebSocket } from './websocket/handler';

const PORT = parseInt(process.env.PORT || '3000');
const HOST = process.env.HOST || '0.0.0.0';

async function start() {
  const fastify = Fastify({
    logger: {
      level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
      transport:
        process.env.NODE_ENV === 'production'
          ? undefined
          : {
              target: 'pino-pretty',
              options: {
                translateTime: 'HH:MM:ss Z',
                ignore: 'pid,hostname',
              },
            },
    },
  });

  try {
    // Register WebSocket plugin
    await fastify.register(websocket);

    // Initialize database
    await initializeDatabase();

    // Initialize services
    const orderService = new OrderService();
    const queueService = new QueueService(orderService);

    // Register routes
    await fastify.register(orderRoutes, {
      orderService,
      queueService,
    });

    // Setup WebSocket handler
    setupWebSocket(fastify, orderService, queueService);

    // Health check endpoint
    fastify.get('/health', async (request, reply) => {
      return reply.send({
        status: 'ok',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
      });
    });

    // Root endpoint
    fastify.get('/', async (request, reply) => {
      return reply.send({
        message: 'DEX Order Execution Engine API',
        version: '1.0.0',
        endpoints: {
          health: '/health',
          createOrder: 'POST /api/orders/execute',
          getOrder: 'GET /api/orders/:orderId',
          listOrders: 'GET /api/orders',
          queueMetrics: 'GET /api/queue/metrics',
          websocket: 'WS /ws/orders/:orderId',
        },
      });
    });

    // Start server
    await fastify.listen({ port: PORT, host: HOST });
    console.log(`🚀 Server listening on http://${HOST}:${PORT}`);

    // Graceful shutdown
    const shutdown = async () => {
      console.log('Shutting down gracefully...');
      await queueService.shutdown();
      await fastify.close();
      process.exit(0);
    };

    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);
  } catch (error) {
    fastify.log.error(error);
    process.exit(1);
  }
}

start();

