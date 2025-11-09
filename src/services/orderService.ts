import { v4 as uuidv4 } from 'uuid';
import { db } from '../config/database';
import { Order, OrderRequest, OrderStatus, OrderType, SwapResult } from '../types';
import { MockDexRouter } from './dexRouter';
import { redis } from '../config/redis';

export class OrderService {
  private dexRouter: MockDexRouter;

  constructor() {
    this.dexRouter = new MockDexRouter();
  }

  /**
   * Create a new order
   */
  async createOrder(request: OrderRequest): Promise<Order> {
    const order: Order = {
      id: uuidv4(),
      userId: request.userId,
      type: request.type,
      tokenIn: request.tokenIn,
      tokenOut: request.tokenOut,
      amountIn: request.amountIn,
      slippageTolerance: request.slippageTolerance,
      status: OrderStatus.PENDING,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    // Save to database
    await db.query(
      `INSERT INTO orders (
        id, user_id, type, token_in, token_out, amount_in,
        slippage_tolerance, status, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        order.id,
        order.userId,
        order.type,
        order.tokenIn,
        order.tokenOut,
        order.amountIn,
        order.slippageTolerance,
        order.status,
        order.createdAt,
        order.updatedAt,
      ]
    );

    // Store in Redis for active tracking
    await redis.setex(`order:${order.id}`, 3600, JSON.stringify(order));

    return order;
  }

  /**
   * Update order status
   */
  async updateOrderStatus(
    orderId: string,
    status: OrderStatus,
    updates?: Partial<Order>
  ): Promise<void> {
    const updateFields: string[] = ['status = $1', 'updated_at = $2'];
    const values: any[] = [status, new Date()];
    let paramIndex = 3;

    if (updates?.selectedDex) {
      updateFields.push(`selected_dex = $${paramIndex}`);
      values.push(updates.selectedDex);
      paramIndex++;
    }

    if (updates?.quotePrice !== undefined) {
      updateFields.push(`quote_price = $${paramIndex}`);
      values.push(updates.quotePrice);
      paramIndex++;
    }

    if (updates?.executedPrice !== undefined) {
      updateFields.push(`executed_price = $${paramIndex}`);
      values.push(updates.executedPrice);
      paramIndex++;
    }

    if (updates?.amountOut !== undefined) {
      updateFields.push(`amount_out = $${paramIndex}`);
      values.push(updates.amountOut);
      paramIndex++;
    }

    if (updates?.txHash) {
      updateFields.push(`tx_hash = $${paramIndex}`);
      values.push(updates.txHash);
      paramIndex++;
    }

    if (updates?.error) {
      updateFields.push(`error = $${paramIndex}`);
      values.push(updates.error);
      paramIndex++;
    }

    values.unshift(orderId); // Add orderId as first parameter

    await db.query(
      `UPDATE orders SET ${updateFields.join(', ')} WHERE id = $1`,
      values
    );

    // Update Redis cache
    const order = await this.getOrder(orderId);
    if (order) {
      await redis.setex(`order:${orderId}`, 3600, JSON.stringify(order));
    }
  }

  /**
   * Get order by ID
   */
  async getOrder(orderId: string): Promise<Order | null> {
    // Try Redis first
    const cached = await redis.get(`order:${orderId}`);
    if (cached) {
      return JSON.parse(cached);
    }

    // Fallback to database
    const result = await db.query('SELECT * FROM orders WHERE id = $1', [orderId]);
    if (result.rows.length === 0) {
      return null;
    }

    const row = result.rows[0];
    return this.mapRowToOrder(row);
  }

  /**
   * Execute order (routing and swap)
   */
  async executeOrder(
    orderId: string,
    statusCallback?: (status: string, data?: any) => void
  ): Promise<SwapResult> {
    const order = await this.getOrder(orderId);
    if (!order) {
      throw new Error(`Order ${orderId} not found`);
    }

    try {
      // Step 1: Routing - Get quotes from both DEXs
      await this.updateOrderStatus(orderId, OrderStatus.ROUTING);
      if (statusCallback) {
        statusCallback(OrderStatus.ROUTING, { message: 'Comparing DEX prices' });
      }
      
      const quotes = await this.dexRouter.getQuotes(
        order.tokenIn,
        order.tokenOut,
        order.amountIn
      );

      // Step 2: Select best DEX
      const selectedQuote = this.dexRouter.selectBestDex(quotes);
      this.dexRouter.logRoutingDecision(quotes, selectedQuote);

      await this.updateOrderStatus(orderId, OrderStatus.BUILDING, {
        selectedDex: selectedQuote.dex,
        quotePrice: selectedQuote.price,
      });
      if (statusCallback) {
        statusCallback(OrderStatus.BUILDING, {
          selectedDex: selectedQuote.dex,
          quotePrice: selectedQuote.price,
          message: 'Building transaction',
        });
      }

      // Step 3: Build transaction (simulated delay)
      await new Promise((resolve) => setTimeout(resolve, 500));

      // Step 4: Submit transaction
      await this.updateOrderStatus(orderId, OrderStatus.SUBMITTED);
      if (statusCallback) {
        statusCallback(OrderStatus.SUBMITTED, { message: 'Transaction submitted' });
      }

      // Step 5: Execute swap
      const swapResult = await this.dexRouter.executeSwap(
        selectedQuote.dex,
        order
      );

      // Step 6: Confirm transaction
      await this.updateOrderStatus(orderId, OrderStatus.CONFIRMED, {
        executedPrice: swapResult.executedPrice,
        amountOut: swapResult.amountOut,
        txHash: swapResult.txHash,
      });
      if (statusCallback) {
        statusCallback(OrderStatus.CONFIRMED, {
          executedPrice: swapResult.executedPrice,
          amountOut: swapResult.amountOut,
          txHash: swapResult.txHash,
          message: 'Transaction confirmed',
        });
      }

      return swapResult;
    } catch (error: any) {
      const errorMessage = error.message || 'Unknown error occurred';
      await this.updateOrderStatus(orderId, OrderStatus.FAILED, {
        error: errorMessage,
      });
      if (statusCallback) {
        statusCallback(OrderStatus.FAILED, {
          error: errorMessage,
          message: 'Order execution failed',
        });
      }
      throw error;
    }
  }

  /**
   * Map database row to Order object
   */
  private mapRowToOrder(row: any): Order {
    return {
      id: row.id,
      userId: row.user_id,
      type: row.type as OrderType,
      tokenIn: row.token_in,
      tokenOut: row.token_out,
      amountIn: parseFloat(row.amount_in),
      amountOut: row.amount_out ? parseFloat(row.amount_out) : undefined,
      slippageTolerance: parseFloat(row.slippage_tolerance),
      status: row.status as OrderStatus,
      selectedDex: row.selected_dex,
      quotePrice: row.quote_price ? parseFloat(row.quote_price) : undefined,
      executedPrice: row.executed_price ? parseFloat(row.executed_price) : undefined,
      txHash: row.tx_hash,
      error: row.error,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }
}

