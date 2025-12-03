#!/usr/bin/env node

/**
 * Test WebSocket connection and basic functionality
 */

const WebSocket = require('ws');

const WSS_URL = process.env.WSS_URL || 'ws://localhost:8080';
const TEST_ROUTE_ID = process.argv[2]; // Pass route ID as argument

console.log('Connecting to:', WSS_URL);

const ws = new WebSocket(WSS_URL);

ws.on('open', () => {
  console.log('✓ Connected to WebSocket server\n');

  if (TEST_ROUTE_ID) {
    console.log('Testing get_route with ID:', TEST_ROUTE_ID);
    ws.send(JSON.stringify({
      type: 'get_route',
      routeId: TEST_ROUTE_ID
    }));

    setTimeout(() => {
      console.log('\nTesting calculate with inAmount=100');
      ws.send(JSON.stringify({
        type: 'calculate',
        routeId: TEST_ROUTE_ID,
        inAmount: 100
      }));
    }, 1000);

    setTimeout(() => {
      console.log('\nClosing connection...');
      ws.close();
    }, 3000);
  } else {
    console.log('Usage: node test-connection.js <routeId>');
    console.log('Example: node test-connection.js 507f1f77bcf86cd799439011');
    ws.close();
  }
});

ws.on('message', (data) => {
  try {
    const message = JSON.parse(data.toString());
    console.log('\n--- Received message ---');
    console.log('Type:', message.type);
    if (message.type === 'route') {
      console.log('Route ID:', message.routeId);
      console.log('From:', message.data.from.name, `(${message.data.from.symbol})`);
      console.log('To:', message.data.to.name, `(${message.data.to.symbol})`);
      console.log('Rate:', `${message.data.rate.in}:${message.data.rate.out}`);
    } else if (message.type === 'calculation') {
      console.log('Route ID:', message.routeId);
      console.log('In Amount:', message.result.inAmount);
      console.log('Out Amount:', message.result.outAmount);
      console.log('Promo Discount:', message.result.promocodeDiscount);
      console.log('Loyalty Discount:', message.result.loyaltyDiscount);
    } else if (message.type === 'error') {
      console.log('Error:', message.message);
    } else {
      console.log(JSON.stringify(message, null, 2));
    }
    console.log('---\n');
  } catch (error) {
    console.error('Failed to parse message:', error);
  }
});

ws.on('error', (error) => {
  console.error('✗ WebSocket error:', error.message);
  process.exit(1);
});

ws.on('close', () => {
  console.log('✓ Connection closed');
  process.exit(0);
});

