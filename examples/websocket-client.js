/**
 * Simple WebSocket client example for testing order status updates
 * 
 * Usage:
 *   node examples/websocket-client.js <orderId>
 * 
 * Example:
 *   node examples/websocket-client.js abc-123-def-456
 */

const WebSocket = require('ws');

const orderId = process.argv[2];
const wsUrl = process.env.WS_URL || 'ws://localhost:3000';

if (!orderId) {
  console.error('Usage: node websocket-client.js <orderId>');
  process.exit(1);
}

const ws = new WebSocket(`${wsUrl}/ws/orders/${orderId}`);

ws.on('open', () => {
  console.log(`✅ Connected to order ${orderId}`);
  console.log('Waiting for status updates...\n');
});

ws.on('message', (data) => {
  try {
    const update = JSON.parse(data.toString());
    console.log(`📊 Status Update: ${update.status}`);
    if (update.message) {
      console.log(`   Message: ${update.message}`);
    }
    if (update.data) {
      if (update.data.selectedDex) {
        console.log(`   Selected DEX: ${update.data.selectedDex}`);
      }
      if (update.data.quotePrice) {
        console.log(`   Quote Price: ${update.data.quotePrice}`);
      }
      if (update.data.executedPrice) {
        console.log(`   Executed Price: ${update.data.executedPrice}`);
      }
      if (update.data.txHash) {
        console.log(`   Transaction Hash: ${update.data.txHash}`);
      }
      if (update.data.error) {
        console.log(`   ❌ Error: ${update.data.error}`);
      }
    }
    console.log('');
  } catch (error) {
    console.error('Error parsing message:', error);
  }
});

ws.on('close', (code, reason) => {
  console.log(`\n🔌 Connection closed (code: ${code}, reason: ${reason.toString()})`);
  process.exit(0);
});

ws.on('error', (error) => {
  console.error('❌ WebSocket error:', error.message);
  process.exit(1);
});

// Send ping every 30 seconds to keep connection alive
setInterval(() => {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type: 'ping' }));
  }
}, 30000);

