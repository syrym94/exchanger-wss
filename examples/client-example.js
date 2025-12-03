/**
 * Node.js WebSocket Client Example
 * 
 * Usage: node examples/client-example.js <routeId>
 */

const WebSocket = require('ws');

const WSS_URL = process.env.WSS_URL || 'ws://localhost:8080';
const ROUTE_ID = process.argv[2];

if (!ROUTE_ID) {
  console.error('Usage: node client-example.js <routeId>');
  console.error('Example: node client-example.js 507f1f77bcf86cd799439011');
  process.exit(1);
}

console.log('Connecting to:', WSS_URL);
console.log('Route ID:', ROUTE_ID);
console.log('');

const ws = new WebSocket(WSS_URL, {
  headers: {
    // Add authentication cookies if needed
    // Cookie: 'connect.sid=s%3A...'
  }
});

ws.on('open', () => {
  console.log('✓ Connected to WebSocket server');
  console.log('');

  // Example 1: Get route data
  console.log('→ Requesting route data...');
  ws.send(JSON.stringify({
    type: 'get_route',
    routeId: ROUTE_ID
  }));

  // Example 2: Calculate with inAmount
  setTimeout(() => {
    console.log('');
    console.log('→ Calculating with inAmount=100...');
    ws.send(JSON.stringify({
      type: 'calculate',
      routeId: ROUTE_ID,
      inAmount: 100
    }));
  }, 2000);

  // Example 3: Calculate with outAmount
  setTimeout(() => {
    console.log('');
    console.log('→ Calculating with outAmount=500...');
    ws.send(JSON.stringify({
      type: 'calculate',
      routeId: ROUTE_ID,
      outAmount: 500
    }));
  }, 4000);

  // Example 4: Calculate with promo code
  setTimeout(() => {
    console.log('');
    console.log('→ Calculating with promo code...');
    ws.send(JSON.stringify({
      type: 'calculate',
      routeId: ROUTE_ID,
      inAmount: 1000,
      promocode: 'SAVE10'
    }));
  }, 6000);

  // Close connection after examples
  setTimeout(() => {
    console.log('');
    console.log('Closing connection...');
    ws.close();
  }, 8000);
});

ws.on('message', (data) => {
  try {
    const message = JSON.parse(data.toString());
    
    console.log('');
    console.log('← Received:', message.type);
    console.log('─────────────────────────────');
    
    switch (message.type) {
      case 'connected':
        console.log('Client ID:', message.clientId);
        console.log('Authenticated:', message.authenticated);
        break;

      case 'route':
        console.log('Route ID:', message.routeId);
        console.log('From:', `${message.data.from.name} (${message.data.from.symbol})`);
        console.log('To:', `${message.data.to.name} (${message.data.to.symbol})`);
        console.log('Rate:', `${message.data.rate.in} : ${message.data.rate.out}`);
        console.log('Min Amount:', message.data.from.min);
        console.log('Max Amount:', message.data.from.max);
        console.log('Reserve:', message.data.rate.amount);
        break;

      case 'calculation':
        console.log('Route ID:', message.routeId);
        console.log('In Amount:', message.result.inAmount);
        console.log('Out Amount:', message.result.outAmount);
        console.log('Promo Discount:', message.result.promocodeDiscount);
        console.log('Loyalty Discount:', message.result.loyaltyDiscount);
        console.log('Total Discount:', message.result.totalDiscount);
        break;

      case 'error':
        console.log('❌ Error:', message.message);
        if (message.error) {
          console.log('Details:', message.error);
        }
        break;

      default:
        console.log(JSON.stringify(message, null, 2));
    }
    
    console.log('─────────────────────────────');
  } catch (error) {
    console.error('Failed to parse message:', error);
    console.log('Raw data:', data.toString());
  }
});

ws.on('error', (error) => {
  console.error('');
  console.error('❌ WebSocket error:', error.message);
});

ws.on('close', (code, reason) => {
  console.log('');
  console.log('✓ Connection closed');
  if (reason) {
    console.log('Reason:', reason.toString());
  }
  console.log('Code:', code);
  process.exit(0);
});

// Handle process termination
process.on('SIGINT', () => {
  console.log('\nClosing connection...');
  ws.close();
});

