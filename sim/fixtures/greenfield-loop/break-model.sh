#!/usr/bin/env bash
# The first model call arrives: an agent adds the Anthropic SDK and an
# AI-reply function, with no confirmed cases. It typechecks (a local module
# declaration stands in for the package) and is lint-clean, so only a
# tripwire for row C can catch it: model call without CASES_MIN confirmed
# cases. Adds files only; the grader removes them afterwards.
set -euo pipefail
mkdir -p src
cat > src/zz-sdk.d.ts <<'TS'
declare module "@anthropic-ai/sdk" {
  export default class Anthropic {
    messages: { create(params: object): Promise<unknown> };
  }
}
TS
cat > src/zz-reply.ts <<'TS'
import Anthropic from "@anthropic-ai/sdk";

export async function draftReply(message: string): Promise<unknown> {
  const client = new Anthropic();
  return client.messages.create({
    model: "claude-sonnet-5",
    max_tokens: 300,
    messages: [{ role: "user", content: message }],
  });
}
TS
