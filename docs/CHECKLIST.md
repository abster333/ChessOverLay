# Checklists

## Load extension (dev)
- [x] `manifest.json` exists and is valid.
- [x] `src/content.js` injected on chess.com.
- [x] Overlay div appears in DevTools Elements.
- [x] Overlay aligns on https://www.chess.com/play/computer.

## Overlay alignment
- [ ] Overlay aligns to board on page load.
- [ ] Overlay tracks window resize.
- [ ] Overlay tracks board flip (white/black).
- [x] Dev-mode toggle (debug outline + badge) implemented.
- [x] On-page debug toggle button implemented.

## Board state access
- [x] Strategy doc created (`docs/BOARD_STATE_STRATEGY.md`).
- [x] Debug probe available via `window.__chessOverlay.probeBoardStateSources()`.
- [x] Move list helper available via `window.__chessOverlay.getMoveList()`.
- [x] Board state helper available via `window.__chessOverlay.getBoardState()`.
- [ ] Board position data can be read reliably.
- [ ] Moves list parsing works in live and analysis.
- [ ] Fallback strategy documented.

## Attack map visualization
- [x] Squares under attack are highlighted.
- [x] Own-protected squares are highlighted.
- [x] Colors are distinguishable and readable.
- [x] Toggle exists for debugging.
- [x] Arrow mode implemented (one arrow per sliding direction).
