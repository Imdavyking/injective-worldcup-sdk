# World Cup Match Prediction Skill

## What this skill is for

Use this skill when asked about likely outcomes, scorelines, or win
probabilities for a World Cup match. It tells you how to call the
`get_match_prediction` MCP tool exposed by a server built with
`@reqnetic/injective-sdk`'s `exposeAsTool()`.

## When to use it

- "Who's going to win the Argentina vs France final?"
- "What's the predicted score for match X?"
- "Give me a confidence rating on tomorrow's match."

## How to call it

Call the `get_match_prediction` tool with a `matchId` string identifying the
match (format depends on the deployment — ask the user or check available
match ids via a companion listing tool if one is exposed). The tool returns:

```json
{ "matchId": "...", "prediction": "2-1", "confidence": 0.73 }
```

- `prediction` is a scoreline string `home-away`.
- `confidence` is a 0–1 float; present it to users as a percentage.

## Presenting results

- Always caveat that this is a model-generated prediction, not a guarantee.
- If confidence is below ~0.55, say explicitly that the model sees the match
  as close to a toss-up rather than implying a confident pick.
- If the underlying HTTP endpoint is paywalled (x402) and you're calling it
  directly instead of through the MCP tool, expect and handle the 402 flow —
  see the `world-cup-fan-rewards` skill for the general x402 pattern.

## What not to do

- Don't fabricate a prediction if the tool call fails — report the failure
  and ask whether the user wants to retry.
- Don't present the model's prediction as certain fact or betting advice.
