# Board State Access Strategy

## Goal
Determine a reliable way to read the current board position and side-to-move from chess.com.

## Candidate sources (ranked)
1. DOM move list / notation (preferred)
   - Parse SAN/PGN from the move list and reconstruct position locally.
   - Pros: stable across board render changes; avoids canvas dependence.
   - Cons: move list may be hidden in some modes or collapsed.

2. Embedded FEN / position attributes
   - Look for `data-fen`, `data-game-fen`, `data-position`, or hidden inputs.
   - Pros: direct position snapshot if present.
   - Cons: may not exist or may be obfuscated.

3. In-page JS state
   - Inspect globals or internal objects that hold the game model.
   - Pros: fast and accurate.
   - Cons: fragile; likely to break with site updates.

4. Canvas inference (fallback)
   - Read pixels or use OCR/vision to detect pieces.
   - Pros: works even if DOM is opaque.
   - Cons: complex and heavy; avoid unless necessary.

## Proposed approach
- First try move list parsing (SAN -> position). If move list is missing, try FEN attributes.
- Keep a small “probe” utility in debug mode to enumerate potential sources.
- Document exact selectors/attributes once confirmed on chess.com.
- Use a local chess rules engine (`src/vendor/chess.js`) to replay SAN and produce FEN.

## Next steps
- Use the probe to capture candidate selectors on:
  - /play/computer
  - /analysis
  - /puzzles
- Decide the primary source and implement a `getBoardState()` function.

## Probe usage
- In DevTools Console, run: `window.__chessOverlay.probeBoardStateSources()`
- Results will print to the console and be saved to `window.__chessOverlay.lastProbe`.

## Move list extraction (initial)
- `window.__chessOverlay.getMoveList()` will log the parsed SAN list and store it in `window.__chessOverlay.lastMoves`.
- `window.__chessOverlay.getBoardState()` will log `{ fen, turn, moveCount, errors }` and store it in `window.__chessOverlay.lastBoardState`.
