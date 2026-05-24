const { spawn } = require('child_process');
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');

let serverProcess;
const BASE_URL = 'http://localhost:3000';

test.before(async () => {
  console.log('Starting Makanan Bergizi backend mock server...');
  serverProcess = spawn('node', [path.join(__dirname, 'server.js')]);
  
  serverProcess.stdout.on('data', (data) => {
    console.log(`[Server STDOUT]: ${data.toString().trim()}`);
  });

  serverProcess.stderr.on('data', (data) => {
    console.error(`[Server STDERR]: ${data.toString().trim()}`);
  });

  // Wait 1.5s for the server to spin up and bind to port 3000
  await new Promise(resolve => setTimeout(resolve, 1500));
  console.log('Server started. Commencing integration tests...\n');
});

test.after(() => {
  console.log('\nStopping backend mock server...');
  if (serverProcess) {
    serverProcess.kill('SIGTERM');
  }
});

test('GET /api/menu returns all menu items', async () => {
  const res = await fetch(`${BASE_URL}/api/menu`);
  assert.strictEqual(res.status, 200);
  const data = await res.json();
  assert.strictEqual(Array.isArray(data), true);
  assert.strictEqual(data.length, 4);
  assert.strictEqual(data[0].name, 'Bubur Ayam');
});

test('POST /api/promo/validate matches valid code without minimum purchase (SEHAT10)', async () => {
  const res = await fetch(`${BASE_URL}/api/promo/validate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: 'SEHAT10', subtotal: 15000 })
  });
  assert.strictEqual(res.status, 200);
  const data = await res.json();
  assert.strictEqual(data.valid, true);
  assert.strictEqual(data.code, 'SEHAT10');
  assert.strictEqual(data.discountPercent, 10);
});

test('POST /api/promo/validate fails for BIGMEAL20 if minimum purchase is not met', async () => {
  const res = await fetch(`${BASE_URL}/api/promo/validate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: 'BIGMEAL20', subtotal: 30000 })
  });
  assert.strictEqual(res.status, 400);
  const data = await res.json();
  assert.strictEqual(data.valid, false);
  assert.match(data.message, /Minimum purchase of Rp50\.000/);
});

test('POST /api/promo/validate succeeds for BIGMEAL20 if minimum purchase is met', async () => {
  const res = await fetch(`${BASE_URL}/api/promo/validate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: 'BIGMEAL20', subtotal: 55000 })
  });
  assert.strictEqual(res.status, 200);
  const data = await res.json();
  assert.strictEqual(data.valid, true);
  assert.strictEqual(data.code, 'BIGMEAL20');
  assert.strictEqual(data.discountPercent, 20);
});

test('POST /api/promo/validate rejects expired codes (EXPIRED50)', async () => {
  const res = await fetch(`${BASE_URL}/api/promo/validate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: 'EXPIRED50', subtotal: 20000 })
  });
  assert.strictEqual(res.status, 400);
  const data = await res.json();
  assert.strictEqual(data.valid, false);
  assert.match(data.message, /has expired/);
});

test('POST /api/promo/validate handles case-insensitivity and whitespace trim', async () => {
  const res = await fetch(`${BASE_URL}/api/promo/validate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: '   sehat10   ', subtotal: 10000 })
  });
  assert.strictEqual(res.status, 200);
  const data = await res.json();
  assert.strictEqual(data.valid, true);
  assert.strictEqual(data.code, 'SEHAT10');
});

test('POST /api/orders places a successful order without promo code', async () => {
  const payload = {
    items: [
      { id: 1, name: 'Bubur Ayam', price: 13000, quantity: 2 }
    ],
    total: 26000,
    promoCode: null,
    subtotal: 26000,
    discountAmount: 0
  };
  const res = await fetch(`${BASE_URL}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  assert.strictEqual(res.status, 201);
  const data = await res.json();
  assert.match(data.message, /placed successfully/);
  assert.strictEqual(data.order.total, 26000);
  assert.strictEqual(data.order.promoCode, null);
});

test('POST /api/orders places a successful order with applied valid promo code', async () => {
  const payload = {
    items: [
      { id: 2, name: 'Nasi Goreng', price: 21000, quantity: 3 } // Subtotal: 63000
    ],
    total: 50400, // 63000 - 20% discount (12600)
    promoCode: 'BIGMEAL20',
    subtotal: 63000,
    discountAmount: 12600
  };
  const res = await fetch(`${BASE_URL}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  assert.strictEqual(res.status, 201);
  const data = await res.json();
  assert.match(data.message, /placed successfully/);
  assert.strictEqual(data.order.total, 50400);
  assert.strictEqual(data.order.discountAmount, 12600);
  assert.strictEqual(data.order.promoCode, 'BIGMEAL20');
});

test('POST /api/orders rejects order if applied promo code minimum purchase is not met', async () => {
  const payload = {
    items: [
      { id: 2, name: 'Nasi Goreng', price: 21000, quantity: 1 } // Subtotal: 21000
    ],
    total: 16800, // 21000 - 20% (4200)
    promoCode: 'BIGMEAL20', // Requires 50000
    subtotal: 21000,
    discountAmount: 4200
  };
  const res = await fetch(`${BASE_URL}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  assert.strictEqual(res.status, 400);
  const data = await res.json();
  assert.match(data.message, /Minimum purchase requirement not met/);
});

test('POST /api/orders rejects order under price tampering (total mismatch)', async () => {
  const payload = {
    items: [
      { id: 1, name: 'Bubur Ayam', price: 13000, quantity: 1 } // Subtotal: 13000
    ],
    total: 5000, // Tampered total (recalculated should be 11700 with SEHAT10)
    promoCode: 'SEHAT10',
    subtotal: 13000,
    discountAmount: 8000 // Tampered discount
  };
  const res = await fetch(`${BASE_URL}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  assert.strictEqual(res.status, 400);
  const data = await res.json();
  assert.match(data.message, /Price mismatch/);
});
