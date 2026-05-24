import { useState, useEffect } from 'react'
import './index.css'

function App() {
  const [menu, setMenu] = useState([])
  const [cart, setCart] = useState([])
  const [loading, setLoading] = useState(true)
  const [orderStatus, setOrderStatus] = useState(null) // 'success' or null

  // Promo Code States
  const [promoInput, setPromoInput] = useState('')
  const [appliedPromo, setAppliedPromo] = useState(null)
  const [promoError, setPromoError] = useState(null)
  const [isPromoValidating, setIsPromoValidating] = useState(false)

  useEffect(() => {
    fetch('http://localhost:3000/api/menu')
      .then(res => res.json())
      .then(data => {
        setMenu(data)
        setLoading(false)
      })
      .catch(err => {
        console.error("Error fetching menu:", err)
        setLoading(false)
      })
  }, [])

  const addToCart = (item) => {
    setCart(prev => {
      const existing = prev.find(i => i.id === item.id)
      if (existing) {
        return prev.map(i => i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i)
      }
      return [...prev, { ...item, quantity: 1 }]
    })
    setOrderStatus(null)
  }

  const updateQuantity = (id, delta) => {
    setCart(prev => {
      return prev.map(item => {
        if (item.id === id) {
          const newQ = item.quantity + delta;
          if (newQ <= 0) return null;
          return { ...item, quantity: newQ }
        }
        return item
      }).filter(Boolean)
    })
  }

  // Calculate Subtotal, Discount, and Total dynamically
  const subtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0)
  const discountAmount = appliedPromo ? Math.round((subtotal * appliedPromo.discountPercent) / 100) : 0
  const total = subtotal - discountAmount

  // Side Effect: Auto-revoke promo code if subtotal drops below minimum purchase
  useEffect(() => {
    if (appliedPromo && subtotal < appliedPromo.minPurchase) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setAppliedPromo(null)
      setPromoError(`Promo ${appliedPromo.code} removed: subtotal fell below the minimum purchase of Rp${appliedPromo.minPurchase.toLocaleString('id-ID')}.`)
    }
  }, [subtotal, appliedPromo])

  const handleApplyPromo = async (e) => {
    if (e) e.preventDefault()
    if (!promoInput.trim()) return

    setIsPromoValidating(true)
    setPromoError(null)

    try {
      const res = await fetch('http://localhost:3000/api/promo/validate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          code: promoInput,
          subtotal
        })
      })

      const data = await res.json()
      if (res.ok && data.valid) {
        setAppliedPromo({
          code: data.code,
          discountPercent: data.discountPercent,
          minPurchase: data.minPurchase
        })
        setPromoError(null)
        setPromoInput('')
      } else {
        setPromoError(data.message || 'Failed to validate promo code.')
      }
    } catch (err) {
      console.error("Error validating promo:", err)
      setPromoError('Failed to connect to validation server.')
    } finally {
      setIsPromoValidating(false)
    }
  }

  const handleRemovePromo = () => {
    setAppliedPromo(null)
    setPromoError(null)
    setPromoInput('')
  }

  const submitOrder = async () => {
    try {
      const res = await fetch('http://localhost:3000/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          items: cart,
          total,
          promoCode: appliedPromo ? appliedPromo.code : null,
          subtotal,
          discountAmount
        })
      })

      if (res.ok) {
        setCart([])
        setAppliedPromo(null)
        setPromoInput('')
        setPromoError(null)
        setOrderStatus('success')
        setTimeout(() => setOrderStatus(null), 5000)
      } else {
        const data = await res.json()
        setPromoError(data.message || 'Failed to place order.')
      }
    } catch (err) {
      console.error("Error submitting order:", err)
      setPromoError('Failed to place order due to network issue.')
    }
  }

  return (
    <div className="app-container">
      <header className="header">
        <h1>Makanan Bergizi</h1>
        <div>Simple Food Ordering</div>
      </header>

      <div className="main-content">
        <section className="menu-section">
          {loading ? (
            <p>Loading menu...</p>
          ) : (
            <div className="food-grid">
              {menu.map(item => (
                <div key={item.id} className="food-card">
                  <img src={item.image} alt={item.name} className="food-image" />
                  <div className="food-info">
                    <h3 className="food-name">{item.name}</h3>
                    <p className="food-desc">{item.description}</p>
                    <div className="food-footer">
                      <span className="food-price">Rp{item.price}</span>
                      <button onClick={() => addToCart(item)}>Add</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="cart-section">
          <div className="cart-container">
            <h2 className="cart-title">Your Cart</h2>

            {cart.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>Your cart is empty.</p>
            ) : (
              <div className="cart-items">
                {cart.map(item => (
                  <div key={item.id} className="cart-item">
                    <div className="cart-item-info">
                      <span className="cart-item-name">{item.name}</span>
                      <span className="cart-item-price">Rp{item.price.toLocaleString('id-ID')} x {item.quantity}</span>
                    </div>
                    <div className="cart-actions">
                      <button className="cart-btn" onClick={() => updateQuantity(item.id, -1)}>-</button>
                      <span>{item.quantity}</span>
                      <button className="cart-btn" onClick={() => updateQuantity(item.id, 1)}>+</button>
                    </div>
                  </div>
                ))}

                {/* Promo Code Input Group */}
                <div className="promo-container">
                  {!appliedPromo ? (
                    <form onSubmit={handleApplyPromo} className="promo-form">
                      <input
                        type="text"
                        placeholder="Promo code (e.g. SEHAT10)"
                        value={promoInput}
                        onChange={(e) => setPromoInput(e.target.value)}
                        className="promo-input"
                        disabled={isPromoValidating}
                      />
                      <button
                        type="submit"
                        className="promo-apply-btn"
                        disabled={isPromoValidating || !promoInput.trim()}
                      >
                        {isPromoValidating ? '...' : 'Apply'}
                      </button>
                    </form>
                  ) : (
                    <div className="promo-active-badge">
                      <span className="promo-badge-text">
                        <span className="promo-icon">🏷️</span>
                        <strong>{appliedPromo.code}</strong> applied ({appliedPromo.discountPercent}% Off)
                      </span>
                      <button type="button" onClick={handleRemovePromo} className="promo-remove-btn">
                        Remove
                      </button>
                    </div>
                  )}

                  {promoError && (
                    <div className="promo-message error">
                      {promoError}
                    </div>
                  )}
                </div>

                {/* Detailed Summary Billing Receipt */}
                <div className="summary-billing">
                  <div className="summary-row">
                    <span className="summary-label">Subtotal</span>
                    <span className="summary-value">Rp{subtotal.toLocaleString('id-ID')}</span>
                  </div>
                  {appliedPromo && (
                    <div className="summary-row discount">
                      <span className="summary-label">Discount ({appliedPromo.discountPercent}%)</span>
                      <span className="summary-value">-Rp{discountAmount.toLocaleString('id-ID')}</span>
                    </div>
                  )}
                  <div className="summary-row grand-total">
                    <span className="summary-label">Grand Total</span>
                    <span className="summary-value">Rp{total.toLocaleString('id-ID')}</span>
                  </div>
                </div>

                <button className="checkout-btn" onClick={submitOrder}>
                  Place Order
                </button>
              </div>
            )}

            {orderStatus === 'success' && (
              <div className="success-message">
                Order placed successfully!
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}

export default App
