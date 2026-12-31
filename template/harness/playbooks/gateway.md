# Playbook: model gateway

Every AI model call goes through one door, `src/model/gateway.mjs`: each call is logged with its
tokens and cost, the day's spend has a cap, and the provider is a base URL in the settings.

## In the product
- `await call({ task: 'triage', messages, run })` returns `{ text, model, inputTokens, outputTokens,
  costUsd, ms }`. Give every call a `task` kind; with the Model tiers card, the tier table picks the
  model from it. Pass `run` (from `trace.mjs`) to tie the call to its run.
- Never import a provider's SDK or write its address anywhere else. The check names any that do.
- Prompts and answers are never logged; only the model, tokens, cost and time.

## Settings (`harness/ops.json` → `gateway`)
- `shape` (`openai` or `anthropic`), `baseUrl`, `keyEnv` (the name of the variable that holds the
  key; the key itself lives only in the secret store), `model` (the default), `dailyCapUsd`, and
  `prices` (USD per million tokens, input and output, per model).
- **Swapping provider**: change `baseUrl` (and `shape` and `keyEnv` if the new one speaks the other
  format), or set `MODEL_BASE_URL`. No code changes.
- **The cap**: once today's spend (UTC) reaches `dailyCapUsd`, calls are refused with
  `GATEWAY_CAP`, and the first refusal of the day alerts the owner. The product should treat a
  refusal like a provider being down.

## Running the check
- `node harness/bin/gateway.mjs` (in CI, with the other checks): red on missing settings and on
  every model call around the gateway, by file and line (KPI **one-model-path**). It also prints
  today's spend against the cap and any model with no price.
- A direct call the owner wants kept (an evaluation script, say) goes in `gateway.allow`, as a
  decision written down.

## When it is red
- **A call around the gateway**: route it through `call()`. It is a small, clear change for a
  session.
- **Refusals in the log**: the cap was reached. Find the runs that spent it (`traces.mjs`) before
  raising the cap; raising it is the owner's decision.
