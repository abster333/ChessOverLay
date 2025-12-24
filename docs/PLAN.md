# Plan

## Phase 0 - Scaffolding (now)
- [x] Create repo structure and docs.
- [x] Create a minimal MV3 extension.
- [x] Inject an overlay layer on chess.com pages.

## Phase 1 - Stable overlay mount
- [ ] Detect the chess board element reliably.
- [ ] Anchor overlay to the board bounds.
- [ ] Handle resize, zoom, and board flip.
- [x] Add debug toggle and visual boundary outlines.
- [ ] Verify overlay on play/computer, analysis, puzzles, and live play pages.

## Phase 2 - Board state access
- [ ] Evaluate reliable sources of board state:
  - [ ] DOM / accessibility text
  - [ ] In-page JS hooks (fragile)
  - [ ] Canvas detection fallback
- [x] Draft board-state strategy and add a probe utility.
- [ ] Choose a primary strategy and document it.
- [ ] Implement a board state snapshot function.

## Phase 3 - Attack map (good/bad squares)
- [x] Compute attacked squares for both sides.
- [x] Render squares with two-layer coloring.
- [ ] Add legend / toggles.
- [x] Add arrow rendering mode for attacks/defenses.

## Phase 4 - UX polish
- [ ] Add opacity and color theme controls.
- [ ] Add performance guardrails (throttle, idle updates).
- [ ] Add simple settings UI.

## Phase 5 - Safety and compliance
- [ ] Ensure overlays are informational only (no auto-play).
- [ ] Clearly label for analysis/training use.
