# Changelog

## 0.4.2 — 2026-12-23

- Extend the bounded DeepSeek peak calendar through 2027 without changing tariff amounts or backdating existing snapshots.
- Keep disputed compensatory weekdays unpriced during otherwise-peak windows, with localized explanations and preserved usage.
- Add year-rollover, holiday, tariff-boundary, history replay and activation regression coverage.

## 0.4.1 — 2026-11-18

- Fix false sign-in prompts after upgrading Harness: accept both legacy account views and the new `snapshot` / `credentials-changed` event envelope.
- Treat unrecognized account payloads as unsupported instead of signed out, and clear old wallet data on every account update.
- Add regression coverage for the new event shape, signed-in account switches and unknown events; extend the real-runtime check to exercise native account events through the generated sidebar client.

## 0.4.0 — 2026-11-04

- Show the signed-in DeepSeek account balance above the sidebar account menu through the existing authenticated Harness account service.
- Keep top-up and bonus wallets distinct, sum only matching currencies, and retain exact decimal inputs.
- Refresh once per visible minute, offer throttled manual refresh, label stale results, and clear balances on account changes/disconnect.
- Keep balances and credentials out of plugin storage; preserve all existing session cost accounting.
- Add account lifecycle/race tests and bilingual React interaction coverage.

## 0.3.0 — 2026-11-02

- Add a composer dock cost control with session totals, latest completed turn and provider/model breakdowns.
- Reuse settled `localTurnCost` data without changing pricing, storage or accounting; explicitly exclude the running turn.
- Preserve partial-cost, plan-only, unknown-price, separate-currency and inherited-history semantics.
- Support outside-click and Escape dismissal, focus restoration, session-switch reset and viewport-constrained positioning.
- Add DOM interaction coverage and dock registration checks in the real Harness runtime. All 34 tests pass; the generated client was visually checked in light/dark and narrow-window synthetic previews.

## 0.2.0 — 2026-11-01

- Display recorded usage for all Harness routes, including providers without a configured tariff.
- Add verified CNY prices for six Kimi China API models and MiniMax-M3.1-Flash in China.
- Identify Qwen Token Plan, Kimi Coding, ZAI Coding and other bundled subscription routes; show usage without inventing per-call charges.
- Show known subtotals and missing price dimensions, including Kimi K3 cache-write TTL tiers.
- Add exact-route `additionalRates`, `providerModes`, per-row sources and effective dates; preserve the existing full-catalog configuration.
- Rebuild projections with the new schema while preserving historical price snapshots and DeepSeek accounting behavior.
- Verify 29 tests and mixed-provider fixtures in the real Harness Desktop 0.2.1-rc.5 runtime, including catalog upgrade, rendering and replay.

## 0.1.1 — 2026-11-01

- Publish the public npm package as `deepseek-cost-meter`.
- Align bundle and browser module names; derive the browser module ID from package metadata.
- Rebuild and run tests before packing, and document migration from the old `@local` package.
- Preserve pricing, projection and storage identifiers; no accounting behavior changes.

## 0.1.0 — 2026-10-29

Initial community release.

- Show estimated model cost after every completed, failed or interrupted conversation turn.
- Expand per-model input, cache, output and price details with session totals.
- Count recorded retries and avoid double-counting cumulative usage or inherited fork history.
- Keep exact fixed-point amounts and persistent price snapshots.
- Support official DeepSeek routes and configurable provider tariffs.
- Include Chinese and English interface text, unit tests and a local Harness integration check.

Validated on DeepSeek Harness Desktop 0.2.1-rc.3 for macOS. Built-in peak-calendar coverage ends on 2026-12-31. Estimates exclude independent subagents, title generation, tool fees and account adjustments.
