# NexBank — Account Management System

A browser-based **Account Management System** built with **plain HTML, CSS, and JavaScript**. It demonstrates core banking operations using classic **OOP concepts** (polymorphism, encapsulation, singletons) and data structures (**Stack** for Undo and **Queue** for Service Requests).

---

## Features

### ✅ Account Management
- Create **Savings** and **Current** accounts
- Each account gets a generated **account number (NBxxxxxxxxx)**
- Sidebar lists all customers and balances

### ✅ Banking Operations
- **Deposit**
- **Withdraw**
  - Savings: standard balance checks
  - Current: supports **overdraft limit**
- **Apply Interest** (Savings only)

### ✅ Transaction History
- Full transaction statement per account
- Undo last transaction using a **LIFO stack**
- Sort by **Date** or **Amount**

### ✅ Dashboard & Reports
- System overview:
  - Total accounts
  - Total deposits
  - Total transactions
- Reports section with:
  - Total deposits/withdrawals
  - Interest paid out
  - Top-ranked customers by balance

### ✅ Service Queue
- FIFO queue for service requests (Loan/KYC/Dispute/etc.)
- Process next request in order

---

## Tech Stack
- **Frontend:** HTML, CSS, Vanilla JavaScript
- **No frameworks / no backend**
- Uses modern JavaScript features like:
  - Private class fields (`#`)
  - Classes & inheritance
  - Singleton pattern

---

## Project Structure
- `index.html` — UI + page layout
- `css/style.css` — styling
- `js/app.js` — application logic (banking models + UI rendering)

---

## How to Run
1. Ensure all folders are present:
   - `css/`
   - `js/`
2. Open:
   - `index.html`

---

## Key Implementation Highlights
- **Encapsulation:** private balance, transaction history, and undo stack inside account classes
- **Polymorphism:** `SavingsAccount` and `CurrentAccount` override account type + specific behaviors
- **Singleton:** `Bank` class manages global state of accounts + queues
- **Data Structures:**
  - `TransactionStack` (LIFO) for **Undo**
  - `ServiceQueue` (FIFO) for **Service Queue**

---

## Notes
This is a UI/logic demo project (in-memory state). Refreshing the page resets data. Demo data is seeded automatically on load.

---

## Contact
Feel free to connect with me on LinkedIn and share feedback about improvements or enhancements!
