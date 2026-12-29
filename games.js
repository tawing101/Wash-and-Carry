/**
 * Wash and Carry — While You Wait Mini-Games (100% browser-side, zero data cost)
 */
(function () {
  function initGames(containerId) {
    const root = document.getElementById(containerId);
    if (!root) return;

    root.innerHTML = `
      <div class="card">
        <h3 class="card-title">While You Wait <span class="badge">Free Play</span></h3>
        <p class="card-sub">Pass the time while your wash or dry cycle finishes.</p>
        <div class="segmented" role="tablist">
          <button type="button" class="active" data-game="ttt">Tic Tac Toe</button>
          <button type="button" data-game="mem">Laundry Match</button>
        </div>
        <div id="game-ttt">
          <div id="ttt-status" style="text-align:center;font-weight:700;font-size:0.9rem;color:var(--brand, #1048a2);">Your turn (X)</div>
          <div class="ttt-board" id="ttt-board"></div>
          <div class="row-2" style="margin-top:8px;">
            <button type="button" class="btn btn-secondary btn-sm" style="width:100%;" id="ttt-reset">New Game</button>
            <button type="button" class="btn btn-ghost btn-sm" style="width:100%;" id="ttt-mode">Mode: vs Bot</button>
          </div>
        </div>
        <div id="game-mem" class="hidden">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.86rem;font-weight:700;color:var(--brand, #1048a2);">
            <span id="mem-moves">Moves: 0</span>
            <span id="mem-pairs">Pairs: 0 / 6</span>
          </div>
          <div class="mem-board" id="mem-board"></div>
          <button type="button" class="btn btn-secondary btn-sm" style="width:100%;margin-top:6px;" id="mem-reset">Shuffle Cards</button>
        </div>
      </div>
    `;

    // Switch games
    const tabs = root.querySelectorAll("[data-game]");
    tabs.forEach((btn) => {
      btn.addEventListener("click", () => {
        tabs.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const g = btn.getAttribute("data-game");
        root.querySelector("#game-ttt").classList.toggle("hidden", g !== "ttt");
        root.querySelector("#game-mem").classList.toggle("hidden", g !== "mem");
      });
    });

    // ---- Tic Tac Toe ----
    const wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
    let board = Array(9).fill("");
    let turn = "X";
    let vsBot = true;
    let gameOver = false;

    const tttBoardEl = root.querySelector("#ttt-board");
    const tttStatusEl = root.querySelector("#ttt-status");

    function checkWin(b) {
      for (const line of wins) {
        const [a, c, d] = line;
        if (b[a] && b[a] === b[c] && b[a] === b[d]) return { winner: b[a], line };
      }
      return b.every(Boolean) ? { winner: "DRAW", line: [] } : null;
    }

    function botPick() {
      // Win if possible
      for (let i = 0; i < 9; i++) {
        if (!board[i]) { board[i] = "O"; if (checkWin(board)?.winner === "O") { board[i] = ""; return i; } board[i] = ""; }
      }
      // Block X
      for (let i = 0; i < 9; i++) {
        if (!board[i]) { board[i] = "X"; if (checkWin(board)?.winner === "X") { board[i] = ""; return i; } board[i] = ""; }
      }
      if (!board[4]) return 4;
      const open = board.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
      return open[Math.floor(Math.random() * open.length)];
    }

    function renderTtt(winLine) {
      tttBoardEl.innerHTML = "";
      board.forEach((v, i) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "ttt-cell" + (v === "O" ? " o" : "") + (winLine && winLine.includes(i) ? " win" : "");
        btn.textContent = v;
        btn.disabled = gameOver || Boolean(v);
        btn.addEventListener("click", () => playTtt(i));
        tttBoardEl.appendChild(btn);
      });
    }

    function playTtt(idx) {
      if (gameOver || board[idx]) return;
      board[idx] = turn;
      const res = checkWin(board);
      if (res) {
        gameOver = true;
        tttStatusEl.textContent = res.winner === "DRAW" ? "Draw! Go again?" : `${res.winner} wins!`;
        renderTtt(res.line);
        return;
      }
      turn = turn === "X" ? "O" : "X";
      tttStatusEl.textContent = vsBot && turn === "O" ? "Bot thinking..." : `Player ${turn}'s turn`;
      renderTtt();
      if (vsBot && turn === "O") {
        setTimeout(() => {
          const pick = botPick();
          if (pick != null) playTtt(pick);
        }, 280);
      }
    }

    function resetTtt() {
      board = Array(9).fill("");
      turn = "X";
      gameOver = false;
      tttStatusEl.textContent = vsBot ? "Your turn (X)" : "Player X's turn";
      renderTtt();
    }

    root.querySelector("#ttt-reset").addEventListener("click", resetTtt);
    root.querySelector("#ttt-mode").addEventListener("click", (e) => {
      vsBot = !vsBot;
      e.target.textContent = vsBot ? "Mode: vs Bot" : "Mode: 2 Players";
      resetTtt();
    });
    resetTtt();

    // ---- Laundry Memory Match ----
    const icons = ["🫧", "👕", "🧺", "🧦", "🧴", "✨"];
    let memCards = [], flipped = [], matched = 0, moves = 0, lock = false;
    const memBoardEl = root.querySelector("#mem-board");
    const memMovesEl = root.querySelector("#mem-moves");
    const memPairsEl = root.querySelector("#mem-pairs");

    function resetMem() {
      memCards = icons.concat(icons)
        .map((icon) => ({ icon, sort: Math.random(), open: false, done: false }))
        .sort((a, b) => a.sort - b.sort);
      flipped = []; matched = 0; moves = 0; lock = false;
      renderMem();
    }

    function renderMem() {
      memMovesEl.textContent = `Moves: ${moves}`;
      memPairsEl.textContent = `Pairs: ${matched} / ${icons.length}`;
      memBoardEl.innerHTML = "";
      memCards.forEach((c, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "mem-card" + (c.open ? " open" : "") + (c.done ? " matched" : "");
        btn.textContent = c.open || c.done ? c.icon : "·";
        btn.setAttribute("aria-label", c.open || c.done ? c.icon : "Hidden card");
        btn.addEventListener("click", () => flipMem(idx));
        memBoardEl.appendChild(btn);
      });
    }

    function flipMem(idx) {
      if (lock) return;
      const card = memCards[idx];
      if (!card || card.open || card.done) return;
      card.open = true;
      flipped.push(idx);
      renderMem();
      if (flipped.length === 2) {
        moves += 1;
        const [a, b] = flipped;
        if (memCards[a].icon === memCards[b].icon) {
          memCards[a].done = true;
          memCards[b].done = true;
          matched += 1;
          flipped = [];
          renderMem();
          if (matched === icons.length && window.WC_UTILS) {
            window.WC_UTILS.showToast(`All matched in ${moves} moves!`, "ok");
          }
        } else {
          lock = true;
          setTimeout(() => {
            memCards[a].open = false;
            memCards[b].open = false;
            flipped = [];
            lock = false;
            renderMem();
          }, 650);
        }
      }
    }

    root.querySelector("#mem-reset").addEventListener("click", resetMem);
    resetMem();
  }

  window.WC_GAMES = { initGames };
})();
