import { DEX, DEXQuote, Order } from '../types';

/**
 * Mock DEX Router
 * Simulates fetching quotes from Raydium and Meteora DEXs
 * and selecting the best execution venue based on price
 */
export class MockDexRouter {
  private basePrices: Map<string, number> = new Map();

  /**
   * Simulate network delay
   */
  private async sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Get base price for a token pair (simulated)
   */
  private getBasePrice(tokenIn: string, tokenOut: string): number {
    const pair = `${tokenIn}-${tokenOut}`;
    if (!this.basePrices.has(pair)) {
      // Simulate base price between 0.5 and 2.0
      this.basePrices.set(pair, 0.5 + Math.random() * 1.5);
    }
    return this.basePrices.get(pair)!;
  }

  /**
   * Fetch quote from Raydium DEX
   */
  async getRaydiumQuote(
    tokenIn: string,
    tokenOut: string,
    amountIn: number
  ): Promise<DEXQuote> {
    // Simulate network delay (200-400ms)
    await this.sleep(200 + Math.random() * 200);

    const basePrice = this.getBasePrice(tokenIn, tokenOut);
    // Raydium price variance: 0.98 to 1.02 (2% variance)
    const price = basePrice * (0.98 + Math.random() * 0.04);
    const fee = 0.003; // 0.3% fee
    const amountOut = amountIn * price * (1 - fee);

    return {
      dex: DEX.RAYDIUM,
      price,
      fee,
      amountOut,
      poolAddress: `raydium_pool_${Math.random().toString(36).substring(7)}`,
    };
  }

  /**
   * Fetch quote from Meteora DEX
   */
  async getMeteoraQuote(
    tokenIn: string,
    tokenOut: string,
    amountIn: number
  ): Promise<DEXQuote> {
    // Simulate network delay (200-400ms)
    await this.sleep(200 + Math.random() * 200);

    const basePrice = this.getBasePrice(tokenIn, tokenOut);
    // Meteora price variance: 0.97 to 1.03 (3% variance)
    const price = basePrice * (0.97 + Math.random() * 0.06);
    const fee = 0.002; // 0.2% fee
    const amountOut = amountIn * price * (1 - fee);

    return {
      dex: DEX.METEORA,
      price,
      fee,
      amountOut,
      poolAddress: `meteora_pool_${Math.random().toString(36).substring(7)}`,
    };
  }

  /**
   * Get quotes from both DEXs concurrently
   */
  async getQuotes(
    tokenIn: string,
    tokenOut: string,
    amountIn: number
  ): Promise<DEXQuote[]> {
    const [raydiumQuote, meteoraQuote] = await Promise.all([
      this.getRaydiumQuote(tokenIn, tokenOut, amountIn),
      this.getMeteoraQuote(tokenIn, tokenOut, amountIn),
    ]);

    return [raydiumQuote, meteoraQuote];
  }

  /**
   * Select best DEX based on output amount (best price)
   */
  selectBestDex(quotes: DEXQuote[]): DEXQuote {
    return quotes.reduce((best, current) =>
      current.amountOut > best.amountOut ? current : best
    );
  }

  /**
   * Execute swap on selected DEX
   */
  async executeSwap(dex: DEX, order: Order): Promise<{ txHash: string; executedPrice: number; amountOut: number }> {
    // Simulate execution delay (2-3 seconds)
    await this.sleep(2000 + Math.random() * 1000);

    // Simulate occasional failures (5% failure rate)
    if (Math.random() < 0.05) {
      throw new Error(`Swap execution failed on ${dex}: Network timeout`);
    }

    const basePrice = this.getBasePrice(order.tokenIn, order.tokenOut);
    // Executed price may differ slightly from quote due to market movement
    const executedPrice = basePrice * (0.99 + Math.random() * 0.02);
    const fee = dex === DEX.RAYDIUM ? 0.003 : 0.002;
    const amountOut = order.amountIn * executedPrice * (1 - fee);

    // Generate mock transaction hash
    const txHash = `0x${Array.from({ length: 64 }, () =>
      Math.floor(Math.random() * 16).toString(16)
    ).join('')}`;

    return {
      txHash,
      executedPrice,
      amountOut,
    };
  }

  /**
   * Log routing decision for transparency
   */
  logRoutingDecision(quotes: DEXQuote[], selected: DEXQuote): void {
    console.log('=== DEX Routing Decision ===');
    quotes.forEach((quote) => {
      console.log(
        `${quote.dex.toUpperCase()}: Price=${quote.price.toFixed(6)}, ` +
        `AmountOut=${quote.amountOut.toFixed(6)}, Fee=${(quote.fee * 100).toFixed(2)}%`
      );
    });
    console.log(
      `Selected: ${selected.dex.toUpperCase()} (Best output: ${selected.amountOut.toFixed(6)})`
    );
    console.log('===========================');
  }
}

