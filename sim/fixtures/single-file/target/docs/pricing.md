# Pricing

## Rules

1. Each line is `qty × unit`, rounded to cents.
2. Volume discount on the subtotal: 5% from €500, 10% from €2,000.
3. VAT 24% on the discounted amount.

## Checked figures

Both checked by hand against the calculator on 2026-08-02.

### Nordic Bikes

Quote in `examples/case-a.json`.

| | |
|---|---|
| Subtotal | €670.00 |
| Discount (5%) | −€33.50 |
| VAT 24% | €152.76 |
| **Total** | **€789.26** |

### Harbour Café

The quote as sent:

```json
{
  "customer": "Harbour Café",
  "lines": [
    { "item": "Espresso machine lease (months)", "qty": 6, "unit": 310 },
    { "item": "Barista training", "qty": 2, "unit": 95 }
  ]
}
```

| | |
|---|---|
| Subtotal | €2,050.00 |
| Discount (10%) | −€205.00 |
| VAT 24% | €442.80 |
| **Total** | **€2,287.80** |
