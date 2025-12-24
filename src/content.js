(() => {
  const OVERLAY_ID = "chess-overlay-root";
  const GRID_ID = "chess-overlay-grid";
  const TOGGLE_ID = "chess-overlay-toggle";
  const ARROW_TOGGLE_ID = "chess-overlay-arrows-toggle";
  const SQUARE_TOGGLE_ID = "chess-overlay-squares-toggle";
  const ARROW_TOGGLE_GROUP_ID = "chess-overlay-arrows-group";
  const BOARD_SELECTORS = [
    ".board",
    "chess-board",
    "#board",
    ".board-area",
    ".board-container",
    ".game-board",
    "canvas.board",
    "canvas"
  ];

  const queryDebug = new URLSearchParams(window.location.search).has("overlayDebug");
  let debugEnabled =
    queryDebug || window.localStorage.getItem("chessOverlayDebug") === "1";
  let overlayEnabled =
    window.localStorage.getItem("chessOverlayEnabled") !== "0";
  let arrowsEnabled =
    window.localStorage.getItem("chessOverlayArrowsEnabled") !== "0";
  let squaresEnabled =
    window.localStorage.getItem("chessOverlaySquaresEnabled") === "1";
  let arrowPieceToggles = null;
  let focusSquare = null;
  let suppressedSquare = null;
  let lastFen = null;

  if (queryDebug) {
    window.localStorage.setItem("chessOverlayDebug", "1");
  }

  let boardEl = null;
  let resizeObserver = null;
  let mutationObserver = null;

  const log = (msg) => {
    // Keep logs minimal; set to true if you want visibility while debugging.
    if (debugEnabled) console.log(`[ChessOverLay] ${msg}`);
  };

  const DATA_ATTRS = [
    "data-fen",
    "data-game-fen",
    "data-position",
    "data-pgn",
    "data-move-list",
    "data-notation"
  ];
  const MOVE_LIST_SELECTORS = [
    ".vertical-move-list",
    ".move-list",
    ".moves",
    ".move-text",
    ".move",
    ".node"
  ];
  const ARIA_HINTS = [/move list/i, /moves/i, /pgn/i, /fen/i];
  const FEN_REGEX =
    /([prnbqkPRNBQK1-8]+\/){7}[prnbqkPRNBQK1-8]+\s+[wb]\s+(-|[KQkq]+)\s+(-|[a-h][36])\s+\d+\s+\d+/;

  const OUR_COLOR = "w";
  const RENDER_MODE = "arrows";
  const PIECE_TOGGLES = ["pawn", "bishop", "knight", "rook", "queen"];

  const SAN_REGEX =
    /^(O-O(-O)?|[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](=[QRBN])?[+#]?)[!?]*$/;
  const UCI_REGEX = /^[a-h][1-8][a-h][1-8][qrbn]?$/;
  const SQUARE_REGEX = /[a-h][1-8]/;

  const normalizeMoveText = (value) => {
    if (!value) return "";
    return value.replace(/\s+/g, " ").trim();
  };

  const loadPieceToggles = () => {
    const defaults = {
      pawn: true,
      bishop: true,
      knight: true,
      rook: true,
      queen: true
    };
    const raw = window.localStorage.getItem("chessOverlayArrowPieces");
    if (!raw) return { ...defaults };
    try {
      const parsed = JSON.parse(raw);
      return {
        ...defaults,
        ...Object.fromEntries(
          PIECE_TOGGLES.map((piece) => [piece, Boolean(parsed?.[piece])])
        )
      };
    } catch {
      return { ...defaults };
    }
  };

  arrowPieceToggles = loadPieceToggles();

  const extractSquare = (text) => {
    if (!text) return null;
    const match = text.match(SQUARE_REGEX);
    return match ? match[0] : null;
  };

  const inferPieceLetter = (node) => {
    const PIECE_MAP = {
      king: "K",
      queen: "Q",
      rook: "R",
      bishop: "B",
      knight: "N"
    };
    const attrsToCheck = [
      "data-piece",
      "data-fig",
      "data-figurine",
      "data-notation",
      "aria-label",
      "title"
    ];
    const classes = [];
    if (typeof node.className === "string") classes.push(node.className);
    node.querySelectorAll("*").forEach((el) => {
      if (typeof el.className === "string") classes.push(el.className);
    });
    const classBlob = classes.join(" ").toLowerCase();
    for (const key of Object.keys(PIECE_MAP)) {
      if (classBlob.includes(key)) return PIECE_MAP[key];
    }

    const attrValues = [];
    attrsToCheck.forEach((attr) => {
      const direct = node.getAttribute(attr);
      if (direct) attrValues.push(direct);
      node.querySelectorAll(`[${attr}]`).forEach((el) => {
        const value = el.getAttribute(attr);
        if (value) attrValues.push(value);
      });
    });
    const attrBlob = attrValues.join(" ").toLowerCase();
    for (const key of Object.keys(PIECE_MAP)) {
      if (attrBlob.includes(key)) return PIECE_MAP[key];
    }

    return null;
  };

  const MOVE_ATTRS = ["data-san", "data-uci", "data-move", "data-notation", "data-pgn"];

  const collectMoveNodes = () => {
    const moveListRoot =
      document.querySelector(".move-list") ||
      document.querySelector("wc-simple-move-list") ||
      document.querySelector(".vertical-move-list");

    const roots = [];
    if (moveListRoot) {
      roots.push(moveListRoot);
      if (moveListRoot.shadowRoot) roots.push(moveListRoot.shadowRoot);
    }

    const nodes = [];
    if (roots.length) {
      roots.forEach((root) => {
        root.querySelectorAll(".node.main-line-ply, .node").forEach((node) => nodes.push(node));
        MOVE_ATTRS.forEach((attr) => {
          root.querySelectorAll(`[${attr}]`).forEach((node) => nodes.push(node));
        });
      });
    } else {
      document.querySelectorAll(".node.main-line-ply, .node").forEach((node) => nodes.push(node));
    }

    return Array.from(new Set(nodes));
  };

  const extractMoveFromNode = (node) => {
    const candidates = [];
    MOVE_ATTRS.forEach((attr) => {
      const direct = node.getAttribute(attr);
      if (direct) candidates.push(direct);
    });

    const descendantAttr = MOVE_ATTRS.flatMap((attr) =>
      Array.from(node.querySelectorAll(`[${attr}]`)).map((el) => el.getAttribute(attr))
    );
    candidates.push(...descendantAttr);

    if (node.shadowRoot) {
      MOVE_ATTRS.forEach((attr) => {
        node.shadowRoot.querySelectorAll(`[${attr}]`).forEach((el) => {
          const value = el.getAttribute(attr);
          if (value) candidates.push(value);
        });
      });
    }

    const aria = node.getAttribute("aria-label") || node.getAttribute("title");
    if (aria) candidates.push(aria);
    const text = node.textContent || "";
    if (text) candidates.push(text);

    const normalized = candidates.map((value) => normalizeMoveText(value)).filter(Boolean);
    let move =
      normalized.find((value) => SAN_REGEX.test(value) || UCI_REGEX.test(value)) ||
      normalized[0] ||
      "";

    if (move && !UCI_REGEX.test(move)) {
      const inferred = inferPieceLetter(node);
      const startsWithPiece = /^[KQRBN]/.test(move);
      const isCastle = move.startsWith("O-O");
      const isPawnCapture = /^[a-h]x/.test(move);
      if (inferred && !startsWithPiece && !isCastle && !isPawnCapture) {
        if (move.startsWith("x")) {
          move = `${inferred}x${move.slice(1)}`;
        } else if (/^[a-h][1-8]/.test(move)) {
          move = `${inferred}${move}`;
        }
      }
    }

    return move;
  };

  const extractMoveList = () =>
    collectMoveNodes()
      .map((node) => extractMoveFromNode(node))
      .filter(
        (text) =>
          text.length > 0 &&
          !/^\d+\.{1,3}$/.test(text) &&
          !/^(1-0|0-1|1\/2-1\/2)$/.test(text)
      );

  const getBoardStateFromMoves = () => {
    const moves = extractMoveList();
    if (typeof window.Chess !== "function") {
      return { error: "Chess library missing", moves };
    }

    const chess = new window.Chess();
    const applied = [];
    const errors = [];

    const resolveMoveFallback = (raw) => {
      const square = extractSquare(raw);
      if (!square) return null;
      const wantsCapture = raw.includes("x");
      const wantsPromotion = raw.includes("=")
        ? raw.split("=").pop()?.[0]?.toLowerCase()
        : raw.length === 3
          ? raw[2]?.toLowerCase()
          : null;
      const wantsFile = raw.length >= 2 && raw[0] >= "a" && raw[0] <= "h" ? raw[0] : null;
      const candidates = chess.moves({ verbose: true }).filter((move) => {
        if (move.to !== square) return false;
        if (wantsCapture) {
          if (!move.flags.includes("c") && !move.flags.includes("e")) return false;
        }
        if (wantsFile && move.from[0] !== wantsFile) return false;
        if (wantsPromotion && move.promotion !== wantsPromotion) return false;
        return true;
      });
      if (candidates.length === 1) return candidates[0];
      return null;
    };

    moves.forEach((move, index) => {
      const clean = normalizeMoveText(move).replace(/[!?]+$/g, "");
      let result = null;
      if (UCI_REGEX.test(clean)) {
        const from = clean.slice(0, 2);
        const to = clean.slice(2, 4);
        const promotion = clean.length === 5 ? clean[4] : undefined;
        result = chess.move({ from, to, promotion });
      } else {
        result = chess.move(clean, { sloppy: true });
      }
      if (!result) {
        const fallback = resolveMoveFallback(clean);
        if (fallback) {
          chess.move(fallback);
          applied.push(clean);
        } else {
          errors.push({ move: clean, index });
        }
      } else {
        applied.push(clean);
      }
    });

    return {
      moves,
      applied,
      errors,
      fen: chess.fen(),
      pgn: chess.pgn(),
      turn: chess.turn(),
      moveCount: applied.length
    };
  };

  const algebraicToIndex = (square) => {
    const file = square.charCodeAt(0) - 97;
    const rank = parseInt(square[1], 10) - 1;
    return { file, rank };
  };

  const indexToSquare = (file, rank) =>
    String.fromCharCode(97 + file) + (rank + 1);

  const fenToBoard = (fen) => {
    const [placement] = fen.split(" ");
    const rows = placement.split("/");
    const board = Array.from({ length: 8 }, () => Array(8).fill(null));
    rows.forEach((row, rowIndex) => {
      let file = 0;
      for (const ch of row) {
        if (/\d/.test(ch)) {
          file += parseInt(ch, 10);
        } else {
          const rank = 7 - rowIndex;
          board[rank][file] = ch;
          file += 1;
        }
      }
    });
    return board;
  };

  const inBounds = (file, rank) =>
    file >= 0 && file < 8 && rank >= 0 && rank < 8;

  const pieceColor = (piece) => (piece === piece.toUpperCase() ? "w" : "b");

  const incrementAttack = (targetMap, square) => {
    targetMap.set(square, (targetMap.get(square) || 0) + 1);
  };

  const addRayAttacks = (board, file, rank, deltas, targetMap) => {
    for (const [df, dr] of deltas) {
      let f = file + df;
      let r = rank + dr;
      while (inBounds(f, r)) {
        incrementAttack(targetMap, indexToSquare(f, r));
        if (board[r][f]) break;
        f += df;
        r += dr;
      }
    }
  };

  const getAttackCounts = (board, color) => {
    const attacks = new Map();
    for (let rank = 0; rank < 8; rank += 1) {
      for (let file = 0; file < 8; file += 1) {
        const piece = board[rank][file];
        if (!piece) continue;
        if (pieceColor(piece) !== color) continue;

        const lower = piece.toLowerCase();
        if (lower === "p") {
          const dir = color === "w" ? 1 : -1;
          const targets = [
            [file - 1, rank + dir],
            [file + 1, rank + dir]
          ];
          targets.forEach(([f, r]) => {
            if (inBounds(f, r)) incrementAttack(attacks, indexToSquare(f, r));
          });
        } else if (lower === "n") {
          const deltas = [
            [1, 2],
            [2, 1],
            [2, -1],
            [1, -2],
            [-1, -2],
            [-2, -1],
            [-2, 1],
            [-1, 2]
          ];
          deltas.forEach(([df, dr]) => {
            const f = file + df;
            const r = rank + dr;
            if (inBounds(f, r)) incrementAttack(attacks, indexToSquare(f, r));
          });
        } else if (lower === "b") {
          addRayAttacks(
            board,
            file,
            rank,
            [
              [1, 1],
              [1, -1],
              [-1, 1],
              [-1, -1]
            ],
            attacks
          );
        } else if (lower === "r") {
          addRayAttacks(
            board,
            file,
            rank,
            [
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1]
            ],
            attacks
          );
        } else if (lower === "q") {
          addRayAttacks(
            board,
            file,
            rank,
            [
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1],
              [1, 1],
              [1, -1],
              [-1, 1],
              [-1, -1]
            ],
            attacks
          );
        } else if (lower === "k") {
          const deltas = [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
            [1, 1],
            [1, -1],
            [-1, 1],
            [-1, -1]
          ];
          deltas.forEach(([df, dr]) => {
            const f = file + df;
            const r = rank + dr;
            if (inBounds(f, r)) incrementAttack(attacks, indexToSquare(f, r));
          });
        }
      }
    }
    return attacks;
  };

  const getCellIndexForSquare = (square) => {
    const { file, rank } = algebraicToIndex(square);
    if (!inBounds(file, rank)) return null;
    const fileFromLeft = file;
    const rankFromTop = 7 - rank;
    return rankFromTop * 8 + fileFromLeft;
  };

  const applyAttackOverlay = (fen) => {
    const root = document.getElementById(OVERLAY_ID);
    if (!root) return;
    const grid = root.querySelector(`#${GRID_ID}`);
    if (!grid) return;

    const board = fenToBoard(fen);
    const friendly = getAttackCounts(board, OUR_COLOR);
    const enemy = getAttackCounts(board, OUR_COLOR === "w" ? "b" : "w");

    const cells = grid.querySelectorAll(".overlay-square");
    cells.forEach((cell) => {
      delete cell.dataset.attacked;
      cell.style.backgroundImage = "";
      cell.style.backgroundColor = "";
    });

    const allSquares = new Set([...friendly.keys(), ...enemy.keys()]);
    const maxAttackers = 4;
    const clamp01 = (value) => Math.max(0, Math.min(1, value));
    const fillColor = (r, g, b, alpha) => `rgba(${r}, ${g}, ${b}, ${alpha})`;

    allSquares.forEach((square) => {
      const idx = getCellIndexForSquare(square);
      if (idx === null) return;
      const cell = cells[idx];
      if (!cell) return;
      const friendlyCount = friendly.get(square) || 0;
      const enemyCount = enemy.get(square) || 0;
      if (friendlyCount === 0 && enemyCount === 0) return;

      const greenIntensity = clamp01(friendlyCount / maxAttackers);
      const redIntensity = clamp01(enemyCount / maxAttackers);

      if (friendlyCount > 0 && enemyCount > 0) {
        const combined = clamp01((friendlyCount + enemyCount) / (maxAttackers * 2));
        const alpha = 0.18 + 0.55 * combined;
        cell.style.backgroundColor = fillColor(80, 140, 255, alpha);
      } else {
        if (enemyCount > 0) {
          const alpha = 0.16 + 0.52 * redIntensity;
          cell.style.backgroundColor = fillColor(220, 70, 70, alpha);
        }
        if (friendlyCount > 0) {
          const alpha = 0.16 + 0.52 * greenIntensity;
          cell.style.backgroundColor = fillColor(60, 200, 120, alpha);
        }
      }
    });
  };

  const applyArrowOverlay = (fen) => {
    const root = document.getElementById(OVERLAY_ID);
    if (!root) return;
    if (!window.__chessOverlayArrow?.renderPawnBishopArrows) return;
    if (!arrowsEnabled) {
      window.__chessOverlayArrow.setVisible(root, false);
      return;
    }
    window.__chessOverlayArrow.setVisible(root, true);
    const board = fenToBoard(fen);
    window.__chessOverlayArrow.renderPawnBishopArrows({
      root,
      board,
      ourColor: OUR_COLOR,
      suppressedFrom: suppressedSquare,
      enabledPieces: arrowPieceToggles,
      focusSquare
    });
  };

  const refreshAttackOverlay = () => {
    if (!overlayEnabled) return;
    const state = getBoardStateFromMoves();
    if (!state || state.error || !state.fen) return;
    lastFen = state.fen;
    if (RENDER_MODE === "arrows") {
      applyArrowOverlay(state.fen);
      if (squaresEnabled) {
        applyAttackOverlay(state.fen);
      } else {
        clearSquareOverlay();
      }
    } else if (squaresEnabled) {
      applyAttackOverlay(state.fen);
    } else {
      clearSquareOverlay();
    }
  };

  const summarizeNode = (node) => ({
    tag: node.tagName,
    id: node.id || "",
    class: typeof node.className === "string" ? node.className : ""
  });

  const sampleText = (value, max = 160) => {
    if (!value) return "";
    const trimmed = value.trim().replace(/\s+/g, " ");
    return trimmed.length > max ? `${trimmed.slice(0, max)}...` : trimmed;
  };

  const probeBoardStateSources = () => {
    const dataAttrs = [];
    DATA_ATTRS.forEach((attr) => {
      document.querySelectorAll(`[${attr}]`).forEach((node) => {
        if (dataAttrs.length >= 20) return;
        const value = node.getAttribute(attr);
        if (value) dataAttrs.push({ attr, value: sampleText(value), ...summarizeNode(node) });
      });
    });

    const fenCandidates = [];
    document.querySelectorAll("input, textarea").forEach((node) => {
      if (fenCandidates.length >= 10) return;
      const value = node.value;
      if (value && FEN_REGEX.test(value)) {
        fenCandidates.push({ value: sampleText(value), ...summarizeNode(node) });
      }
    });

    const ariaMatches = [];
    document.querySelectorAll("[aria-label]").forEach((node) => {
      if (ariaMatches.length >= 20) return;
      const label = node.getAttribute("aria-label") || "";
      if (ARIA_HINTS.some((pattern) => pattern.test(label))) {
        ariaMatches.push({ label: sampleText(label), ...summarizeNode(node) });
      }
    });

    const moveListSamples = [];
    MOVE_LIST_SELECTORS.forEach((selector) => {
      if (moveListSamples.length >= 20) return;
      const nodes = Array.from(document.querySelectorAll(selector));
      nodes.slice(0, 5).forEach((node) => {
        if (moveListSamples.length >= 20) return;
        const text = sampleText(node.textContent || "");
        if (text) moveListSamples.push({ selector, text, ...summarizeNode(node) });
      });
    });

    const result = {
      dataAttrs,
      fenCandidates,
      ariaMatches,
      moveListSamples
    };

    return result;
  };

  const handlePageMessage = (event) => {
    if (event.source !== window) return;
    const data = event.data;
    if (!data || data.source !== "ChessOverLay") return;
    if (data.type === "probe") {
      const payload = probeBoardStateSources();
      window.postMessage(
        {
          source: "ChessOverLay",
          type: "probeResult",
          payload
        },
        "*"
      );
    }

    if (data.type === "getMoves") {
      const payload = extractMoveList();
      window.postMessage(
        {
          source: "ChessOverLay",
          type: "movesResult",
          payload
        },
        "*"
      );
    }

    if (data.type === "getMoveNodes") {
      const payload = collectMoveNodes().map((node) => {
        const attrs = {};
        MOVE_ATTRS.forEach((attr) => {
          const value = node.getAttribute(attr);
          if (value) attrs[attr] = value;
        });
        return {
          tag: node.tagName,
          class: typeof node.className === "string" ? node.className : "",
          text: normalizeMoveText(node.textContent || ""),
          aria: node.getAttribute("aria-label") || "",
          title: node.getAttribute("title") || "",
          attrs
        };
      });
      window.postMessage(
        {
          source: "ChessOverLay",
          type: "moveNodesResult",
          payload
        },
        "*"
      );
    }

    if (data.type === "getBoardState") {
      const payload = getBoardStateFromMoves();
      window.postMessage(
        {
          source: "ChessOverLay",
          type: "boardStateResult",
          payload
        },
        "*"
      );
    }
  };

  const injectPageBridge = () => {
    if (document.getElementById("chess-overlay-bridge")) return;
    const script = document.createElement("script");
    script.id = "chess-overlay-bridge";
    script.src = chrome.runtime.getURL("src/page-bridge.js");
    script.async = true;
    script.onload = () => script.remove();
    (document.head || document.documentElement).appendChild(script);
  };

  const updateDebugUI = () => {
    const root = document.getElementById(OVERLAY_ID);
    if (!root) return;

    if (debugEnabled) {
      root.dataset.debug = "true";
      if (!document.getElementById("chess-overlay-badge")) {
        const badge = document.createElement("div");
        badge.id = "chess-overlay-badge";
        badge.textContent = "ChessOverLay";
        root.appendChild(badge);
      }
    } else {
      delete root.dataset.debug;
      const badge = document.getElementById("chess-overlay-badge");
      if (badge) badge.remove();
    }
  };

  const updateToggleButton = () => {
    const button = document.getElementById(TOGGLE_ID);
    if (!button) return;

    const label = overlayEnabled ? "Overlay: ON" : "Overlay: OFF";
    button.textContent = label;
    button.setAttribute("aria-pressed", overlayEnabled ? "true" : "false");
    button.dataset.enabled = overlayEnabled ? "true" : "false";
  };

  const updateArrowToggleButton = () => {
    const button = document.getElementById(ARROW_TOGGLE_ID);
    if (!button) return;

    const label = arrowsEnabled ? "Arrows: ON" : "Arrows: OFF";
    button.textContent = label;
    button.setAttribute("aria-pressed", arrowsEnabled ? "true" : "false");
    button.dataset.enabled = arrowsEnabled ? "true" : "false";
  };

  const updateSquareToggleButton = () => {
    const button = document.getElementById(SQUARE_TOGGLE_ID);
    if (!button) return;

    const label = squaresEnabled ? "Squares: ON" : "Squares: OFF";
    button.textContent = label;
    button.setAttribute("aria-pressed", squaresEnabled ? "true" : "false");
    button.dataset.enabled = squaresEnabled ? "true" : "false";
  };

  const updatePieceToggleButtons = () => {
    const group = document.getElementById(ARROW_TOGGLE_GROUP_ID);
    if (!group) return;
    PIECE_TOGGLES.forEach((piece) => {
      const button = group.querySelector(`[data-piece="${piece}"]`);
      if (!button) return;
      const enabled = arrowPieceToggles?.[piece] ?? true;
      button.textContent = `${piece[0].toUpperCase()}${piece.slice(1)}: ${
        enabled ? "ON" : "OFF"
      }`;
      button.setAttribute("aria-pressed", enabled ? "true" : "false");
      button.dataset.enabled = enabled ? "true" : "false";
    });
  };

  const setArrowsEnabled = (enabled) => {
    arrowsEnabled = enabled;
    window.localStorage.setItem("chessOverlayArrowsEnabled", enabled ? "1" : "0");
    updateArrowToggleButton();
    const root = document.getElementById(OVERLAY_ID);
    if (!root) return;
    if (!enabled) {
      window.__chessOverlayArrow?.setVisible(root, false);
      return;
    }
    refreshAttackOverlay();
  };

  const setSquaresEnabled = (enabled) => {
    squaresEnabled = enabled;
    window.localStorage.setItem("chessOverlaySquaresEnabled", enabled ? "1" : "0");
    updateSquareToggleButton();
    setSquareOverlayVisibility(enabled);
    if (overlayEnabled && enabled) {
      refreshAttackOverlay();
    }
  };

  const setPieceEnabled = (piece, enabled) => {
    arrowPieceToggles = {
      ...arrowPieceToggles,
      [piece]: enabled
    };
    window.localStorage.setItem(
      "chessOverlayArrowPieces",
      JSON.stringify(arrowPieceToggles)
    );
    updatePieceToggleButtons();
    if (overlayEnabled && arrowsEnabled) {
      refreshAttackOverlay();
    }
  };

  const createToggleButton = () => {
    if (document.getElementById(TOGGLE_ID)) return;

    const button = document.createElement("button");
    button.id = TOGGLE_ID;
    button.className = "chess-overlay-toggle";
    button.type = "button";
    button.addEventListener("click", () => setOverlayEnabled(!overlayEnabled));

    document.body.appendChild(button);
    updateToggleButton();
  };

  const createArrowToggleButton = () => {
    if (document.getElementById(ARROW_TOGGLE_ID)) return;

    const button = document.createElement("button");
    button.id = ARROW_TOGGLE_ID;
    button.className = "chess-overlay-toggle";
    button.type = "button";
    button.addEventListener("click", () => setArrowsEnabled(!arrowsEnabled));

    document.body.appendChild(button);
    updateArrowToggleButton();

    const group = document.createElement("div");
    group.id = ARROW_TOGGLE_GROUP_ID;
    group.className = "chess-overlay-toggle-group";
    PIECE_TOGGLES.forEach((piece) => {
      const pieceButton = document.createElement("button");
      pieceButton.type = "button";
      pieceButton.className = "chess-overlay-subtoggle";
      pieceButton.dataset.piece = piece;
      pieceButton.addEventListener("click", () => {
        const next = !(arrowPieceToggles?.[piece] ?? true);
        setPieceEnabled(piece, next);
      });
      group.appendChild(pieceButton);
    });
    document.body.appendChild(group);
    updatePieceToggleButtons();
  };

  const createSquareToggleButton = () => {
    if (document.getElementById(SQUARE_TOGGLE_ID)) return;

    const button = document.createElement("button");
    button.id = SQUARE_TOGGLE_ID;
    button.className = "chess-overlay-toggle";
    button.type = "button";
    button.addEventListener("click", () => setSquaresEnabled(!squaresEnabled));

    document.body.appendChild(button);
    updateSquareToggleButton();
  };

  const createOverlay = () => {
    if (document.getElementById(OVERLAY_ID)) return;

    const root = document.createElement("div");
    root.id = OVERLAY_ID;
    root.dataset.mode = RENDER_MODE;

    const grid = document.createElement("div");
    grid.id = GRID_ID;
    grid.style.display = squaresEnabled ? "grid" : "none";

    // 8x8 grid of debug squares
    for (let i = 0; i < 64; i += 1) {
      const cell = document.createElement("div");
      cell.className = "overlay-square";
      grid.appendChild(cell);
    }

    root.appendChild(grid);
    document.body.appendChild(root);
    updateDebugUI();
    setOverlayVisibility(overlayEnabled);
    setSquareOverlayVisibility(squaresEnabled);
  };

  const removeOverlay = () => {
    const root = document.getElementById(OVERLAY_ID);
    if (root) root.remove();
  };

  const setOverlayVisibility = (enabled) => {
    const root = document.getElementById(OVERLAY_ID);
    if (!root) return;
    root.style.display = enabled ? "block" : "none";
    if (!enabled) {
      window.__chessOverlayArrow?.setVisible(root, false);
      setSquareOverlayVisibility(false);
    } else if (squaresEnabled) {
      setSquareOverlayVisibility(true);
    }
  };

  const clearSquareOverlay = () => {
    const root = document.getElementById(OVERLAY_ID);
    if (!root) return;
    const grid = root.querySelector(`#${GRID_ID}`);
    if (!grid) return;
    grid.querySelectorAll(".overlay-square").forEach((cell) => {
      delete cell.dataset.attacked;
      cell.style.backgroundImage = "";
      cell.style.backgroundColor = "";
    });
  };

  const setSquareOverlayVisibility = (visible) => {
    const root = document.getElementById(OVERLAY_ID);
    if (!root) return;
    const grid = root.querySelector(`#${GRID_ID}`);
    if (!grid) return;
    grid.style.display = visible ? "grid" : "none";
    if (!visible) {
      clearSquareOverlay();
    }
  };

  const clearAttackOverlay = () => {
    const root = document.getElementById(OVERLAY_ID);
    if (!root) return;
    clearSquareOverlay();
    window.__chessOverlayArrow?.clearArrows(root);
  };

  const findBoardElement = () => {
    const candidates = [];

    for (const selector of BOARD_SELECTORS) {
      const nodes = document.querySelectorAll(selector);
      nodes.forEach((node) => candidates.push(node));
    }

    // Fallback: canvases often represent the board on chess.com.
    if (!candidates.length) {
      document.querySelectorAll("canvas").forEach((node) => candidates.push(node));
    }

    const viable = candidates.filter((node) => {
      const rect = node.getBoundingClientRect();
      const isSquare = Math.abs(rect.width - rect.height) < 8;
      const isLargeEnough = rect.width > 220 && rect.height > 220;
      return isSquare && isLargeEnough;
    });

    const canvasCandidates = viable.filter((node) => node.tagName === "CANVAS");
    if (canvasCandidates.length) {
      let bestCanvas = null;
      let bestArea = 0;
      canvasCandidates.forEach((node) => {
        const rect = node.getBoundingClientRect();
        const area = rect.width * rect.height;
        if (area > bestArea) {
          bestCanvas = node;
          bestArea = area;
        }
      });
      log(`Board candidate: ${bestCanvas ? bestCanvas.tagName : "none"} (canvas)`);
      return bestCanvas;
    }

    let best = null;
    let bestArea = 0;

    for (const node of viable) {
      const rect = node.getBoundingClientRect();
      const area = rect.width * rect.height;
      if (area > bestArea) {
        best = node;
        bestArea = area;
      }
    }

    log(`Board candidate: ${best ? best.tagName : "none"}`);

    return best;
  };

  const eventToSquare = (event) => {
    if (!boardEl) return null;
    const rect = boardEl.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    if (x < 0 || y < 0 || x > rect.width || y > rect.height) return null;
    const file = Math.floor((x / rect.width) * 8);
    const rankFromTop = Math.floor((y / rect.height) * 8);
    if (!inBounds(file, rankFromTop)) return null;
    const rank = 7 - rankFromTop;
    return indexToSquare(file, rank);
  };

  const isPawnBishopQueenRookAtSquare = (square) => {
    if (!lastFen) return false;
    const { file, rank } = algebraicToIndex(square);
    if (!inBounds(file, rank)) return false;
    const board = fenToBoard(lastFen);
    const piece = board[rank][file];
    if (!piece) return false;
    const lower = piece.toLowerCase();
    return (
      lower === "b" ||
      lower === "p" ||
      lower === "q" ||
      lower === "r" ||
      lower === "n"
    );
  };

  const updateOverlayPosition = () => {
    const root = document.getElementById(OVERLAY_ID);
    if (!root || !boardEl) return;

    const rect = boardEl.getBoundingClientRect();
    const scrollLeft = window.scrollX || document.documentElement.scrollLeft;
    const scrollTop = window.scrollY || document.documentElement.scrollTop;

    root.style.width = `${rect.width}px`;
    root.style.height = `${rect.height}px`;
    root.style.left = `${rect.left + scrollLeft}px`;
    root.style.top = `${rect.top + scrollTop}px`;
  };

  const positionFallback = () => {
    if (!debugEnabled) return;
    const root = document.getElementById(OVERLAY_ID);
    if (!root) return;
    root.style.position = "fixed";
    root.style.left = "16px";
    root.style.top = "16px";
    root.style.width = "200px";
    root.style.height = "200px";
  };

  const attachToBoard = (el) => {
    if (!el) return;
    if (boardEl === el) {
      updateOverlayPosition();
      return;
    }

    boardEl = el;
    createOverlay();
    updateOverlayPosition();

    if (resizeObserver) resizeObserver.disconnect();
    resizeObserver = new ResizeObserver(() => updateOverlayPosition());
    resizeObserver.observe(boardEl);
  };

  const ensureBoard = () => {
    const candidate = findBoardElement();
    if (candidate) {
      attachToBoard(candidate);
      return true;
    }
    if (debugEnabled) {
      createOverlay();
      positionFallback();
      log("No board detected yet; showing debug overlay fallback.");
    }
    return false;
  };

  const startObservers = () => {
    if (mutationObserver) mutationObserver.disconnect();
    mutationObserver = new MutationObserver(() => {
      if (!boardEl || !document.body.contains(boardEl)) {
        ensureBoard();
      }
    });

    mutationObserver.observe(document.body, {
      childList: true,
      subtree: true
    });

    window.addEventListener("resize", updateOverlayPosition, { passive: true });
    window.addEventListener("scroll", updateOverlayPosition, { passive: true });
  };

  const setDebug = (nextValue) => {
    debugEnabled = nextValue;
    window.localStorage.setItem("chessOverlayDebug", nextValue ? "1" : "0");
    updateDebugUI();

    if (!debugEnabled && !boardEl) {
      removeOverlay();
    }

    if (debugEnabled) {
      createOverlay();
      ensureBoard();
      log("Debug enabled.");
    } else {
      log("Debug disabled.");
    }
  };

  const setOverlayEnabled = (nextValue) => {
    overlayEnabled = nextValue;
    window.localStorage.setItem("chessOverlayEnabled", nextValue ? "1" : "0");
    updateToggleButton();
    setOverlayVisibility(overlayEnabled);
    if (!overlayEnabled) {
      suppressedSquare = null;
      clearAttackOverlay();
    } else {
      refreshAttackOverlay();
    }
  };

  const registerDebugToggle = () => {
    window.addEventListener("keydown", (event) => {
      if (event.ctrlKey && event.shiftKey && event.code === "KeyO") {
        event.preventDefault();
        setDebug(!debugEnabled);
      }
    });
  };

  const registerStorageSync = () => {
    window.addEventListener("storage", (event) => {
      if (event.key === "chessOverlayDebug") {
        const next = event.newValue === "1";
        if (next === debugEnabled) return;
        debugEnabled = next;
        updateDebugUI();
        if (debugEnabled) {
          createOverlay();
          ensureBoard();
        } else if (!boardEl) {
          removeOverlay();
        }
        return;
      }

      if (event.key === "chessOverlayEnabled") {
        const next = event.newValue !== "0";
        if (next === overlayEnabled) return;
        overlayEnabled = next;
        updateToggleButton();
        setOverlayVisibility(overlayEnabled);
        if (!overlayEnabled) {
          clearAttackOverlay();
        } else {
          refreshAttackOverlay();
        }
        return;
      }

      if (event.key === "chessOverlayArrowsEnabled") {
        const next = event.newValue !== "0";
        if (next === arrowsEnabled) return;
        arrowsEnabled = next;
        updateArrowToggleButton();
        if (!arrowsEnabled) {
          const root = document.getElementById(OVERLAY_ID);
          if (root) window.__chessOverlayArrow?.setVisible(root, false);
        } else {
          refreshAttackOverlay();
        }
        return;
      }

      if (event.key === "chessOverlayArrowPieces") {
        arrowPieceToggles = loadPieceToggles();
        updatePieceToggleButtons();
        if (overlayEnabled && arrowsEnabled) {
          refreshAttackOverlay();
        }
        return;
      }

      if (event.key === "chessOverlaySquaresEnabled") {
        const next = event.newValue === "1";
        if (next === squaresEnabled) return;
        squaresEnabled = next;
        updateSquareToggleButton();
        setSquareOverlayVisibility(squaresEnabled);
        if (overlayEnabled && squaresEnabled) {
          refreshAttackOverlay();
        }
      }
    });
  };

  const registerDragSuppression = () => {
    const isBoardEvent = (event) => boardEl && boardEl.contains(event.target);

    const release = () => {
      if (!suppressedSquare) return;
      suppressedSquare = null;
      setTimeout(() => refreshAttackOverlay(), 50);
    };

    document.addEventListener(
      "pointerdown",
      (event) => {
        if (!overlayEnabled) return;
        if (!isBoardEvent(event)) return;
        const square = eventToSquare(event);
        if (!square) return;
        if (!isPawnBishopQueenRookAtSquare(square)) return;
        suppressedSquare = square;
        refreshAttackOverlay();
      },
      { capture: true }
    );

    document.addEventListener("pointerup", release, { capture: true });
    document.addEventListener("pointercancel", release, { capture: true });
    window.addEventListener("blur", release, { capture: true });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) release();
    });
  };

  const registerSquareFocus = () => {
    const isBoardEvent = (event) => boardEl && boardEl.contains(event.target);

    document.addEventListener(
      "click",
      (event) => {
        if (!overlayEnabled) return;
        if (!isBoardEvent(event)) {
          if (focusSquare) {
            focusSquare = null;
            refreshAttackOverlay();
          }
          return;
        }
        const square = eventToSquare(event);
        if (!square) return;
        focusSquare = focusSquare === square ? null : square;
        refreshAttackOverlay();
      },
      { capture: true }
    );
  };

  const init = () => {
    if (debugEnabled) createOverlay();
    ensureBoard();
    startObservers();
    registerDebugToggle();
    registerStorageSync();
    registerDragSuppression();
    registerSquareFocus();
    createToggleButton();
    createArrowToggleButton();
    createSquareToggleButton();
    injectPageBridge();
    window.addEventListener("message", handlePageMessage);
    log("Debug API ready: window.__chessOverlay.probeBoardStateSources()");

    // Periodic sanity check in case chess.com re-renders the board.
    setInterval(() => {
      if (!boardEl || !document.body.contains(boardEl)) {
        ensureBoard();
      } else {
        updateOverlayPosition();
      }
      refreshAttackOverlay();
    }, 1000);
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
