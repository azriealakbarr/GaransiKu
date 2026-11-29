# Design: GaransiKu Core Domain Engine

## Module layout and dependency order

```text
types.ts  ->  verification.ts  ->  initial.ts  ->  reducer.ts  ->  selectors.ts
```

`reducer.ts` imports `selectors.ts` only for `getWarrantyStatus`-style shared helpers where needed; `selectors.ts` imports types and `verification.ts` only. No file imports from outside `src/core`.

| File | Responsibility |
| --- | --- |
| `types.ts` | Constants (`DAY_MS`, SLA days), domain types, `AppEvent` union |
| `verification.ts` | `hammingDistance`, `similarityPct`, `verifyPhotoFingerprint`, `classifyDefectDraft`, `isValidHash64` |
| `initial.ts` | `createInitialState(now)`, seed hashes, `SIMULATED_DUPLICATE_HASH` |
| `reducer.ts` | `reduce(state, event, now)` |
| `selectors.ts` | `getEffectiveNow`, `getActiveUnit`, `getWarrantyStatus`, `getTicketSlaStatus`, `getDeveloperScorecards`, `getBtnEarlyWarnings` |

## State model

`AppState`: `activeRole`, `activeSipetrukId`, `units`, `developers`, `tickets`, `offlineQueue`, `isOffline`, `clockOffsetMs`, `nextTicketSeq`, `nextQueueSeq`.

- Ticket status and SLA are separate: SLA status is never stored.
- A `DefectTicket` stores `slaDurationMs` and `slaDeadlineAt = createdAt + slaDurationMs`, `capturedAt`, `resolvedAt`, `reopenCount`, `beforePhoto`, `afterPhoto`.
- A `PhotoEvidence` stores `hash64`, `photoUrl`, `capturedAt`, `verification`.

## Decisions

- **Time anchor of SLA.** `createdAt = effectiveNow` at the moment the ticket enters `tickets` (online submit or sync). `capturedAt` is kept separately and is the only value used for warranty eligibility.
- **Invalid events.** The reducer returns the same `state` reference. A top-level `try/catch` and a `Number.isFinite(now)` guard are a safety net, not the primary validation.
- **Scorecard signature.** `getDeveloperScorecards(state, now)` takes `now` because SLA status needs `effectiveNow`.
- **Scorecard counts.** `breachedTicketCount` counts tickets whose SLA status is `SLA_BREACHED` or `RESOLVED_LATE`. `activeBreachedCount` counts only `SLA_BREACHED`. `duplicateAlertCount` counts tickets whose before or after photo is `DUPLICATE_SUSPECTED`. `openCriticalCount` counts `CRITICAL` tickets not `RESOLVED`.
- **Simulated duplicate.** `SIMULATE_DUPLICATE_REPORT` verifies only against `#GK-2026-0089`, so the result is always 94%, even after repeated clicks. It follows the same warranty rule and ignores `isOffline` (it is a demo trigger that must show a result immediately).
- **Seed extras.** Besides the 4 required tickets, a few tickets for the other 3 developers are seeded so that the three risk tiers appear. Hashes are fixed constants with pairwise similarity below 85%.
- **Early warnings.** Kinds: `DUPLICATE_PHOTO`, `SLA_BREACHED`, `CRITICAL_SPIKE`. Texts use objective Indonesian labels and no em dash.
- **Repair proof precondition.** `SUBMIT_REPAIR_PROOF` requires `IN_PROGRESS`, so a developer must run `START_REPAIR` first.

## Testing strategy

- Unit tests per requirement in `verification.test.ts`, `initial.test.ts`, `selectors.test.ts`, `reducer.test.ts`.
- `reducer.test.ts` also holds the `fast-check` sequence tests (15 to 50 events) checking the 10 invariants after every step, plus a garbage-event test.
- A static test scans `src/core/*.ts` (non-test) for forbidden imports, `Date.now`, `new Date()` and em dash.
