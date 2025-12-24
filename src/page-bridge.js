(() => {
  if (window.__chessOverlay) return;

  window.__chessOverlay = {
    lastProbe: null,
    lastMoves: null,
    lastBoardState: null,
    lastMoveNodes: null,
    probeBoardStateSources: () => {
      window.postMessage({ source: "ChessOverLay", type: "probe" }, "*");
    },
    getMoveList: () => {
      window.postMessage({ source: "ChessOverLay", type: "getMoves" }, "*");
    },
    getMoveNodes: () => {
      window.postMessage({ source: "ChessOverLay", type: "getMoveNodes" }, "*");
    },
    getBoardState: () => {
      window.postMessage({ source: "ChessOverLay", type: "getBoardState" }, "*");
    }
  };

  window.addEventListener("message", (event) => {
    if (event.source !== window) return;
    const data = event.data;
    if (!data || data.source !== "ChessOverLay") return;

    if (data.type === "probeResult") {
      window.__chessOverlay.lastProbe = data.payload;
      console.log("[ChessOverLay] Board state probe results:", data.payload);
    }

    if (data.type === "movesResult") {
      window.__chessOverlay.lastMoves = data.payload;
      console.log("[ChessOverLay] Move list:", data.payload);
    }

    if (data.type === "moveNodesResult") {
      window.__chessOverlay.lastMoveNodes = data.payload;
      console.log("[ChessOverLay] Move nodes:", data.payload);
    }

    if (data.type === "boardStateResult") {
      window.__chessOverlay.lastBoardState = data.payload;
      console.log("[ChessOverLay] Board state:", data.payload);
    }
  });
})();
