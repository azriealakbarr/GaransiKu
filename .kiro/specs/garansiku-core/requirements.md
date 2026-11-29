# Requirements: GaransiKu Core Domain Engine (Stage 1)

## Introduction

This spec covers the pure TypeScript domain engine in `src/core/`: retention countdown, severity triage, SLA derivation, two-way ticket closure, offline queue, perceptual-hash duplicate check, BTN developer scorecards, and demo controls. It follows `.kiro/steering/product.md` and `.kiro/steering/tech.md`. No UI, CSS, or effects code is in scope.

## Glossary

- **Core**: the modules under `src/core/`.
- **State**: the `AppState` object managed by the Reducer.
- **Reducer**: `reduce(state, event, now) -> AppState`.
- **effectiveNow**: `now + state.clockOffsetMs`.
- **Unit**: a `UnitPassport` identified by its SiPetruk construction ID.
- **Ticket**: a `DefectTicket`.
- **Queue**: `state.offlineQueue`.
- **Warranty deadline**: `unit.bastSignedAt + unit.retentionDays * DAY_MS`.

## Requirements

### Requirement 1: Pure Core Boundary and Time Injection

**User Story:** As a maintainer, I want the core to be free of environment dependencies, so that every rule is deterministic and testable.

#### Acceptance Criteria

1. THE Core SHALL contain no import from `react`, `react-dom`, or any DOM or Web Storage API (`window`, `document`, `localStorage`, `sessionStorage`, `indexedDB`).
2. THE Core SHALL NOT call `Date.now()` or `new Date()` without arguments.
3. WHEN a Core function needs the current time, THE Core SHALL receive it as an argument `now` (epoch ms).
4. WHEN a time-dependent value is calculated (retention days, SLA status, ticket creation time, resolution time, scorecards), THE Core SHALL use `effectiveNow = now + state.clockOffsetMs`.
5. THE Core SHALL store no derived countdown or SLA status in State.

### Requirement 2: Paspor Rumah Seed and Retention Gauge

**User Story:** As a judge, I want the app to open with realistic data, so that the demo works immediately.

#### Acceptance Criteria

1. WHEN `createInitialState(now)` is called, THE Core SHALL set `clockOffsetMs = 0`, `isOffline = false`, `activeRole = 'BUYER'`, and an empty Queue.
2. WHEN `createInitialState(now)` is called, THE Core SHALL create the active unit `SPK-2026-JB-04819` with `retentionDays = 100` and `bastSignedAt = now - 26 * DAY_MS`, so that `remainingDays` is exactly `74`.
3. WHEN `createInitialState(now)` is called, THE Core SHALL seed ticket `#GK-2026-0142` as `CRITICAL`, `OPEN`, with a floorplan pin and `VERIFIED_ORIGINAL`.
4. WHEN `createInitialState(now)` is called, THE Core SHALL seed ticket `#GK-2026-0138` as `MAJOR`, `AWAITING_BUYER_CONFIRMATION`, with both a before photo and an after photo.
5. WHEN `createInitialState(now)` is called, THE Core SHALL seed ticket `#GK-2026-0119` as `MINOR`, `RESOLVED`, resolved on time.
6. WHEN `createInitialState(now)` is called, THE Core SHALL seed reference ticket `#GK-2026-0089` on a neighboring unit, whose photo hash is 4 bits (94% similarity) away from the `SIMULATE_DUPLICATE_REPORT` preset hash.
7. WHEN `createInitialState(now)` is called, THE Core SHALL seed 4 BTN partner developers whose scorecards cover `HIJAU`, `PANTAU`, and `RISIKO_TINGGI`.
8. THE Core SHALL NOT use the em dash character in any seed text.
9. WHEN `createInitialState(now)` is called with the same `now`, THE Core SHALL return deeply equal results.

### Requirement 3: Dynamic Retention Tone

**User Story:** As a buyer, I want the retention gauge to change color as time runs out.

#### Acceptance Criteria

1. THE `getWarrantyStatus(unit, effectiveNow)` function SHALL compute `remainingDays = clamp(0, retentionDays, Math.ceil((deadlineAt - effectiveNow) / DAY_MS))`.
2. WHEN `remainingDays >= 30`, THE function SHALL return tone `TEAL`.
3. WHEN `7 <= remainingDays <= 29`, THE function SHALL return tone `AMBER`.
4. WHEN `1 <= remainingDays <= 6`, THE function SHALL return tone `RED`.
5. WHEN `remainingDays = 0`, THE function SHALL return tone `EXPIRED`.
6. THE function SHALL return an integer `remainingDays` within `0..retentionDays` for any `effectiveNow`.

### Requirement 4: Severity Triage and Derived SLA Status

**User Story:** As a developer, I want each defect classified by severity with a fixed SLA, so that I can prioritize structural defects.

#### Acceptance Criteria

1. WHEN the draft text matches a structural or safety keyword, THE `classifyDefectDraft(category, description, room)` function SHALL return `CRITICAL`.
2. WHEN the draft text matches no structural keyword and matches a functional keyword, THE function SHALL return `MAJOR`.
3. WHEN the draft text matches neither, THE function SHALL return `MINOR`.
4. THE Core SHALL set SLA durations of 3 days for `CRITICAL`, 7 days for `MAJOR`, and 14 days for `MINOR`.
5. THE function SHALL return the same result for the same input.
6. WHEN a Ticket is `RESOLVED`, THE `getTicketSlaStatus(ticket, effectiveNow)` function SHALL return `RESOLVED_ON_TIME` if `resolvedAt <= slaDeadlineAt`, otherwise `RESOLVED_LATE`.
7. WHEN a Ticket is not `RESOLVED` and `effectiveNow > slaDeadlineAt`, THE function SHALL return `SLA_BREACHED`.
8. WHEN a Ticket is not `RESOLVED`, is not breached, and `slaDeadlineAt - effectiveNow <= 0.25 * slaDurationMs`, THE function SHALL return `APPROACHING_SLA`.
9. OTHERWISE THE function SHALL return `ON_TRACK`.

### Requirement 5: Strict Two-Way Ticket Resolution

**User Story:** As a buyer, I want only my confirmation to close a ticket.

#### Acceptance Criteria

1. WHEN `START_REPAIR` is received for a Ticket in `OPEN` or `REOPENED` with a non-empty assignee, THE Reducer SHALL set the status to `IN_PROGRESS`.
2. WHEN `SUBMIT_REPAIR_PROOF` is received for a Ticket in `IN_PROGRESS` with a valid after-photo fingerprint and URL, THE Reducer SHALL set the status to `AWAITING_BUYER_CONFIRMATION` and store the after photo.
3. THE Reducer SHALL NOT set any Ticket to `RESOLVED` from `START_REPAIR` or `SUBMIT_REPAIR_PROOF`.
4. WHEN `BUYER_CONFIRM_RESOLVE` is received for a Ticket in `AWAITING_BUYER_CONFIRMATION`, THE Reducer SHALL set the status to `RESOLVED` and `resolvedAt = effectiveNow`.
5. WHEN `BUYER_REJECT_REPAIR` is received for a Ticket in `AWAITING_BUYER_CONFIRMATION` with a non-empty reason, THE Reducer SHALL set the status to `REOPENED`, increase `reopenCount` by exactly 1, and keep `slaDeadlineAt` unchanged.
6. WHILE a Ticket is `RESOLVED`, THE Reducer SHALL ignore every event except `RESET_DEMO` for that Ticket.
7. IF a status transition is not listed above, THEN THE Reducer SHALL return the state unchanged.

### Requirement 6: Offline Queue and Warranty Timestamp Protection

**User Story:** As a buyer in an area with weak signal, I want my report to keep its capture time.

#### Acceptance Criteria

1. WHEN `SUBMIT_DEFECT` is received with valid input and `capturedAt <= warranty deadline` and `isOffline` is `true`, THE Reducer SHALL append exactly one item to the Queue with the original `capturedAt` and SHALL NOT add a Ticket.
2. WHEN `SUBMIT_DEFECT` is received with valid input and `capturedAt <= warranty deadline` and `isOffline` is `false`, THE Reducer SHALL append exactly one Ticket.
3. IF `capturedAt > warranty deadline`, THEN THE Reducer SHALL add nothing to `tickets` or the Queue.
4. IF the pin is outside `0..100` or not finite, or `capturedAt` is not finite, or the fingerprint is not 16 hex characters, or the description is empty, THEN THE Reducer SHALL return the state unchanged.
5. WHEN `SYNC_OFFLINE_QUEUE` is received and `isOffline` is `false`, THE Reducer SHALL materialize every Queue item that satisfies `capturedAt <= warranty deadline` as a Ticket with the original `capturedAt`, in queue order, and SHALL empty the Queue.
6. WHEN `SYNC_OFFLINE_QUEUE` is received and `isOffline` is `true`, THE Reducer SHALL return the state unchanged.
7. THE Reducer SHALL validate warranty eligibility only with `capturedAt` and never with the sync time.
8. THE SLA of a materialized Ticket SHALL start at `effectiveNow` of the moment it is created in `tickets`.

### Requirement 7: 64-bit Perceptual Hash Anti-Duplicate Check

**User Story:** As a BTN analyst, I want recycled photos flagged.

#### Acceptance Criteria

1. THE `verifyPhotoFingerprint(fingerprint, existingPhotos)` function SHALL compute `similarityPct = Math.round(((64 - hammingDistance) / 64) * 100)` from 16-hex-character hashes.
2. WHEN the highest similarity is `>= 85`, THE function SHALL return `{ status: 'DUPLICATE_SUSPECTED', similarityPct, matchedTicketId }`.
3. WHEN the highest similarity is `< 85`, THE function SHALL return `{ status: 'VERIFIED_ORIGINAL', similarityPct, matchedTicketId: null }`.
4. WHEN `SIMULATE_DUPLICATE_REPORT` is received and the warranty is still valid, THE Reducer SHALL add a Ticket on the active unit whose verification is `DUPLICATE_SUSPECTED`, `similarityPct = 94`, `matchedTicketId = '#GK-2026-0089'`.
5. WHEN a new before photo or after photo is stored, THE Reducer SHALL verify it against the photos of all other Tickets.

### Requirement 8: BTN Developer Quality Scorecard and Retention Release Gate

**User Story:** As a BTN analyst, I want a score and a release gate per developer.

#### Acceptance Criteria

1. THE `getDeveloperScorecards(state, now)` function SHALL return one scorecard per developer with `score = clamp(0, 100, Math.round(100 - breached*15 - openCritical*10 - duplicates*12 - reopens*5))`, an integer in `0..100`.
2. THE function SHALL return `HIJAU` when `score >= 80`, `openCritical = 0`, and `duplicates = 0`.
3. THE function SHALL return `RISIKO_TINGGI` when `score < 60`, or `openCritical >= 2`, or `duplicates >= 1`.
4. THE function SHALL return `PANTAU` otherwise.
5. THE function SHALL set `retentionReleaseEligible` to `true` only when `openCritical = 0`, active SLA breaches `= 0`, and `duplicates = 0`; in all other cases it SHALL be `false`.
6. THE `getBtnEarlyWarnings(state, now)` function SHALL list one warning for each duplicate-suspected Ticket, one for each active SLA breach, and one for each developer with 2 or more open critical Tickets.

### Requirement 9: Demo Controls and Safety

**User Story:** As a judge, I want deterministic demo controls that never crash.

#### Acceptance Criteria

1. WHEN `FAST_FORWARD` is received with a finite `deltaMs > 0`, THE Reducer SHALL add `deltaMs` to `clockOffsetMs`.
2. IF `deltaMs` is not finite or `deltaMs <= 0`, THEN THE Reducer SHALL return the state unchanged.
3. WHEN `SET_ACTIVE_ROLE` is received with `BUYER`, `DEVELOPER`, or `BTN`, THE Reducer SHALL set `activeRole`.
4. WHEN `SELECT_UNIT_BY_SIPETRUK` is received with a known SiPetruk ID, THE Reducer SHALL set the active unit.
5. IF the SiPetruk ID or `ticketId` is unknown, THEN THE Reducer SHALL return the state unchanged.
6. WHEN `SET_OFFLINE_MODE` is received with a boolean, THE Reducer SHALL set `isOffline`.
7. WHEN `RESET_DEMO` is received, THE Reducer SHALL return a value deeply equal to `createInitialState(now)` for any state.
8. THE Reducer SHALL NOT throw for any valid or invalid event sequence.
9. THE Core SHALL be verified with `fast-check` sequences of 15 to 50 events for the 10 invariants in `tech.md`.
