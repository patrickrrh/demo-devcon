# Project Context: Simple Food Ordering App

## Overview
A lightweight food ordering web application ("Makanan Bergizi") that allows users to browse a menu, add items to a cart, and place an order.

## Tech Stack
*   **Frontend**: React (Vite-based structure implied), vanilla CSS (`App.css`).
*   **Backend**: Node.js, Express.js.
*   **Data**: In-memory mock data (no actual database configured yet).

## Architecture
*   **Backend (`/backend/server.js`)**: 
    *   Exposes `GET /api/menu` to serve food items.
    *   Exposes `POST /api/orders` to receive and store incoming orders in memory.
*   **Frontend (`/frontend/src/App.jsx`)**: 
    *   Fetches and displays the menu grid.
    *   Manages local cart state (item quantities, additions/removals, total calculation).
    *   Submits the final cart payload to the backend.

## Current State & Next Steps
*   The core browsing and checkout flow is functional.
*   **Upcoming Feature**: Implementing **Promo Code support** on the checkout page (requiring validation, percentage discounts, and order summary updates) as defined in `requirement.md`.

---

### Research Agent

Read requirement.md.

Act as a Senior Software Architect.

Analyze:

1. impacted modules
2. reusable components
3. architectural concerns
4. implementation recommendation

Do NOT implement code.

Output markdown only.

---

### Builder Agent

Read requirement.md.

Act as Senior Full Stack Engineer.

Generate:

1. backend changes
2. frontend changes
3. API contract
4. impacted files
5. implementation plan

Reuse existing architecture.

---

### Tester Agent

Read requirement.md.

Act as Senior QA Engineer.

Generate:

1. functional test cases
2. edge cases
3. regression risks
4. performance concerns

---

### Docs Agent

Read requirement.md.

Act as Technical Writer.

Generate:

1. PR description
2. QA checklist
3. release notes

Professional engineering style.