# Makanan Bergizi - Promo Code Support Documentation

This document contains the engineering and release artifacts for the new **Promo Code Support** feature added to the "Makanan Bergizi" lightweight food ordering application. It includes the complete Pull Request (PR) Description, a thorough QA Checklist, and the Release Notes.

---

## 1. Pull Request (PR) Description

### Title: `feat: add robust promo code support to checkout flow`

### 📝 Overview
This Pull Request introduces comprehensive **Promo Code support** on the checkout page of the "Makanan Bergizi" food ordering application. It enables customers to input coupon codes, applies percentage-based discounts dynamically, updates the order summary in real-time, validates coupon expiration, and enforces minimum purchase thresholds. 

To ensure absolute transaction security, a robust server-side validation system has been implemented to guard against expired coupons and price-tampering attempts.

---

### 🛠️ Key Architectural Changes

#### A. Backend Changes (`/backend/server.js`)
*   **In-Memory Promo Database**: Declared an active list of standard promo codes:
    *   `SEHAT10`: 10% discount, Rp0 minimum purchase, valid expiry (2027).
    *   `BIGMEAL20`: 20% discount, Rp50,000 minimum purchase, valid expiry (2027).
    *   `EXPIRED50`: 50% discount, Rp0 minimum purchase, expired (2025).
*   **Validation Endpoint (`POST /api/promo/validate`)**:
    *   Verifies presence and correctness of the promo code (with whitespace trimming and case-insensitivity).
    *   Validates coupon expiration against server time.
    *   Validates the minimum subtotal requirement.
*   **Secure Checkout Handler (`POST /api/orders`)**:
    *   Performs secure, server-side recalculation of the cart items' prices.
    *   Validates and applies the promo code discount on the server-side.
    *   Enforces a strict price-safety check: rejects any orders where the client-provided total mismatches the server-calculated total (preventing client-side price tampering).

#### B. Frontend Changes (`/frontend/src/App.jsx`)
*   **State Management**: Added states for `promoInput`, `appliedPromo`, `promoError`, and `isPromoValidating`.
*   **Promo Code Interface**: 
    *   Added a form input and "Apply" button inside the checkout cart section.
    *   Replaces the form with a sleek active-promo badge when a promo is successfully applied, along with a "Remove" button.
*   **Reactive Summary Billing**: 
    *   Introduced a dynamic summary receipt showing a clear breakdown of **Subtotal**, **Discount amount (with the applied percentage)**, and **Grand Total**.
*   **Minimum Purchase Auto-Revocation**:
    *   Implemented a side-effect hook that monitors the subtotal. If the user decreases item quantities such that the subtotal drops below the applied promo's minimum purchase threshold, the promo code is automatically revoked, and a clear error message alert is rendered.

#### C. Verification Suite (`/backend/server.test.js`)
*   Added **10 comprehensive integration tests** covering standard menu fetching, valid promo application, minimum purchase threshold failures/successes, expired code rejections, case-insensitivity, normal checkout, promo checkout, minimum purchase violations on order placement, and anti-tampering rejection.

---

### 🌐 API Contracts

#### 1. Validate Promo Code
*   **Endpoint**: `POST /api/promo/validate`
*   **Request Headers**: `Content-Type: application/json`
*   **Request Payload**:
    ```json
    {
      "code": "BIGMEAL20",
      "subtotal": 63000
    }
    ```
*   **Response Payload (Success - 200 OK)**:
    ```json
    {
      "valid": true,
      "code": "BIGMEAL20",
      "discountPercent": 20,
      "minPurchase": 50000,
      "message": "Promo code applied successfully!"
    }
    ```
*   **Response Payload (Error - 400 Bad Request)**:
    ```json
    {
      "valid": false,
      "message": "Minimum purchase of Rp50.000 is required to use this promo code."
    }
    ```

#### 2. Submit Order
*   **Endpoint**: `POST /api/orders`
*   **Request Headers**: `Content-Type: application/json`
*   **Request Payload**:
    ```json
    {
      "items": [
        { "id": 2, "name": "Nasi Goreng", "price": 21000, "quantity": 3 }
      ],
      "subtotal": 63000,
      "discountAmount": 12600,
      "total": 50400,
      "promoCode": "BIGMEAL20"
    }
    ```
*   **Response Payload (Success - 201 Created)**:
    ```json
    {
      "message": "Order placed successfully",
      "order": {
        "id": 2,
        "items": [
          { "id": 2, "name": "Nasi Goreng", "price": 21000, "quantity": 3 }
        ],
        "promoCode": "BIGMEAL20",
        "subtotal": 63000,
        "discountAmount": 12600,
        "total": 50400,
        "status": "received",
        "createdAt": "2026-05-23T08:25:24.000Z"
      }
    }
    ```
*   **Response Payload (Price Tampering Rejection - 400 Bad Request)**:
    ```json
    {
      "message": "Price mismatch. Order rejected for security reasons."
    }
    ```

---

### 📂 Impacted Files
*   `[MODIFY] server.js` (file:///e:/Work/Sinarmas%20Agribusiness%20and%20Food/DevCon/demo/backend/server.js)
*   `[MODIFY] server.test.js` (file:///e:/Work/Sinarmas%20Agribusiness%20and%20Food/DevCon/demo/backend/server.test.js)
*   `[MODIFY] App.jsx` (file:///e:/Work/Sinarmas%20Agribusiness%20and%20Food/DevCon/demo/frontend/src/App.jsx)

---

## 2. QA Checklist

This checklist covers functional flows, edge cases, regression risks, and security validations required to sign off on the Promo Code Support feature.

### 🧪 1. Functional Verification
- [ ] **Promo Input UI Rendering**: Verify that when items are in the cart, the Promo Code input and Apply button are displayed properly.
- [ ] **Successful Promo Application**: Apply code `SEHAT10` on any cart items. Verify that:
  *   The input form is replaced by an active promo badge showing `SEHAT10` and `10% Off`.
  *   The billing receipt displays a new **Discount (10%)** line-item subtracting the correct rounded amount.
  *   The **Grand Total** is correctly recalculated as `Subtotal - Discount`.
- [ ] **Code Removal**: Click "Remove" on an applied promo code. Verify that the promo is revoked, the summary resets to the default subtotal, and the input field reappears.
- [ ] **Case Insensitivity**: Input `sehat10` or `SeHaT10` and click Apply. Verify that the code successfully resolves to `SEHAT10`.
- [ ] **Whitespace Trimming**: Input `  SEHAT10  ` with leading/trailing spaces. Verify that the code is applied successfully.

### ⚠️ 2. Boundary & Validation Rules (Edge Cases)
- [ ] **Minimum Purchase Restriction (Failure)**: Add 1 *Bubur Ayam* (Rp13,000) to the cart. Attempt to apply `BIGMEAL20` (requires Rp50,000). Verify that:
  *   The server rejects it.
  *   A clear error message is shown: *"Minimum purchase of Rp50.000 is required..."*
  *   No discount is applied.
- [ ] **Minimum Purchase Restriction (Success)**: Increase cart items to exceed Rp50,000 (e.g. 4 *Siomay* = Rp60,000). Apply `BIGMEAL20`. Verify it applies successfully with a 20% discount.
- [ ] **Auto-Revocation Hook**: With `BIGMEAL20` active on a Rp60,000 cart, decrease item quantity so that the subtotal drops to Rp45,000. Verify that:
  *   The promo code is automatically revoked.
  *   A message alerts the user: *"Promo BIGMEAL20 removed: subtotal fell below the minimum purchase..."*
  *   The billing receipt recalculates back to standard subtotal.
- [ ] **Expired Code Rejection**: Attempt to apply `EXPIRED50`. Verify that the server rejects the request with the message: *"This promo code has expired."*
- [ ] **Non-existent Code Rejection**: Attempt to apply an arbitrary invalid code (e.g. `HALO100`). Verify that the server returns: *"Invalid promo code."*
- [ ] **Empty Input Handling**: Verify that the "Apply" button is disabled if the promo input field is empty or contains only whitespace.

### 🛡️ 3. Security & API Integrity
- [ ] **Server-Side Double-Validation**: Verify that the `/api/orders` submission validates the promo code code, expiry status, and minimum purchase requirement all over again on the backend.
- [ ] **Client Price Tampering Attack Defense**: Force-modify the client state/payload to send a lower order total or a fraudulent discount amount (e.g. subtotal = 13,000, discount = 8,000, total = 5,000 with `SEHAT10`). Verify that the backend rejects the order with `400 Bad Request` and logs a potential tampering attempt.

### 🔄 4. Regression Checklist
- [ ] **Standard Checkout Flow**: Place an order without entering any promo code. Verify that the order completes successfully, subtotal/total are identical, and no discount is logged.
- [ ] **Cart Quantity Actions**: Ensure addition/subtraction of cart items functions perfectly, updating the subtotal correctly with or without promo codes.
- [ ] **Menu Loading**: Ensure the homepage menu grid fetches and renders without issues.

---

## 3. Release Notes

We are thrilled to launch the **Promo Code & Discount Management Suite** for "Makanan Bergizi"! This release combines a delightful, responsive customer experience with heavy-duty back-end security to offer high-trust discounts.

### 🚀 Key Highlights

*   🏷️ **Percentage-Based Discounts**: Introduce standard coupon codes (e.g., `SEHAT10` for 10% Off) that dynamically reduce prices across eligible menus.
*   🛡️ **End-to-End Integrity**: Server-side double-validation guarantees absolute security against price manipulation, unauthorized discounts, or expired coupon usage.
*   ⚡ **Reactive Checkout UI**: Instant feedback on promo eligibility, auto-calculation, and dynamic subtotal threshold matching.
*   📉 **Auto-Threshold Guard**: If you edit your cart and the new price drops below the discount's eligibility line (e.g., Rp50,000 for `BIGMEAL20`), the app safely auto-revokes the code and lets you know instantly.

---

### 🎁 Ready-to-Use Promo Codes

To celebrate the launch, the following promotional codes are immediately active in the system:

| Promo Code | Discount | Min. Purchase Requirement | Expiry Date | Status | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`SEHAT10`** | **10% OFF** | **Rp0** | Dec 31, 2027 | **ACTIVE** | Great for any purchase! |
| **`BIGMEAL20`** | **20% OFF** | **Rp50,000** | Dec 31, 2027 | **ACTIVE** | Big rewards for big appetites! |
| **`EXPIRED50`** | **50% OFF** | **Rp0** | Jan 01, 2025 | **EXPIRED** | Legacy test code (restricted). |

---

### 📖 How to Redeem a Code

1.  **Add Items to Your Cart**: Select your favorite nutritious meals (like *Bubur Ayam* or *Nasi Goreng*) from the menu grid.
2.  **Enter Code**: In the sidebar cart section, type an active code (e.g. `SEHAT10`) into the **Promo code** input.
3.  **Apply & Checkout**: Click **Apply** to see the discount deducted from your total in real-time, then click **Place Order** to complete your purchase safely!
