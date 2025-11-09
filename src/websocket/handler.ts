import { FastifyInstance } from 'fastify';
import { OrderService } from '../services/orderService';
import { QueueService } from '../services/queueService';
import { OrderStatusUpdate, OrderStatus } from '../types';

export function setupWebSocket(
  fastify: FastifyInstance,
  orderService: OrderService,
  queueService: QueueService
) {
  fastify.register(async function (fastify) {
    fastify.get('/ws/orders/:orderId', { websocket: true }, (connection, req) => {
      const { orderId } = req.params as { orderId: string };

      // Verify order exists
      orderService
        .getOrder(orderId)
        .then((order) => {
          if (!order) {
            connection.socket.close(1008, 'Order not found');
            return;
          }

          // Send initial status
          connection.socket.send(
            JSON.stringify({
              orderId: order.id,
              status: order.status,
              message: 'Connected to order status stream',
            })
          );

          // Register status callback
          const statusCallback = (update: OrderStatusUpdate) => {
            try {
              connection.socket.send(JSON.stringify(update));

              // Close connection if order is in final state
              if (
                update.status === OrderStatus.CONFIRMED ||
                update.status === OrderStatus.FAILED
              ) {
                setTimeout(() => {
                  connection.socket.close(1000, 'Order completed');
                  queueService.unregisterStatusCallback(orderId);
                }, 1000);
              }
            } catch (error) {
              console.error('Error sending WebSocket message:', error);
            }
          };

          queueService.registerStatusCallback(orderId, statusCallback);

          // Handle client messages (ping/pong)
          connection.socket.on('message', (message: Buffer) => {
            try {
              const data = JSON.parse(message.toString());
              if (data.type === 'ping') {
                connection.socket.send(JSON.stringify({ type: 'pong' }));
              }
            } catch (error) {
              // Ignore invalid messages
            }
          });

          // Cleanup on disconnect
          connection.socket.on('close', () => {
            queueService.unregisterStatusCallback(orderId);
          });

          // Handle errors
          connection.socket.on('error', (error) => {
            console.error('WebSocket error:', error);
            queueService.unregisterStatusCallback(orderId);
          });
        })
        .catch((error) => {
          console.error('Error setting up WebSocket:', error);
          connection.socket.close(1011, 'Internal server error');
        });
    });
  });
}

