#!/bin/bash

# Script to test multiple order submissions simultaneously
# Usage: ./test-orders.sh

BASE_URL="${BASE_URL:-http://localhost:3000}"

echo "🚀 Submitting 5 orders simultaneously..."
echo ""

# Submit 5 orders in parallel
for i in {1..5}; do
  (
    response=$(curl -s -X POST "$BASE_URL/api/orders/execute" \
      -H "Content-Type: application/json" \
      -d "{
        \"type\": \"market\",
        \"tokenIn\": \"SOL\",
        \"tokenOut\": \"USDC\",
        \"amountIn\": $((50 + i * 10)),
        \"slippageTolerance\": 0.01,
        \"userId\": \"user-$i\"
      }")
    
    orderId=$(echo $response | jq -r '.orderId')
    echo "✅ Order $i created: $orderId"
    echo "$orderId" >> /tmp/order_ids.txt
  ) &
done

wait

echo ""
echo "📋 Order IDs saved to /tmp/order_ids.txt"
echo ""
echo "To monitor order status, use:"
echo "  node examples/websocket-client.js <orderId>"
echo ""
echo "Or check queue metrics:"
echo "  curl $BASE_URL/api/queue/metrics"

