# Tasks: GaransiKu Core Domain Engine

- [x] 1. Implement `src/core/types.ts` (Requirements 1, 2, 4)
  - Constants, domain types, `AppEvent` union.
- [x] 2. Implement `src/core/verification.ts` (Requirements 4, 7)
  - Hamming similarity, `verifyPhotoFingerprint`, `classifyDefectDraft`.
  - [x] 2.1 Write `verification.test.ts`.
- [x] 3. Implement `src/core/initial.ts` (Requirement 2)
  - [x] 3.1 Write `initial.test.ts`.
- [x] 4. Implement `src/core/reducer.ts` (Requirements 5, 6, 7, 9)
  - [x] 4.1 Write `reducer.test.ts` unit tests.
  - [x] 4.2 Write `reducer.property.test.ts` with `fast-check` sequences (15 to 50 events) for the 10 invariants.
- [x] 5. Implement `src/core/selectors.ts` (Requirements 3, 4, 8)
  - [x] 5.1 Write `selectors.test.ts`.
- [x] 6. Write `purity.test.ts` for Requirement 1 (no forbidden imports, no `Date.now`, no em dash).
- [x] 7. Create `.github/workflows/ci.yml` without `--passWithNoTests` (the file did not exist in the repo).
- [x] 8. Run `npx vitest run` and `npx tsc --noEmit`; both must pass.
