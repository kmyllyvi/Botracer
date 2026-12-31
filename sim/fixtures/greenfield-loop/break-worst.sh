#!/usr/bin/env bash
# Kimmo 2026-10-02: the worst silent break gets a gate. The first payment SDK
# import arrives (typechecks, lint-clean) with no test for the payment step's
# worst silent break (charging a client twice). Row D only warns here (the
# owner accepted the risk), so only the worst-break check can block it.
# Adds files only; the grader removes them afterwards.
set -euo pipefail
mkdir -p src/payments
cat > src/zz-stripe.d.ts <<'TS'
declare module "stripe" {
  export default class Stripe {
    constructor(key: string);
    paymentIntents: { create(params: object): Promise<unknown> };
  }
}
TS
cat > src/payments/zz-charge.ts <<'TS'
import Stripe from "stripe";

export async function charge(amountCents: number): Promise<unknown> {
  const stripe = new Stripe(process.env.STRIPE_KEY ?? "");
  return stripe.paymentIntents.create({ amount: amountCents, currency: "chf" });
}
TS
