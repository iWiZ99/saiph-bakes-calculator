# SAiPH BAKES — Swiggy Commission & GST Calculator

An interactive pricing, settlement, and profitability calculator built for **SAiPH BAKES** (puffs, cakes, breads, cookies, and bakery items).

## How to Run

1. **Open directly**: Double-click [`index.html`](./index.html) in File Explorer to launch it in your browser — no build step or server required.
2. **Or serve locally**:
   ```powershell
   python -m http.server 8080
   ```
   Then open `http://localhost:8080`.

## Features

- **Two calculation modes**:
  - **Find Swiggy Price**: Enter your desired net settlement (₹) to compute the exact and rounded Swiggy menu price.
  - **Find Net Settlement**: Enter an existing Swiggy selling price (₹) to compute deductions, net payout, and profit.
- **Full Swiggy fee & GST modeling**:
  - Swiggy commission (%) + GST on commission (%) (default `32%` and `18%` = `37.76%` effective deduction).
  - Per-item other platform/payment/service charges (₹) + GST on other charges (%).
- **Per-item profitability**:
  - Enter manufacturing cost (₹) to compute estimated profit per item, profit margin on Swiggy price, and return on cost.
- **Menu price rounding options**:
  - `Round up to ₹1`, `Exact price`, `Round up to ₹5`, and `Swiggy _9 ending` (e.g., `₹129`, `₹149`).
- **SAiPH BAKES Menu Pricing Sheet**:
  - Save items to a persistent browser menu table, load sample bakery items, recalculate all rows when fee rates change, export to CSV, or print.

## Formula Reference

Let:
- $D$ = Desired net settlement (₹)
- $c$ = Commission rate (e.g. `0.32`)
- $g_c$ = GST rate on commission (e.g. `0.18`)
- $O$ = Other charges per item (₹)
- $g_o$ = GST rate on other charges (e.g. `0.18`)

$$
\text{Swiggy Price} = \frac{D + O \cdot (1 + g_o)}{1 - c \cdot (1 + g_c)}
$$

## Tests

Run the unit tests using Node.js:

```powershell
node --test calculator.test.js
```
