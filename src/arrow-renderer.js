(() => {
  if (window.__chessOverlayArrow) return;

  const ARROW_ID = "chess-overlay-arrows";
  const FRIENDLY_PAWN_COLOR = "rgba(60, 200, 120, 0.65)";
  const FRIENDLY_BISHOP_COLOR = "rgba(90, 230, 90, 0.65)";
  const FRIENDLY_QUEEN_COLOR = "rgba(70, 210, 150, 0.65)";
  const FRIENDLY_ROOK_COLOR = "rgba(80, 220, 110, 0.65)";
  const FRIENDLY_KNIGHT_COLOR = "rgba(70, 200, 170, 0.65)";
  const ENEMY_PAWN_COLOR = "rgba(220, 70, 70, 0.65)";
  const ENEMY_BISHOP_COLOR = "rgba(250, 90, 90, 0.65)";
  const ENEMY_QUEEN_COLOR = "rgba(235, 110, 110, 0.65)";
  const ENEMY_ROOK_COLOR = "rgba(245, 80, 80, 0.65)";
  const ENEMY_KNIGHT_COLOR = "rgba(230, 100, 120, 0.65)";

  const DIAGONAL_OFFSETS = {
    queen: 0,
    bishop: -0.12,
    pawn: 0.12
  };

  const ORTHOGONAL_OFFSETS = {
    queen: 0,
    rook: -0.06
  };

  const clampOffset = (value, length) => {
    if (!value) return 0;
    const maxByLength = length * 0.3;
    const maxOffset = Math.min(Math.abs(value), 0.18, maxByLength);
    return Math.sign(value) * maxOffset;
  };

  const getHeadSize = (_piece, length) => ({
    headLength: Math.min(0.2, length * 0.35),
    headWidth: 0.14
  });
  const getPawnShorten = () => 0.4;
  const getShorten = (piece) => (piece === "pawn" ? 0.4 : 0.4);
  const getStartGap = (piece) => (piece === "pawn" ? 0.18 : 0.12);
  let gradientCounter = 0;

  const inBounds = (file, rank) => file >= 0 && file < 8 && rank >= 0 && rank < 8;

  const indexToSquare = (file, rank) =>
    String.fromCharCode(97 + file) + (rank + 1);

  const squareToSvgPoint = (square) => {
    const file = square.charCodeAt(0) - 97;
    const rank = parseInt(square[1], 10) - 1;
    const x = file + 0.5;
    const y = 7 - rank + 0.5;
    return { x, y };
  };

  const squareToIndex = (square) => ({
    file: square.charCodeAt(0) - 97,
    rank: parseInt(square[1], 10) - 1
  });

  const isBetween = (start, end, value) =>
    (value - start) * (value - end) <= 0;

  const getPawnArrows = (board, color) => {
    const arrows = [];
    for (let rank = 0; rank < 8; rank += 1) {
      for (let file = 0; file < 8; file += 1) {
        const piece = board[rank][file];
        if (!piece) continue;
        const pieceColor = piece === piece.toUpperCase() ? "w" : "b";
        if (pieceColor !== color) continue;
        if (piece.toLowerCase() !== "p") continue;

        const from = indexToSquare(file, rank);
        const dir = color === "w" ? 1 : -1;
        [
          [file - 1, rank + dir],
          [file + 1, rank + dir]
        ].forEach(([f, r]) => {
          if (inBounds(f, r)) {
            const to = indexToSquare(f, r);
            arrows.push({
              from,
              to,
              toOccupied: Boolean(board[r][f]),
              piece: "pawn",
              direction: "diagonal",
              df: f - file,
              dr: r - rank
            });
          }
        });
      }
    }
    return arrows;
  };

  const getBishopArrows = (board, color) => {
    const arrows = [];
    for (let rank = 0; rank < 8; rank += 1) {
      for (let file = 0; file < 8; file += 1) {
        const piece = board[rank][file];
        if (!piece) continue;
        const pieceColor = piece === piece.toUpperCase() ? "w" : "b";
        if (pieceColor !== color) continue;
        if (piece.toLowerCase() !== "b") continue;

        const from = indexToSquare(file, rank);
        const directions = [
          [1, 1],
          [1, -1],
          [-1, 1],
          [-1, -1]
        ];
        directions.forEach(([df, dr]) => {
          let f = file + df;
          let r = rank + dr;
          let last = null;
          let lastOccupied = false;
          while (inBounds(f, r)) {
            last = indexToSquare(f, r);
            if (board[r][f]) {
              lastOccupied = true;
              break;
            }
            f += df;
            r += dr;
          }
          if (last) {
            arrows.push({
              from,
              to: last,
              toOccupied: lastOccupied,
              piece: "bishop",
              direction: "diagonal",
              df,
              dr
            });
          }
        });
      }
    }
    return arrows;
  };

  const getQueenArrows = (board, color) => {
    const arrows = [];
    for (let rank = 0; rank < 8; rank += 1) {
      for (let file = 0; file < 8; file += 1) {
        const piece = board[rank][file];
        if (!piece) continue;
        const pieceColor = piece === piece.toUpperCase() ? "w" : "b";
        if (pieceColor !== color) continue;
        if (piece.toLowerCase() !== "q") continue;

        const from = indexToSquare(file, rank);
        const directions = [
          [1, 1],
          [1, -1],
          [-1, 1],
          [-1, -1],
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1]
        ];
        directions.forEach(([df, dr]) => {
          let f = file + df;
          let r = rank + dr;
          let last = null;
          let lastOccupied = false;
          while (inBounds(f, r)) {
            last = indexToSquare(f, r);
            if (board[r][f]) {
              lastOccupied = true;
              break;
            }
            f += df;
            r += dr;
          }
          if (last) {
            arrows.push({
              from,
              to: last,
              toOccupied: lastOccupied,
              piece: "queen",
              direction: df === 0 || dr === 0 ? "orthogonal" : "diagonal",
              df,
              dr
            });
          }
        });
      }
    }
    return arrows;
  };

  const getRookArrows = (board, color) => {
    const arrows = [];
    for (let rank = 0; rank < 8; rank += 1) {
      for (let file = 0; file < 8; file += 1) {
        const piece = board[rank][file];
        if (!piece) continue;
        const pieceColor = piece === piece.toUpperCase() ? "w" : "b";
        if (pieceColor !== color) continue;
        if (piece.toLowerCase() !== "r") continue;

        const from = indexToSquare(file, rank);
        const directions = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1]
        ];
        directions.forEach(([df, dr]) => {
          let f = file + df;
          let r = rank + dr;
          let last = null;
          let lastOccupied = false;
          while (inBounds(f, r)) {
            last = indexToSquare(f, r);
            if (board[r][f]) {
              lastOccupied = true;
              break;
            }
            f += df;
            r += dr;
          }
          if (last) {
            arrows.push({
              from,
              to: last,
              toOccupied: lastOccupied,
              piece: "rook",
              direction: "orthogonal",
              df,
              dr
            });
          }
        });
      }
    }
    return arrows;
  };

  const getKnightArrows = (board, color) => {
    const arrows = [];
    const jumps = [
      [1, 2],
      [2, 1],
      [2, -1],
      [1, -2],
      [-1, -2],
      [-2, -1],
      [-2, 1],
      [-1, 2]
    ];
    for (let rank = 0; rank < 8; rank += 1) {
      for (let file = 0; file < 8; file += 1) {
        const piece = board[rank][file];
        if (!piece) continue;
        const pieceColor = piece === piece.toUpperCase() ? "w" : "b";
        if (pieceColor !== color) continue;
        if (piece.toLowerCase() !== "n") continue;

        const from = indexToSquare(file, rank);
        jumps.forEach(([df, dr]) => {
          const f = file + df;
          const r = rank + dr;
          if (!inBounds(f, r)) return;
          const to = indexToSquare(f, r);
          arrows.push({
            from,
            to,
            toOccupied: Boolean(board[r][f]),
            piece: "knight",
            direction: "knight",
            df,
            dr
          });
        });
      }
    }
    return arrows;
  };

  const ensureArrowLayer = (root) => {
    let svg = root.querySelector(`#${ARROW_ID}`);
    if (svg) return svg;

    svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.id = ARROW_ID;
    svg.setAttribute("viewBox", "0 0 8 8");
    svg.setAttribute("preserveAspectRatio", "none");
    svg.style.position = "absolute";
    svg.style.inset = "0";
    svg.style.width = "100%";
    svg.style.height = "100%";
    svg.style.pointerEvents = "none";
    root.appendChild(svg);
    return svg;
  };

  const ensureDefs = (svg) => {
    let defs = svg.querySelector("defs");
    if (!defs) {
      defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
      svg.appendChild(defs);
    }
    return defs;
  };

  const clearGradients = (svg) => {
    if (!svg) return;
    svg.querySelectorAll(".overlay-gradient").forEach((node) => node.remove());
  };

  const setVisible = (root, visible) => {
    if (!root) return;
    const svg = ensureArrowLayer(root);
    svg.style.display = visible ? "block" : "none";
    if (!visible) {
      clearArrows(root);
    }
  };

  const clearArrows = (root) => {
    if (!root) return;
    const svg = root.querySelector(`#${ARROW_ID}`);
    if (!svg) return;
    svg.querySelectorAll(".overlay-arrow").forEach((node) => node.remove());
    clearGradients(svg);
  };

  const renderPawnBishopArrows = ({
    root,
    board,
    ourColor,
    suppressedFrom = null,
    enabledPieces = null,
    focusSquare = null
  }) => {
    if (!root || !board) return;
    const svg = ensureArrowLayer(root);
    svg.style.display = "block";
    clearArrows(root);
    gradientCounter = 0;
    const defs = ensureDefs(svg);

    const isPieceEnabled = (piece) => enabledPieces?.[piece] !== false;

    const arrowInteractsSquare = (arrow, target) => {
      if (!target) return true;
      if (arrow.from === target || arrow.to === target) return true;
      if (!arrow.direction || arrow.direction === "knight") return false;

      const from = squareToIndex(arrow.from);
      const to = squareToIndex(arrow.to);
      const targetIdx = squareToIndex(target);

      if (arrow.direction === "orthogonal") {
        if (from.file === to.file && targetIdx.file === from.file) {
          return isBetween(from.rank, to.rank, targetIdx.rank);
        }
        if (from.rank === to.rank && targetIdx.rank === from.rank) {
          return isBetween(from.file, to.file, targetIdx.file);
        }
        return false;
      }

      if (arrow.direction === "diagonal") {
        const df = targetIdx.file - from.file;
        const dr = targetIdx.rank - from.rank;
        if (Math.abs(df) !== Math.abs(dr)) return false;
        const stepF = Math.sign(to.file - from.file);
        const stepR = Math.sign(to.rank - from.rank);
        if (Math.sign(df) !== stepF || Math.sign(dr) !== stepR) return false;
        return (
          isBetween(from.file, to.file, targetIdx.file) &&
          isBetween(from.rank, to.rank, targetIdx.rank)
        );
      }

      return false;
    };

    const friendly = [
      ...getPawnArrows(board, ourColor),
      ...getBishopArrows(board, ourColor),
      ...getQueenArrows(board, ourColor),
      ...getRookArrows(board, ourColor),
      ...getKnightArrows(board, ourColor)
    ].filter((arrow) =>
      focusSquare
        ? arrowInteractsSquare(arrow, focusSquare)
        : isPieceEnabled(arrow.piece)
    );
    const enemy = [
      ...getPawnArrows(board, ourColor === "w" ? "b" : "w"),
      ...getBishopArrows(board, ourColor === "w" ? "b" : "w"),
      ...getQueenArrows(board, ourColor === "w" ? "b" : "w"),
      ...getRookArrows(board, ourColor === "w" ? "b" : "w"),
      ...getKnightArrows(board, ourColor === "w" ? "b" : "w")
    ].filter((arrow) =>
      focusSquare
        ? arrowInteractsSquare(arrow, focusSquare)
        : isPieceEnabled(arrow.piece)
    );

    const getStroke = (type, piece) => {
      if (type === "friendly") {
        if (piece === "bishop") return FRIENDLY_BISHOP_COLOR;
        if (piece === "queen") return FRIENDLY_QUEEN_COLOR;
        if (piece === "rook") return FRIENDLY_ROOK_COLOR;
        if (piece === "knight") return FRIENDLY_KNIGHT_COLOR;
        return FRIENDLY_PAWN_COLOR;
      }
      if (piece === "bishop") return ENEMY_BISHOP_COLOR;
      if (piece === "queen") return ENEMY_QUEEN_COLOR;
      if (piece === "rook") return ENEMY_ROOK_COLOR;
      if (piece === "knight") return ENEMY_KNIGHT_COLOR;
      return ENEMY_PAWN_COLOR;
    };

    const getOffset = (direction, piece) => {
      if (direction === "orthogonal") {
        return ORTHOGONAL_OFFSETS[piece] ?? 0;
      }
      return DIAGONAL_OFFSETS[piece] ?? 0;
    };

    const drawKnight = (arrow, type) => {
      const group = document.createElementNS("http://www.w3.org/2000/svg", "g");
      group.classList.add("overlay-arrow");
      const start = squareToSvgPoint(arrow.from);
      const end = squareToSvgPoint(arrow.to);
      const dx = end.x - start.x;
      const dy = end.y - start.y;
      const stroke = getStroke(type, arrow.piece);

      const strokeWidth = 0.06;
      const capRadius = strokeWidth / 2;
      const startGap = Math.max(0, getStartGap(arrow.piece) - capRadius);
      const shortenToEdge = getShorten(arrow.piece);

      const primaryIsX = Math.abs(dx) >= Math.abs(dy);
      const leg1Dir = primaryIsX
        ? { x: Math.sign(dx), y: 0 }
        : { x: 0, y: Math.sign(dy) };
      const leg2Dir = primaryIsX
        ? { x: 0, y: Math.sign(dy) }
        : { x: Math.sign(dx), y: 0 };

      const leg1Len = primaryIsX ? Math.abs(dx) : Math.abs(dy);
      const leg2LenRaw = primaryIsX ? Math.abs(dy) : Math.abs(dx);
      const leg2Len = leg2LenRaw > shortenToEdge ? leg2LenRaw - shortenToEdge : leg2LenRaw;

      const startX = start.x;
      const startY = start.y;
      const line1StartX = startX + leg1Dir.x * startGap;
      const line1StartY = startY + leg1Dir.y * startGap;
      const turnX = startX + leg1Dir.x * leg1Len;
      const turnY = startY + leg1Dir.y * leg1Len;
      const endX = turnX + leg2Dir.x * leg2Len;
      const endY = turnY + leg2Dir.y * leg2Len;

      if (leg1Len > startGap + 0.001) {
        const gradientId = `arrow-grad-${gradientCounter++}`;
        const gradient = document.createElementNS("http://www.w3.org/2000/svg", "linearGradient");
        gradient.classList.add("overlay-gradient");
        gradient.setAttribute("id", gradientId);
        gradient.setAttribute("gradientUnits", "userSpaceOnUse");
        gradient.setAttribute("x1", line1StartX);
        gradient.setAttribute("y1", line1StartY);
        gradient.setAttribute("x2", turnX);
        gradient.setAttribute("y2", turnY);

        const startStop = document.createElementNS("http://www.w3.org/2000/svg", "stop");
        startStop.setAttribute("offset", "0%");
        startStop.setAttribute("stop-color", stroke);
        startStop.setAttribute("stop-opacity", "0.15");
        gradient.appendChild(startStop);

        const midStop = document.createElementNS("http://www.w3.org/2000/svg", "stop");
        midStop.setAttribute("offset", "35%");
        midStop.setAttribute("stop-color", stroke);
        midStop.setAttribute("stop-opacity", "0.7");
        gradient.appendChild(midStop);

        const endStop = document.createElementNS("http://www.w3.org/2000/svg", "stop");
        endStop.setAttribute("offset", "100%");
        endStop.setAttribute("stop-color", stroke);
        endStop.setAttribute("stop-opacity", "1");
        gradient.appendChild(endStop);

        defs.appendChild(gradient);

        const line1 = document.createElementNS("http://www.w3.org/2000/svg", "line");
        line1.setAttribute("x1", line1StartX);
        line1.setAttribute("y1", line1StartY);
        line1.setAttribute("x2", turnX);
        line1.setAttribute("y2", turnY);
        line1.setAttribute("stroke-width", strokeWidth);
        line1.setAttribute("stroke", `url(#${gradientId})`);
        line1.setAttribute("stroke-linecap", "round");
        group.appendChild(line1);
      }

      const { headLength, headWidth } = getHeadSize(arrow.piece, leg2Len);
      const line2Len = leg2Len > headLength ? leg2Len - headLength : 0;
      if (line2Len > 0.001) {
        const line2 = document.createElementNS("http://www.w3.org/2000/svg", "line");
        line2.setAttribute("x1", turnX);
        line2.setAttribute("y1", turnY);
        line2.setAttribute("x2", turnX + leg2Dir.x * line2Len);
        line2.setAttribute("y2", turnY + leg2Dir.y * line2Len);
        line2.setAttribute("stroke-width", strokeWidth);
        line2.setAttribute("stroke", stroke);
        line2.setAttribute("stroke-linecap", "round");
        group.appendChild(line2);
      }

      if (leg2Len > 0.001) {
        const tipX = endX;
        const tipY = endY;
        const baseX = tipX - leg2Dir.x * headLength;
        const baseY = tipY - leg2Dir.y * headLength;
        const perpX = -leg2Dir.y;
        const perpY = leg2Dir.x;
        const extendedBaseX = baseX - leg2Dir.x * capRadius;
        const extendedBaseY = baseY - leg2Dir.y * capRadius;
        const leftX = extendedBaseX + (perpX * headWidth) / 2;
        const leftY = extendedBaseY + (perpY * headWidth) / 2;
        const rightX = extendedBaseX - (perpX * headWidth) / 2;
        const rightY = extendedBaseY - (perpY * headWidth) / 2;

        const head = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
        head.setAttribute(
          "points",
          `${tipX},${tipY} ${leftX},${leftY} ${rightX},${rightY}`
        );
        head.setAttribute("fill", stroke);
        group.appendChild(head);
      }

      svg.appendChild(group);
    };

    const draw = (arrow, type) => {
      if (suppressedFrom && arrow.from === suppressedFrom) return;
      if (arrow.piece === "knight") {
        drawKnight(arrow, type);
        return;
      }
      const group = document.createElementNS("http://www.w3.org/2000/svg", "g");
      group.classList.add("overlay-arrow");
      const start = squareToSvgPoint(arrow.from);
      const end = squareToSvgPoint(arrow.to);
      let x2 = end.x;
      let y2 = end.y;
      const dx = end.x - start.x;
      const dy = end.y - start.y;
      const length = Math.hypot(dx, dy);

      const stroke = getStroke(type, arrow.piece);
      const rawOffset = getOffset(arrow.direction, arrow.piece);
      const desiredOffset =
        arrow.direction === "diagonal" && arrow.df
          ? rawOffset * Math.sign(arrow.df)
          : rawOffset;

      const dx2 = x2 - start.x;
      const dy2 = y2 - start.y;
      const length2 = Math.hypot(dx2, dy2);
      const ux = length2 > 0.001 ? dx2 / length2 : 0;
      const uy = length2 > 0.001 ? dy2 / length2 : 0;
      const offset = clampOffset(desiredOffset, length2);
      const offsetX = -uy * offset;
      const offsetY = ux * offset;
      const startX = start.x + offsetX;
      const startY = start.y + offsetY;
      let endX = x2 + offsetX;
      let endY = y2 + offsetY;
      
      // Dimensions
      const strokeWidth = 0.06;
      const shortenToEdge = getShorten(arrow.piece);

      let effectiveLength = length2;
      if (shortenToEdge > 0 && effectiveLength > shortenToEdge) {
        endX -= ux * shortenToEdge;
        endY -= uy * shortenToEdge;
        effectiveLength -= shortenToEdge;
      }

      const { headLength, headWidth } = getHeadSize(arrow.piece, effectiveLength);
      
      // Arrow head tip and base
      const tipX = endX;
      const tipY = endY;
      const baseX = tipX - ux * headLength;
      const baseY = tipY - uy * headLength;
      
      // Calculate line endpoints to ensure seamless connection
      // With round caps, the cap extends strokeWidth/2 beyond the endpoint
      // Start line after a small gap to separate from the piece
      const capRadius = strokeWidth / 2;
      const lineStartOffset = Math.max(0, getStartGap(arrow.piece) - capRadius);
      const lineStartX = startX + ux * lineStartOffset;
      const lineStartY = startY + uy * lineStartOffset;
      
      // End line at the arrow head base
      // The round cap will extend slightly past, and arrow head will extend backward to overlap
      const lineEndX = effectiveLength > headLength ? baseX : tipX;
      const lineEndY = effectiveLength > headLength ? baseY : tipY;

      // Only draw line if there's sufficient space between start and head
      if (effectiveLength > lineStartOffset + headLength) {
        const gradientId = `arrow-grad-${gradientCounter++}`;
        const gradient = document.createElementNS("http://www.w3.org/2000/svg", "linearGradient");
        gradient.classList.add("overlay-gradient");
        gradient.setAttribute("id", gradientId);
        gradient.setAttribute("gradientUnits", "userSpaceOnUse");
        gradient.setAttribute("x1", lineStartX);
        gradient.setAttribute("y1", lineStartY);
        gradient.setAttribute("x2", lineEndX);
        gradient.setAttribute("y2", lineEndY);

        const startStop = document.createElementNS("http://www.w3.org/2000/svg", "stop");
        startStop.setAttribute("offset", "0%");
        startStop.setAttribute("stop-color", stroke);
        startStop.setAttribute("stop-opacity", "0.15");
        gradient.appendChild(startStop);

        const midStop = document.createElementNS("http://www.w3.org/2000/svg", "stop");
        midStop.setAttribute("offset", "35%");
        midStop.setAttribute("stop-color", stroke);
        midStop.setAttribute("stop-opacity", "0.7");
        gradient.appendChild(midStop);

        const endStop = document.createElementNS("http://www.w3.org/2000/svg", "stop");
        endStop.setAttribute("offset", "100%");
        endStop.setAttribute("stop-color", stroke);
        endStop.setAttribute("stop-opacity", "1");
        gradient.appendChild(endStop);

        defs.appendChild(gradient);

        const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
        line.setAttribute("x1", lineStartX);
        line.setAttribute("y1", lineStartY);
        line.setAttribute("x2", lineEndX);
        line.setAttribute("y2", lineEndY);
        line.setAttribute("stroke-width", strokeWidth);
        line.setAttribute("stroke", `url(#${gradientId})`);
        line.setAttribute("stroke-linecap", "round");
        group.appendChild(line);
      }


      // Arrow head - extend base backward to overlap with line body for continuous connection
      if (effectiveLength > 0.001) {
        const perpX = -uy;
        const perpY = ux;
        // Extend the base backward (toward start) to overlap with the line body
        // The round cap extends capRadius past the line endpoint, so extend base by that amount
        const extendedBaseX = baseX - ux * capRadius;
        const extendedBaseY = baseY - uy * capRadius;
        const leftX = extendedBaseX + (perpX * headWidth) / 2;
        const leftY = extendedBaseY + (perpY * headWidth) / 2;
        const rightX = extendedBaseX - (perpX * headWidth) / 2;
        const rightY = extendedBaseY - (perpY * headWidth) / 2;

        const head = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
        head.setAttribute(
          "points",
          `${tipX},${tipY} ${leftX},${leftY} ${rightX},${rightY}`
        );
        head.setAttribute("fill", stroke);
        group.appendChild(head);
      }
      svg.appendChild(group);
    };

    friendly.forEach((arrow) => {
      draw(arrow, "friendly");
    });
    enemy.forEach((arrow) => {
      draw(arrow, "enemy");
    });
  };

  window.__chessOverlayArrow = {
    arrowId: ARROW_ID,
    renderPawnBishopArrows,
    clearArrows,
    setVisible
  };
})();
