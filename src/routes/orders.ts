import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { OrderService } from '../services/orderService';
import { QueueService } from '../services/queueService';
import { OrderRequest, OrderStatus, OrderType } from '../types';
import { z } from 'zod';

const orderRequestSchema = z.object({
  type: z.enum(['market', 'limit', 'sniper']),
  tokenIn: z.string().min(1),
  tokenOut: z.string().min(1),
  amountIn: z.number().positive(),
  slippageTolerance: z.number().min(0).max(1),
  userId: z.string().optional(),
});

export async function orderRoutes(
  fastify: FastifyInstance,
  options: { orderService: OrderService; queueService: QueueService }
) {
  const { orderService, queueService } = options;

  // POST /api/orders/execute - Create order and upgrade to WebSocket
  fastify.post(
    '/api/orders/execute',
    {
      schema: {
        body: {
          type: 'object',
          required: ['type', 'tokenIn', 'tokenOut', 'amountIn', 'slippageTolerance'],
          properties: {
            type: { type: 'string', enum: ['market', 'limit', 'sniper'] },
            tokenIn: { type: 'string' },
            tokenOut: { type: 'string' },
            amountIn: { type: 'number' },
            slippageTolerance: { type: 'number', minimum: 0, maximum: 1 },
            userId: { type: 'string' },
          },
        },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        // Validate request body
        const body = request.body as any;
        const validated = orderRequestSchema.parse(body);

        // Create order
        const orderRequest: OrderRequest = {
          type: validated.type as OrderType,
          tokenIn: validated.tokenIn,
          tokenOut: validated.tokenOut,
          amountIn: validated.amountIn,
          slippageTolerance: validated.slippageTolerance,
          userId: validated.userId,
        };

        const order = await orderService.createOrder(orderRequest);

        // Add order to queue
        await queueService.addOrder(order.id);

        // Check if client wants WebSocket upgrade
        const upgradeHeader = request.headers.upgrade;
        if (upgradeHeader && upgradeHeader.toLowerCase() === 'websocket') {
          // WebSocket upgrade will be handled by the WebSocket plugin
          return reply.code(101).send({ orderId: order.id });
        }

        // Return orderId for HTTP-only requests
        return reply.code(201).send({
          orderId: order.id,
          status: order.status,
          message: 'Order created successfully. Connect via WebSocket for live updates.',
        });
      } catch (error: any) {
        if (error instanceof z.ZodError) {
          return reply.code(400).send({
            error: 'Validation error',
            details: error.errors,
          });
        }
        console.error('Error creating order:', error);
        return reply.code(500).send({
          error: 'Internal server error',
          message: error.message,
        });
      }
    }
  );

  // GET /api/orders/:orderId - Get order status
  fastify.get('/api/orders/:orderId', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const { orderId } = request.params as { orderId: string };
      const order = await orderService.getOrder(orderId);

      if (!order) {
        return reply.code(404).send({
          error: 'Order not found',
        });
      }

      return reply.send(order);
    } catch (error: any) {
      console.error('Error fetching order:', error);
      return reply.code(500).send({
        error: 'Internal server error',
        message: error.message,
      });
    }
  });

  // GET /api/orders - List orders (optional, for testing)
  fastify.get('/api/orders', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const { userId, status, limit = 50, offset = 0 } = request.query as any;
      const { db } = await import('../config/database');

      let query = 'SELECT * FROM orders WHERE 1=1';
      const params: any[] = [];
      let paramIndex = 1;

      if (userId) {
        query += ` AND user_id = $${paramIndex}`;
        params.push(userId);
        paramIndex++;
      }

      if (status) {
        query += ` AND status = $${paramIndex}`;
        params.push(status);
        paramIndex++;
      }

      query += ` ORDER BY created_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
      params.push(parseInt(limit), parseInt(offset));

      const result = await db.query(query, params);
      const orders = result.rows.map((row: any) => ({
        id: row.id,
        userId: row.user_id,
        type: row.type,
        tokenIn: row.token_in,
        tokenOut: row.token_out,
        amountIn: parseFloat(row.amount_in),
        amountOut: row.amount_out ? parseFloat(row.amount_out) : null,
        slippageTolerance: parseFloat(row.slippage_tolerance),
        status: row.status,
        selectedDex: row.selected_dex,
        quotePrice: row.quote_price ? parseFloat(row.quote_price) : null,
        executedPrice: row.executed_price ? parseFloat(row.executed_price) : null,
        txHash: row.tx_hash,
        error: row.error,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }));

      return reply.send({
        orders,
        total: orders.length,
        limit: parseInt(limit),
        offset: parseInt(offset),
      });
    } catch (error: any) {
      console.error('Error fetching orders:', error);
      return reply.code(500).send({
        error: 'Internal server error',
        message: error.message,
      });
    }
  });

  // GET /api/queue/metrics - Get queue metrics
  fastify.get('/api/queue/metrics', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const metrics = await queueService.getQueueMetrics();
      return reply.send(metrics);
    } catch (error: any) {
      console.error('Error fetching queue metrics:', error);
      return reply.code(500).send({
        error: 'Internal server error',
        message: error.message,
      });
    }
  });
}

