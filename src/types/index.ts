export enum OrderType {
  MARKET = 'market',
  LIMIT = 'limit',
  SNIPER = 'sniper',
}

export enum OrderStatus {
  PENDING = 'pending',
  ROUTING = 'routing',
  BUILDING = 'building',
  SUBMITTED = 'submitted',
  CONFIRMED = 'confirmed',
  FAILED = 'failed',
}

export enum DEX {
  RAYDIUM = 'raydium',
  METEORA = 'meteora',
}

export interface Order {
  id: string;
  userId?: string;
  type: OrderType;
  tokenIn: string;
  tokenOut: string;
  amountIn: number;
  amountOut?: number;
  slippageTolerance: number;
  status: OrderStatus;
  selectedDex?: DEX;
  quotePrice?: number;
  executedPrice?: number;
  txHash?: string;
  error?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface DEXQuote {
  dex: DEX;
  price: number;
  fee: number;
  amountOut: number;
  poolAddress?: string;
}

export interface OrderRequest {
  type: OrderType;
  tokenIn: string;
  tokenOut: string;
  amountIn: number;
  slippageTolerance: number;
  userId?: string;
}

export interface OrderStatusUpdate {
  orderId: string;
  status: OrderStatus;
  message?: string;
  data?: {
    selectedDex?: DEX;
    quotePrice?: number;
    executedPrice?: number;
    txHash?: string;
    error?: string;
  };
}

export interface SwapResult {
  txHash: string;
  executedPrice: number;
  amountOut: number;
}

