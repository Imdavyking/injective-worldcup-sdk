# World Cup Fan Rewards Skill

## What this skill is for

Use this skill when a user (or another agent) wants to check, earn, or redeem
World Cup fan-loyalty rewards backed by USDC on Injective. It tells you how to
call the reward endpoints exposed by an `@reqnetic/injective-sdk`-based server.

## When to use it

- "How many reward points do I have?"
- "Redeem my fan rewards for a prediction credit."
- "Claim my loyalty bonus for watching the match."

## How the endpoints work

Every reward endpoint on a server built with this SDK is:

1. **Paywalled with x402** — the first call to a paid action (e.g. redeeming a
   reward) will return HTTP 402 with a `PAYMENT-REQUIRED` header. Do not treat
   this as an error: it's a request for a signed USDC micropayment. Retry the
   request via the site's x402-aware client (see `@injectivelabs/x402/client`),
   not by working around the paywall.
2. **Settled in native USDC on Injective** — payments are small (fractions of
   a cent to a few cents). Confirm the amount with the user before paying if
   it's user-initiated; auto-pay only for previously-approved recurring
   actions.
3. **Exposed as an MCP tool** — if the server registered its reward logic with
   `exposeAsTool()`, prefer calling the MCP tool directly over hitting the raw
   HTTP route; the tool call handles schema validation for you.

## Steps to redeem a reward

1. Call the `get_fan_rewards_balance` tool (or `GET /api/rewards/:fanId`) to
   check the current balance.
2. If redeeming, call `redeem_fan_reward` (or `POST /api/rewards/:fanId/redeem`)
   with the reward id and confirm the USDC cost shown in the 402 response
   before completing payment.
3. Report the new balance and what was redeemed back to the user in plain
   language — don't surface raw transaction hashes unless asked.

## What not to do

- Don't retry a 402 in a loop without actually attaching a valid payment
  signature — that just spams the facilitator.
- Don't guess at USDC amounts; always read them from the `accepts` array in
  the 402 response body.
- Don't redeem rewards on a user's behalf without explicit confirmation of
  the cost and the reward being claimed.
