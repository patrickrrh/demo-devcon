const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Mock Data
const menu = [
  { id: 1, name: 'Bubur Ayam', description: 'Bubur ayam dengan suwiran ayam, irisan cakwe, dan daun bawang.', price: 13000, image: 'https://media.istockphoto.com/id/2174102362/photo/indonesia-chicken-porridge.webp?a=1&b=1&s=612x612&w=0&k=20&c=E8UC-JPwWv4GJzj8EO0ALjK6K7NugmgpshcPG5-A-fE=' },
  { id: 2, name: 'Nasi Goreng', description: 'Nasi goreng dengan campuran sayuran, telur, dan ayam suwir.', price: 21000, image: 'https://images.unsplash.com/photo-1578160112054-954a67602b88?fm=jpg&q=60&w=3000&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8MTZ8fGZyaWVkJTIwcmljZXxlbnwwfHwwfHx8MA%3D%3D' },
  { id: 3, name: 'Siomay', description: 'Siomay dengan saus kacang dan irisan timun.', price: 15000, image: 'https://images.unsplash.com/photo-1727403254476-06ce6f420f99?fm=jpg&q=60&w=3000&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8c2lvbWF5fGVufDB8fDB8fHww' },
  { id: 4, name: 'Nasi Padang', description: 'Nasi padang dengan kuah gulai dan sambal.', price: 25000, image: 'https://images.unsplash.com/photo-1677921755291-c39158477b8e?fm=jpg&q=60&w=3000&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mnx8bmFzaSUyMHBhZGFuZ3xlbnwwfHwwfHx8MA%3D%3D' }
];

const promos = [
  {
    code: 'SEHAT10',
    discountPercent: 10,
    minPurchase: 0,
    expiryDate: '2027-12-31T23:59:59.000Z' // Valid active promo
  },
  {
    code: 'BIGMEAL20',
    discountPercent: 20,
    minPurchase: 50000,
    expiryDate: '2027-12-31T23:59:59.000Z' // Threshold-based promo
  },
  {
    code: 'EXPIRED50',
    discountPercent: 50,
    minPurchase: 0,
    expiryDate: '2025-01-01T00:00:00.000Z' // Expired promo
  }
];

let orders = [];

app.get('/api/menu', (req, res) => {
  res.json(menu);
});

// Endpoint to validate promo codes
app.post('/api/promo/validate', (req, res) => {
  const { code, subtotal } = req.body;
  if (!code) {
    return res.status(400).json({ valid: false, message: 'Promo code is required.' });
  }

  const promo = promos.find(p => p.code.toUpperCase() === code.trim().toUpperCase());
  if (!promo) {
    return res.status(400).json({ valid: false, message: 'Invalid promo code.' });
  }

  // Check Expiry Date
  const expiry = new Date(promo.expiryDate);
  const now = new Date();
  if (now > expiry) {
    return res.status(400).json({ valid: false, message: 'This promo code has expired.' });
  }

  // Check Minimum Purchase
  if (subtotal !== undefined && subtotal < promo.minPurchase) {
    return res.status(400).json({
      valid: false,
      message: `Minimum purchase of Rp${promo.minPurchase.toLocaleString('id-ID')} is required to use this promo code.`
    });
  }

  res.status(200).json({
    valid: true,
    code: promo.code,
    discountPercent: promo.discountPercent,
    minPurchase: promo.minPurchase,
    message: 'Promo code applied successfully!'
  });
});

app.post('/api/orders', (req, res) => {
  const { items, total, promoCode, subtotal, discountAmount } = req.body;
  if (!items || items.length === 0) {
    return res.status(400).json({ message: 'Order must contain items' });
  }

  // Double-validation and secure calculations on the backend
  let recalculatedSubtotal = 0;
  for (const item of items) {
    const menuItem = menu.find(m => m.id === item.id);
    if (!menuItem) {
      return res.status(400).json({ message: `Invalid item in cart: ${item.name}` });
    }
    recalculatedSubtotal += menuItem.price * item.quantity;
  }

  let recalculatedDiscountAmount = 0;
  let verifiedPromoCode = null;

  if (promoCode) {
    const promo = promos.find(p => p.code.toUpperCase() === promoCode.trim().toUpperCase());
    if (!promo) {
      return res.status(400).json({ message: 'Invalid promo code' });
    }
    // Check Expiry
    if (new Date() > new Date(promo.expiryDate)) {
      return res.status(400).json({ message: 'Applied promo code has expired' });
    }
    // Check minPurchase
    if (recalculatedSubtotal < promo.minPurchase) {
      return res.status(400).json({ message: 'Minimum purchase requirement not met for promo code' });
    }
    verifiedPromoCode = promo.code;
    recalculatedDiscountAmount = Math.round((recalculatedSubtotal * promo.discountPercent) / 100);
  }

  const recalculatedTotal = recalculatedSubtotal - recalculatedDiscountAmount;

  // Enforce price safety
  if (total !== recalculatedTotal) {
    console.error(`Potential tampering attempt or calculation mismatch: Client expected total: ${total}, Backend calculated: ${recalculatedTotal}`);
    return res.status(400).json({ message: 'Price mismatch. Order rejected for security reasons.' });
  }

  const newOrder = {
    id: orders.length + 1,
    items: items.map(item => {
      const menuItem = menu.find(m => m.id === item.id);
      return {
        id: item.id,
        name: menuItem.name,
        price: menuItem.price,
        quantity: item.quantity
      };
    }),
    promoCode: verifiedPromoCode,
    subtotal: recalculatedSubtotal,
    discountAmount: recalculatedDiscountAmount,
    total: recalculatedTotal,
    status: 'received',
    createdAt: new Date().toISOString()
  };

  orders.push(newOrder);
  console.log(`New order received: #${newOrder.id} - Total: Rp${newOrder.total} (Promo: ${verifiedPromoCode || 'None'}, Discount: Rp${recalculatedDiscountAmount})`);

  res.status(201).json({ message: 'Order placed successfully', order: newOrder });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
