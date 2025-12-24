# Notes

## Constraints
- Chess.com renders boards with canvas and internal JS state.
- DOM scraping may be limited and can change.
- Hooking internal JS is fragile and can break on site updates.

## Initial overlay approach
- Use a content script to insert a transparent overlay div.
- Keep it positioned above the board via `getBoundingClientRect()`.
- All overlay visuals are pointer-events: none.

## Visual strategy
- Start with colored squares (semi-transparent fills).
- Consider optional arrows later.

## Board state discovery
- Debug helper is exposed as `window.__chessOverlay.probeBoardStateSources()`.
- Results are logged in the console and stored at `window.__chessOverlay.lastProbe`.
- Use it in DevTools Console to locate candidate move lists or FEN attributes.

## Board state reconstruction
- Uses `src/vendor/chess.js` to replay SAN from the move list into a FEN snapshot.
