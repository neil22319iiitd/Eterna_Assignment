import { MockDexRouter } from '../services/dexRouter';
import { DEX } from '../types';

describe('MockDexRouter', () => {
  let router: MockDexRouter;

  beforeEach(() => {
    router = new MockDexRouter();
  });

  test('should fetch Raydium quote', async () => {
    const quote = await router.getRaydiumQuote('SOL', 'USDC', 100);
    
    expect(quote.dex).toBe(DEX.RAYDIUM);
    expect(quote.price).toBeGreaterThan(0);
    expect(quote.fee).toBe(0.003);
    expect(quote.amountOut).toBeGreaterThan(0);
    expect(quote.poolAddress).toBeDefined();
  });

  test('should fetch Meteora quote', async () => {
    const quote = await router.getMeteoraQuote('SOL', 'USDC', 100);
    
    expect(quote.dex).toBe(DEX.METEORA);
    expect(quote.price).toBeGreaterThan(0);
    expect(quote.fee).toBe(0.002);
    expect(quote.amountOut).toBeGreaterThan(0);
    expect(quote.poolAddress).toBeDefined();
  });

  test('should get quotes from both DEXs concurrently', async () => {
    const startTime = Date.now();
    const quotes = await router.getQuotes('SOL', 'USDC', 100);
    const duration = Date.now() - startTime;
    
    expect(quotes).toHaveLength(2);
    expect(quotes[0].dex).toBeDefined();
    expect(quotes[1].dex).toBeDefined();
    // Should complete in reasonable time (concurrent execution)
    expect(duration).toBeLessThan(1000);
  });

  test('should select best DEX based on output amount', () => {
    const quotes = [
      { dex: DEX.RAYDIUM, price: 1.0, fee: 0.003, amountOut: 99.7, poolAddress: 'pool1' },
      { dex: DEX.METEORA, price: 1.0, fee: 0.002, amountOut: 99.8, poolAddress: 'pool2' },
    ];
    
    const selected = router.selectBestDex(quotes);
    
    expect(selected.dex).toBe(DEX.METEORA);
    expect(selected.amountOut).toBe(99.8);
  });

  test('should execute swap successfully', async () => {
    const order = {
      id: 'test-order',
      type: 'market' as any,
      tokenIn: 'SOL',
      tokenOut: 'USDC',
      amountIn: 100,
      slippageTolerance: 0.01,
      status: 'pending' as any,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    
    // Mock random to avoid failures
    const originalRandom = Math.random;
    Math.random = jest.fn(() => 0.1); // Low value to avoid failure threshold
    
    const result = await router.executeSwap(DEX.RAYDIUM, order);
    
    expect(result.txHash).toBeDefined();
    expect(result.txHash).toMatch(/^0x[a-f0-9]{64}$/);
    expect(result.executedPrice).toBeGreaterThan(0);
    expect(result.amountOut).toBeGreaterThan(0);
    
    Math.random = originalRandom;
  });
});

