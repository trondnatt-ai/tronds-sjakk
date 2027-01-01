const FB = "https://" + "www.gstatic" + ".com/firebasejs/11.4.0";

const { initializeApp } = await import(`${FB}/firebase-app.js`);
const { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, updateProfile, sendPasswordResetEmail } = await import(`${FB}/firebase-auth.js`);
const { getFirestore, collection, query, where, onSnapshot, doc, updateDoc } = await import(`${FB}/firebase-firestore.js`);
const { getFunctions, httpsCallable } = await import(`${FB}/firebase-functions.js`);
const { Chess } = await import("https://" + "esm.sh/chess.js@1.1.0");

const firebaseConfig = {
  apiKey: "AIzaSyBe5vupMtPSBjFCI1sBOhtPWb-NOdDFiSo",
  authDomain: "tronds-sjakk" + ".firebaseapp.com",
  projectId: "tronds-sjakk",
  storageBucket: "tronds-sjakk.firebasestorage.app",
  messagingSenderId: "973998505471",
  appId: "1:973998505471:web:f5ecd76778d4f0fd43bbca"
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const functions = getFunctions(app, "europe-west1");

const apiCreateGame = httpsCallable(functions, "createGame");
const apiJoinGame = httpsCallable(functions, "joinGame");
const apiMakeMove = httpsCallable(functions, "makeMove");
const apiResignGame = httpsCallable(functions, "resignGame");
const apiClaimTimeout = httpsCallable(functions, "claimTimeout");

let currentUser = null;
let activeGame = null;
let selectedSq = null;
let legalTargets = [];
let unsubLobby = null;
let unsubActive = null;
let unsubFinished = null;

const boardEl = document.getElementById("onlineBoard");
const statusEl = document.getElementById("onStatus");
const lobbyBox = document.getElementById("onLobbyBox");
const lobbyList = document.getElementById("onLobbyList");
const gameControls = document.getElementById("onGameControls");

const ON_TXT = {
  no: {
    yourTurn: "Ditt trekk",
    oppTurn: "Venter på motstanderens trekk...",
    waitingOpp: "Venter på at en motstander blir med...",
    checkWarn: "Sjakk!",
    checkmateWin: "Sjakkmatt! {winner} vinner!",
    checkmateLoss: "Sjakkmatt! {winner} vinner!",
    resignWin: "{loser} ga opp! {winner} vinner!",
    resignLoss: "{loser} ga opp! {winner} vinner!",
    timeoutWin: "Tiden gikk ut! {winner} vinner!",
    timeoutLoss: "Tiden gikk ut! {winner} vinner!",
    drawGame: "Remis! Partiet endte uavgjort.",
    gameOver: "Partiet er over.",
    loginPrompt: "Logg inn for å spille online",
    lobbyPrompt: "Velg et parti i lobbyen eller opprett et nytt",
    emptyLobby: "Ingen ledige utfordringer akkurat nå. Opprett et parti!",
    sending: "Sender trekk til server...",
    white: "Hvit",
    black: "Svart",
    play: "Spill",
    cancelBtn: "Avbryt",
    yes: "Ja",
    no: "Nei",
    abortConfirm: "Vil du avbryte dette nye partiet? Ingen vinner eller taper.",
    abortedStatus: "Partiet ble avbrutt.",
    abortedTitle: "Partiet avbrutt",
    abortedByPlayer: "Avbrutt av {player} innen 1 minutt",
    resignBtn: "Gi opp",
    backToLobby: "Tilbake til lobby",
    cancelConfirm: "Er du sikker på at du vil avbryte og slette denne utfordringen?",
    resignConfirm: "Er du sikker på at du vil gi opp partiet?",
    waitingShort: "Venter...",
    waitingOppShort: "Venter på motstander...",
    you: "Deg",
    Live: "Live",
    logout: "Logg ut",
    openChallenges: "Åpne utfordringer i lobbyen:",
    createBtn: "Opprett parti i lobby 12t + 15m",
    offerDraw: "Tilby remis",
    drawOffered: "Remis tilbudt...",
    oppOfferedDraw: "Motstander tilbyr remis",
    accept: "Godta",
    decline: "Avslå",
    offerDrawConfirm: "Vil du tilby remis til motstanderen?",
    winnerModalTitle: "{winner} vinner!",
    drawTitle: "Remis!",
    byCheckmate: "Ved sjakkmatt",
    byResignation: "{loser} ga opp",
    byTimeout: "{loser} gikk tom for tid",
    byAgreement: "Partiet endte uavgjort"
      rematchBtn: "Omkamp",
    rematchWaiting: "Venter på omkamp...",
    rematchAccept: "Godta omkamp!",
    rematchStarting: "Starter omkamp...",

  },
  en: {
    yourTurn: "Your move",
    oppTurn: "Waiting for opponent's move...",
    waitingOpp: "Waiting for an opponent to join...",
    checkWarn: "Check!",
    checkmateWin: "Checkmate! {winner} wins!",
    checkmateLoss: "Checkmate! {winner} wins!",
    resignWin: "{loser} resigned! {winner} wins!",
    resignLoss: "{loser} resigned! {winner} wins!",
    timeoutWin: "Time ran out! {winner} wins!",
    timeoutLoss: "Time ran out! {winner} wins!",
    drawGame: "Draw! The game ended in a tie.",
    gameOver: "Game over.",
    loginPrompt: "Log in to play online",
    lobbyPrompt: "Choose a game in the lobby or create a new one",
    emptyLobby: "No open challenges right now. Create a game!",
    sending: "Sending move to server...",
    white: "White",
    black: "Black",
    play: "Play",
    yes: "Yes",
    no: "No",
    abortConfirm: "Do you want to abort this new game? Neither player wins or loses.",
    abortedStatus: "The game was aborted.",
    abortedTitle: "Game aborted",
    abortedByPlayer: "Aborted by {player} within 1 minute",
    cancelBtn: "Cancel",
    resignBtn: "Resign",
    backToLobby: "Back to lobby",
    cancelConfirm: "Are you sure you want to cancel and remove this challenge?",
    resignConfirm: "Are you sure you want to resign the game?",
    waitingShort: "Waiting...",
    waitingOppShort: "Waiting for opponent...",
    you: "You",
    secureServer: "Secure server",
    logout: "Log out",
    openChallenges: "Open challenges in the lobby:",
    createBtn: "Create game in lobby 12h + 15m",
    offerDraw: "Offer draw",
    drawOffered: "Draw offered...",
    oppOfferedDraw: "Opponent offers a draw",
    accept: "Accept",
    decline: "Decline",
    offerDrawConfirm: "Do you want to offer a draw to your opponent?",
    winnerModalTitle: "{winner} wins!",
    drawTitle: "Draw!",
    byCheckmate: "By checkmate",
    byResignation: "{loser} resigned",
    byTimeout: "{loser} ran out of time",
    byAgreement: "The game ended in a tie"
      rematchBtn: "Rematch",
    rematchWaiting: "Waiting for rematch...",
    rematchAccept: "Accept rematch!",
    rematchStarting: "Starting rematch...",

  }
};

const tOn = (k) => (ON_TXT[typeof currentLang !== "undefined" && currentLang === "en" ? "en" : "no"][k]);

let lastMoveCount = 0;
let lastShownEmojiAt = 0;
let emojiTimeout = null;

function showFloatingEmoji(emoji) {
  if (!emoji) return;
  let popup = document.getElementById("onEmojiPopup");
  if (!popup) {
    popup = document.createElement("div");
    popup.id = "onEmojiPopup";
    document.body.appendChild(popup);
  }
  popup.style.cssText = "position:fixed; top:40%; left:50%; transform:translate(-50%, -50%) scale(1.2); font-size:80px; pointer-events:none; opacity:1; transition:all 0.25s ease; z-index:9999; text-shadow:0 4px 16px rgba(0,0,0,0.8);";
  popup.textContent = emoji;

  clearTimeout(emojiTimeout);
  emojiTimeout = setTimeout(() => {
    popup.style.opacity = "0";
    popup.style.transform = "translate(-50%, -50%) scale(0.5)";
  }, 2000);
}

document.addEventListener("click", async (e) => {
  const btn = e.target.closest(".emoji-btn");
  if (!btn || !activeGame || activeGame.status !== "active" || !currentUser) return;
  const emoji = btn.dataset.emoji || btn.textContent.trim();
  const myColor = activeGame.blackUid === currentUser.uid ? "b" : "w";
  try {
    await updateDoc(doc(db, "games", activeGame.id), {
      lastEmoji: {
        emoji: emoji,
        by: myColor,
        at: Date.now()
      }
    });
  } catch (err) {
    console.error("Kunne ikke sende emoji:", err);
  }
});

function playOnlineMoveSound() {
  if (typeof soundOn !== "undefined" && !soundOn) return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(190, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(75, ctx.currentTime + 0.08);
    gain.gain.setValueAtTime(0.35, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.08);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.08);
  } catch (e) {}
}

function playOnlineCheckSound() {
  if (typeof soundOn !== "undefined" && !soundOn) return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [660, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = ctx.currentTime + idx * 0.09;
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.35, start);
      gain.gain.exponentialRampToValueAtTime(0.01, start + 0.1);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.1);
    });
  } catch (e) {}
}

function playOnlineEndSound(isDraw) {
  if (typeof soundOn !== "undefined" && !soundOn) return;
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const notes = isDraw ? [440, 440] : [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = ctx.currentTime + idx * 0.11;
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.35, start);
      gain.gain.exponentialRampToValueAtTime(0.01, start + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.14);
    });
  } catch (e) {}
}

function fmtMs(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

function renderOnlineBoard() {
  boardEl.innerHTML = "";
  const chess = new Chess(activeGame ? activeGame.fen : undefined);
  const board = chess.board();
  const myColor = activeGame && currentUser && activeGame.blackUid === currentUser.uid ? "b" : "w";
  const isFlipped = myColor === "b";

  const inCheck = chess.inCheck();
const turnColor = chess.turn();
let lastFrom = null;
let lastTo = null;
if (activeGame && Array.isArray(activeGame.moves) && activeGame.moves.length > 0) {
const lastMoveStr = activeGame.moves[activeGame.moves.length - 1];
const parts = lastMoveStr.split("-");
if (parts.length === 2) {
lastFrom = parts.at(0);
lastTo = parts.at(1);
}
}
for (let i = 0; i < 64; i++) {
const r = isFlipped ? 7 - Math.floor(i / 8) : Math.floor(i / 8);
const c = isFlipped ? 7 - (i % 8) : (i % 8);
const sqName = "abcdefgh".at(c) + (8 - r);
const isLight = (r + c) % 2 === 0;
const piece = board.at(r).at(c);
const sq = document.createElement("div");
sq.className = "square " + (isLight ? "light" : "dark");
if (sqName === lastFrom || sqName === lastTo) {
sq.classList.add("last-move");
}
if (inCheck && piece && piece.type === "k" && piece.color === turnColor) {
sq.classList.add("check");
}
if (selectedSq === sqName) sq.classList.add("selected");
if (legalTargets.includes(sqName)) {
sq.classList.add("legal");
if (piece) sq.classList.add("capture");
}
if (piece) {
const key = piece.color + piece.type.toUpperCase();
const img = document.createElement("img");
img.src = PIECE_IMAGES[key];
img.style.width = "92%";
img.style.height = "92%";
img.style.pointerEvents = "none";
sq.appendChild(img);
}
sq.onclick = () => onSquareClick(sqName, chess, myColor);
boardEl.appendChild(sq);
}
}
async function onSquareClick(sqName, chess, myColor) {
if (!activeGame || activeGame.status !== "active" || !currentUser) return;
if (activeGame.turn !== myColor) return;
if (selectedSq && legalTargets.includes(sqName)) {
const from = selectedSq;
selectedSq = null;
legalTargets = [];
renderOnlineBoard();
statusEl.textContent = tOn("sending");
try {
await apiMakeMove({ gameId: activeGame.id, from, to: sqName, promotion: "q" });
if (activeGame.drawOfferBy) {
await updateDoc(doc(db, "games", activeGame.id), { drawOfferBy: null });
}
} catch (err) {
statusEl.textContent = "Feil: " + err.message;
}
return;
}
const piece = chess.get(sqName);
if (piece && piece.color === myColor) {
selectedSq = sqName;
legalTargets = chess.moves({ square: sqName, verbose: true }).map(m => m.to);
} else {
selectedSq = null;
legalTargets = [];
}
renderOnlineBoard();
}
function canAbortActiveGame(game) {
if (!game || game.status !== "active") return false;
const movesCount = Array.isArray(game.moves) ? game.moves.length : 0;
if (movesCount >= 2) return false;
const startedMs = game.lastMoveAt ? game.lastMoveAt.toMillis() : Date.now();
return (Date.now() - startedMs) < 60000;
}
function updateClocks() {
if (!activeGame) return;
const myColor = currentUser && activeGame.blackUid === currentUser.uid ? "b" : "w";
const now = Date.now();
const lastMs = activeGame.lastMoveAt ? activeGame.lastMoveAt.toMillis() : now;
const elapsed = activeGame.status === "active" ? Math.max(0, now - lastMs) : 0;
const wMs = activeGame.turn === "w" ? activeGame.whiteTimeMs - elapsed : activeGame.whiteTimeMs;
const bMs = activeGame.turn === "b" ? activeGame.blackTimeMs - elapsed : activeGame.blackTimeMs;
const renderCapRow = (el, name, fen, byColor) => {
const key = name + "|" + (fen || "");
if (el.dataset.capKey === key) return;
el.dataset.capKey = key;
el.innerHTML = "";
const span = document.createElement("span");
span.style.marginRight = "6px";
span.textContent = name;
el.appendChild(span);
if (!fen) return;
const boardStr = fen.split(" ").at(0);
const prefix = byColor === "w" ? "b" : "w";
const start = { Q: 1, R: 2, B: 2, N: 2, P: 8 };
const cur = { Q: 0, R: 0, B: 0, N: 0, P: 0 };
for (const ch of boardStr) {
if (byColor === "w" && "qrbnp".includes(ch)) cur[ch.toUpperCase()]++;
if (byColor === "b" && "QRBNP".includes(ch)) cur[ch]++;
}
for (const t of ["Q", "R", "B", "N", "P"]) {
for (let i = 0; i < Math.max(0, start[t] - cur[t]); i++) {
const img = document.createElement("img");
img.src = PIECE_IMAGES[prefix + t];
img.alt = "";
el.appendChild(img);
}
}
};
const topIsWhite = myColor === "b";
const wName = (activeGame.whiteName || tOn("waitingShort")).split("@").at(0);
const bName = (activeGame.blackName || tOn("waitingOppShort")).split("@").at(0);
const topEl = document.getElementById("on-top-name");
const botEl = document.getElementById("on-bot-name");
renderCapRow(topEl, topIsWhite ? wName : bName, activeGame.fen, topIsWhite ? "w" : "b");
renderCapRow(botEl, topIsWhite ? bName : wName, activeGame.fen, topIsWhite ? "b" : "w");
document.getElementById("on-top-color").textContent = topIsWhite ? tOn("white") : tOn("black");
document.getElementById("on-bot-color").textContent = topIsWhite ? tOn("black") : tOn("white");
const topClock = document.getElementById("on-top-clock");
const botClock = document.getElementById("on-bot-clock");
const topTimeEl = document.getElementById("on-top-time");
const botTimeEl = document.getElementById("on-bot-time");
topTimeEl.textContent = fmtMs(topIsWhite ? wMs : bMs);
botTimeEl.textContent = fmtMs(topIsWhite ? bMs : wMs);
topTimeEl.classList.remove("clock-white", "clock-black", "clock-active");
botTimeEl.classList.remove("clock-white", "clock-black", "clock-active");
topClock.className = "clock-box " + (topIsWhite ? "clock-white" : "clock-black");
botClock.className = "clock-box " + (topIsWhite ? "clock-black" : "clock-white");

  topEl.classList.remove("name-active");
  botEl.classList.remove("name-active");

  if (activeGame.status === "active") {
    const isTopTurn = (topIsWhite && activeGame.turn === "w") || (!topIsWhite && activeGame.turn === "b");
    if (isTopTurn) {
      topClock.classList.add("clock-active");
      topEl.classList.add("name-active");
    } else {
      botClock.classList.add("clock-active");
      botEl.classList.add("name-active");
    }
  }


const oppOutOfTime = (myColor === "w" && bMs <= 0) || (myColor === "b" && wMs <= 0);
document.getElementById("onClaimTimeoutBtn").style.display = (activeGame.status === "active" && oppOutOfTime) ? "block" : "none";
if (activeGame.status === "active") {
const resignBtn = document.getElementById("onResignBtn");
if (resignBtn) {
resignBtn.textContent = canAbortActiveGame(activeGame) ? tOn("cancelBtn") : tOn("resignBtn");
}
}
}
setInterval(updateClocks, 1000);
function startListeners(uid) {
if (unsubLobby) unsubLobby();
if (unsubActive) unsubActive();
if (unsubFinished) unsubFinished();
const qLobby = query(collection(db, "games"), where("status", "==", "waiting"));
unsubLobby = onSnapshot(qLobby, (snap) => {
lobbyList.innerHTML = "";
let myWaiting = null;
snap.forEach(docSnap => {
const g = { id: docSnap.id, ...docSnap.data() };
if (g.whiteUid === uid) {
myWaiting = g;
} else {
const row = document.createElement("div");
row.style.cssText = "display:flex; justify-content:space-between; align-items:center; padding:6px 8px; background:rgba(255,255,255,0.06); border-radius:6px;";
row.innerHTML = "" + (g.whiteName || "Spiller").split("@")[0] + " (12t+15m)";
const btn = document.createElement("button");
btn.textContent = tOn("play");
btn.className = "primary lobby-play-btn";
btn.style.cssText = "flex:0 0 auto; padding:4px 12px;";
btn.onclick = async () => {
btn.disabled = true;
try { await apiJoinGame({ gameId: g.id }); } catch (e) { alert(e.message); btn.disabled = false; }
};
row.appendChild(btn);
lobbyList.appendChild(row);
}
});
if (lobbyList.innerHTML === "") {
lobbyList.innerHTML = "" + tOn("emptyLobby") + "";
}
if (myWaiting && (!activeGame || activeGame.status !== "active")) {
activeGame = myWaiting;
syncUI();
}
});
const qActive = query(collection(db, "games"), where("status", "==", "active"));
unsubActive = onSnapshot(qActive, (snap) => {
let found = null;
snap.forEach(docSnap => {
const g = { id: docSnap.id, ...docSnap.data() };
if (g.whiteUid === uid || g.blackUid === uid) found = g;
});
if (found) {
const newCount = (found.moves || []).length;
if (activeGame && activeGame.id === found.id && newCount > lastMoveCount) {
const chessObj = new Chess(found.fen);
if (chessObj.isCheckmate()) {
playOnlineEndSound(false);
} else if (chessObj.isDraw()) {
playOnlineEndSound(true);
} else if (chessObj.inCheck()) {
playOnlineCheckSound();
} else {
playOnlineMoveSound();
}
}
lastMoveCount = newCount;
activeGame = found;
if (unsubFinished) unsubFinished();
const watchedId = found.id;
unsubFinished = onSnapshot(doc(db, "games", watchedId), (gameDoc) => {
if (!gameDoc.exists()) return;
const updated = { id: gameDoc.id, ...gameDoc.data() };
if (updated.status !== "active" && updated.status !== "waiting") {
const finalChess = new Chess(updated.fen);
if (activeGame && activeGame.status === "active") {
const isDrawEnd = updated.winner === "draw" || updated.reason === "draw" || updated.winner === "aborted" || finalChess.isDraw();
playOnlineEndSound(isDrawEnd);
}
activeGame = updated;
lastMoveCount = 0;
syncUI();
}
});
} else if (activeGame && activeGame.status === "active") {
setTimeout(() => {
if (activeGame && activeGame.status === "active") {
activeGame = null;
lastMoveCount = 0;
syncUI();
}
}, 600);
}
syncUI();
});
}
let shownResultForGameId = null;
function askOnlineConfirm(title, message) {
return new Promise((resolve) => {
const modal = document.getElementById("onConfirmModal");
document.getElementById("onConfirmTitle").textContent = title;
document.getElementById("onConfirmText").textContent = message;
const yesBtn = document.getElementById("onConfirmYesBtn");
const noBtn = document.getElementById("onConfirmNoBtn");
yesBtn.textContent = tOn("yes");
noBtn.textContent = tOn("no");
modal.style.display = "flex";
const cleanup = (answer) => {
modal.style.display = "none";
yesBtn.onclick = null;
noBtn.onclick = null;
resolve(answer);
};
yesBtn.onclick = () => cleanup(true);
noBtn.onclick = () => cleanup(false);
});
}
function showOnlineResultModal(title, reason, hideTrophy) {
  const modal = document.getElementById("winModal");
  if (!modal) return;
  const iconEl = document.getElementById("modalIcon");
  if (iconEl) iconEl.style.display = hideTrophy ? "none" : "flex";
  document.getElementById("winnerText").textContent = title;
  document.getElementById("reasonText").textContent = reason;

  const newBtn = document.getElementById("newGameBtn");
  const rematchBtn = document.getElementById("rematchBtn");
  const finishedGame = activeGame;
  const isAborted = finishedGame && (finishedGame.winner === "aborted" || finishedGame.reason === "aborted");

  if (rematchBtn) {
    if (finishedGame && !isAborted) {
      rematchBtn.style.display = "";
      rematchBtn.disabled = false;
      rematchBtn.textContent = finishedGame.rematchGameId ? tOn("rematchAccept") : tOn("rematchBtn");

      rematchBtn.onclick = async () => {
        rematchBtn.disabled = true;
        rematchBtn.textContent = tOn("rematchStarting");
        try {
          if (finishedGame.rematchGameId) {
            const targetId = finishedGame.rematchGameId;
            modal.style.display = "none";
            rematchBtn.style.display = "";
            activeGame = null;
            lastMoveCount = 0;
            await apiJoinGame({ gameId: targetId });
          } else {
            rematchBtn.textContent = tOn("rematchWaiting");
            const res = await apiCreateGame();
            const newGameId = res && res.data && res.data.gameId;
            if (newGameId) {
              await updateDoc(doc(db, "games", finishedGame.id), { rematchGameId: newGameId });
            }
            modal.style.display = "none";
            rematchBtn.style.display = "";
          }
        } catch (err) {
          alert("Omkamp feilet: " + err.message);
          rematchBtn.disabled = false;
          rematchBtn.textContent = tOn("rematchBtn");
        }
      };
    } else {
      rematchBtn.style.display = "none";
    }
  }

  if (newBtn) {
    newBtn.textContent = tOn("backToLobby");
    newBtn.onclick = () => {
      modal.style.display = "none";
      if (rematchBtn) rematchBtn.style.display = "";
      activeGame = null;
      lastMoveCount = 0;
      syncUI();
    };
  }

  const closeBtn = document.getElementById("closeModal");
  if (closeBtn) {
    closeBtn.onclick = () => {
      modal.style.display = "none";
      if (rematchBtn) rematchBtn.style.display = "";
    };
  }

  modal.style.display = "flex";
}

function syncUI() {
const isEn = typeof currentLang !== "undefined" && currentLang === "en";
document.getElementById("onLoginBtn").textContent = isEn ? "Log in with Google" : "Logg inn med Google";
document.getElementById("onEmailLoginBtn").textContent = isEn ? "Log in" : "Logg inn";
document.getElementById("onEmailRegBtn").textContent = isEn ? "New user" : "Ny bruker";
document.getElementById("onForgotPassBtn").textContent = isEn ? "Forgot password?" : "Glemt passord?";
document.getElementById("onEmailInput").placeholder = isEn ? "Email (e.g. Hotmail/Gmail)" : "E-post (f.eks. Hotmail/Gmail)";
document.getElementById("onPassInput").placeholder = isEn ? "Password (min 6 chars)" : "Passord (minst 6 tegn)";
document.getElementById("onNickInput").placeholder = isEn ? "Nickname (new user only)" : "Kallenavn (kun ved ny bruker)";
const secBadge = document.getElementById("onSecBadge");
if (secBadge) secBadge.textContent = isEn ? "Live" : "Live";
const orDiv = document.querySelector("#onLoginArea div[style*='opacity:0.65']");
if (orDiv) orDiv.textContent = isEn ? "— or with email —" : "— eller med e-post —";
if (!activeGame) {
selectedSq = null;
legalTargets = [];
document.getElementById("on-top-name").textContent = isEn ? "Opponent" : "Motstander";
document.getElementById("on-top-color").textContent = isEn ? "Black" : "Svart";
document.getElementById("on-bot-name").textContent = isEn ? "You" : "Deg";
document.getElementById("on-bot-color").textContent = isEn ? "White" : "Hvit";
const topClock = document.getElementById("on-top-clock");
const botClock = document.getElementById("on-bot-clock");
const topTimeEl = document.getElementById("on-top-time");
const botTimeEl = document.getElementById("on-bot-time");
topTimeEl.textContent = "12:00:00";
botTimeEl.textContent = "12:00:00";
topClock.className = "clock-box clock-black";
botClock.className = "clock-box clock-white clock-active";
topTimeEl.classList.remove("clock-white", "clock-black", "clock-active");
botTimeEl.classList.remove("clock-white", "clock-black", "clock-active");
}
document.querySelectorAll(".lobby-play-btn").forEach(b => {
b.textContent = tOn("play");
});
const isWaiting = activeGame && activeGame.status === "waiting";
const isFinished = activeGame && activeGame.status !== "waiting" && activeGame.status !== "active";
const resignBtn = document.getElementById("onResignBtn");
if (isFinished) {
resignBtn.textContent = tOn("backToLobby");
} else if (isWaiting || canAbortActiveGame(activeGame)) {
resignBtn.textContent = tOn("cancelBtn");
} else {
resignBtn.textContent = tOn("resignBtn");
}
document.getElementById("onLogoutBtn").textContent = tOn("logout");
document.getElementById("onCreateBtn").textContent = tOn("createBtn");
const panelTitle = document.querySelector("#online .panel h1");
if (panelTitle) {
panelTitle.textContent = isEn ? " 12h + 15m" : " 12t + 15m";
}
const lobbyHeader = lobbyBox.querySelector("div");
if (lobbyHeader) {
lobbyHeader.textContent = tOn("openChallenges");
}
if (lobbyList.children.length === 1 && !lobbyList.querySelector("button")) {
lobbyList.innerHTML = "" + tOn("emptyLobby") + "";
}
if (!currentUser) {
lobbyBox.style.display = "none";
gameControls.style.display = "none";
statusEl.textContent = tOn("loginPrompt");
renderOnlineBoard();
return;
}
if (activeGame) {
lobbyBox.style.display = "none";
gameControls.style.display = "flex";
const myColor = activeGame.blackUid === currentUser.uid ? "b" : "w";
const chessState = new Chess(activeGame.fen);
if (activeGame.lastEmoji && activeGame.lastEmoji.at > lastShownEmojiAt) {
lastShownEmojiAt = activeGame.lastEmoji.at;
showFloatingEmoji(activeGame.lastEmoji.emoji);
}
if (activeGame.status === "waiting") {
statusEl.textContent = tOn("waitingOpp");
} else if (activeGame.status !== "active") {
const wName = (activeGame.whiteName || tOn("white")).split("@")[0];
const bName = (activeGame.blackName || tOn("black")).split("@")[0];
const isAborted = activeGame.winner === "aborted" || activeGame.reason === "aborted";
const isDraw = activeGame.winner === "draw" || activeGame.reason === "draw" || activeGame.reason === "stalemate" || chessState.isDraw();
let winnerName = wName;
let loserName = bName;
if (activeGame.winner === "black" || (chessState.isCheckmate() && chessState.turn() === "w")) {
winnerName = bName;
loserName = wName;
}
const fillNames = (str) => str.replace("{winner}", winnerName).replace("{loser}", loserName);
let statusMsg = tOn("gameOver");
let modalTitle = "";
let modalReason = "";
if (isAborted) {
const aborter = (activeGame.abortedBy || "").split("@")[0] || wName;
statusMsg = tOn("abortedStatus");
modalTitle = tOn("abortedTitle");
modalReason = tOn("abortedByPlayer").replace("{player}", aborter);
} else if (isDraw) {
statusMsg = tOn("drawGame");
modalTitle = tOn("drawTitle");
modalReason = tOn("byAgreement");
} else if (activeGame.reason === "resigned") {
statusMsg = "🏆 " + fillNames(tOn("resignWin"));
modalTitle = "🏆 " + fillNames(tOn("winnerModalTitle"));
modalReason = fillNames(tOn("byResignation"));
} else if (activeGame.reason === "timeout") {
statusMsg = "🏆 " + fillNames(tOn("timeoutWin"));
modalTitle = "🏆 " + fillNames(tOn("winnerModalTitle"));
modalReason = fillNames(tOn("byTimeout"));
} else if (chessState.isCheckmate() || activeGame.reason === "checkmate") {
statusMsg = "🏆 " + fillNames(tOn("checkmateWin"));
modalTitle = "🏆 " + fillNames(tOn("winnerModalTitle"));
modalReason = tOn("byCheckmate");
} else {
statusMsg = "🏆 " + fillNames(tOn("winnerModalTitle"));
modalTitle = statusMsg;
modalReason = "";
}
statusEl.textContent = statusMsg;
if (modalTitle && shownResultForGameId !== activeGame.id) {
      const rBtn = document.getElementById("rematchBtn");
    if (rBtn && activeGame.rematchGameId && !rBtn.disabled) {
      rBtn.textContent = tOn("rematchAccept");
    }

shownResultForGameId = activeGame.id;
showOnlineResultModal(modalTitle, modalReason, isDraw || isAborted);
}
} else {
shownResultForGameId = null;
const baseText = activeGame.turn === myColor ? tOn("yourTurn") : tOn("oppTurn");
statusEl.textContent = chessState.inCheck() ? "⚠️ " + tOn("checkWarn") + " — " + baseText : baseText;
}
document.getElementById("onMovesHistory").textContent = (activeGame.moves || []).join(", ");
const offerBtn = document.getElementById("onOfferDrawBtn");
const offerBox = document.getElementById("onDrawOfferBox");
if (activeGame.status === "active") {
offerBtn.style.display = "block";
if (activeGame.drawOfferBy === myColor) {
offerBtn.textContent = tOn("drawOffered");
offerBtn.disabled = true;
offerBox.style.display = "none";
} else if (activeGame.drawOfferBy && activeGame.drawOfferBy !== myColor) {
offerBtn.style.display = "none";
offerBox.style.display = "flex";
document.getElementById("onDrawOfferText").textContent = tOn("oppOfferedDraw");
document.getElementById("onAcceptDrawBtn").textContent = tOn("accept");
document.getElementById("onDeclineDrawBtn").textContent = tOn("decline");
} else {
offerBtn.textContent = tOn("offerDraw");
offerBtn.disabled = false;
offerBox.style.display = "none";
}
} else {
offerBtn.style.display = "none";
offerBox.style.display = "none";
}
} else {
activeGame = null;
lastShownEmojiAt = 0;
lobbyBox.style.display = "flex";
gameControls.style.display = "none";
statusEl.textContent = tOn("lobbyPrompt");
}
updateClocks();
renderOnlineBoard();
}
document.getElementById("onLoginBtn").onclick = () => {
const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: "select_account" });
signInWithPopup(auth, provider);
};
document.getElementById("onEmailLoginBtn").onclick = async () => {
const email = document.getElementById("onEmailInput").value.trim();
const pass = document.getElementById("onPassInput").value;
if (!email || !pass) return alert("Skriv inn både e-post og passord.");
try {
await signInWithEmailAndPassword(auth, email, pass);
} catch (e) {
alert("Innlogging feilet: " + e.message);
}
};
document.getElementById("onEmailRegBtn").onclick = async () => {
const nick = document.getElementById("onNickInput").value.trim();
const email = document.getElementById("onEmailInput").value.trim();
const pass = document.getElementById("onPassInput").value;
if (!email || pass.length < 6) return alert("Skriv inn e-post og et passord på minst 6 tegn.");
try {
const cred = await createUserWithEmailAndPassword(auth, email, pass);
const displayName = nick || email.split("@")[0];
await updateProfile(cred.user, { displayName });
await cred.user.getIdToken(true);
await cred.user.reload();
document.getElementById("onUserName").textContent = displayName;
} catch (e) {
alert("Registrering feilet: " + e.message);
}
};
document.getElementById("onForgotPassBtn").onclick = async (e) => {
e.preventDefault();
const email = document.getElementById("onEmailInput").value.trim();
if (!email) return alert("Skriv inn e-postadressen din i feltet over først, og trykk deretter «Glemt passord?».");
try {
await sendPasswordResetEmail(auth, email);
alert("E-post for å tilbakestille passord er sendt til " + email + " (sjekk eventuelt søppelpost).");
} catch (err) {
alert("Kunne ikke sende e-post: " + err.message);
}
};
document.getElementById("onLogoutBtn").onclick = () => signOut(auth);
document.getElementById("onCreateBtn").onclick = async () => {
try {
await apiCreateGame();
} catch (e) {
alert(e.message);
}
};
document.getElementById("onResignBtn").onclick = async () => {
if (!activeGame) return;
if (activeGame.status !== "waiting" && activeGame.status !== "active") {
activeGame = null;
lastMoveCount = 0;
syncUI();
return;
}
const isWaiting = activeGame.status === "waiting";
const isAbort = !isWaiting && canAbortActiveGame(activeGame);
let title = tOn("resignBtn");
let msg = tOn("resignConfirm");
if (isWaiting) {
title = tOn("cancelBtn");
msg = tOn("cancelConfirm");
} else if (isAbort) {
title = tOn("cancelBtn");
msg = tOn("abortConfirm");
}
const ok = await askOnlineConfirm(title, msg);
if (!ok) return;
try {
if (isAbort) {
const myName = (currentUser && (currentUser.displayName || currentUser.email)) || "Spiller";
await updateDoc(doc(db, "games", activeGame.id), {
status: "finished",
winner: "aborted",
reason: "aborted",
abortedBy: myName,
drawOfferBy: null
});
} else {
await apiResignGame({ gameId: activeGame.id });
if (isWaiting) {
activeGame = null;
syncUI();
}
}
} catch (e) {
alert(e.message);
}
};
document.getElementById("onClaimTimeoutBtn").onclick = async () => {
if (!activeGame) return;
try {
await apiClaimTimeout({ gameId: activeGame.id });
} catch (e) {
alert(e.message);
}
};
document.getElementById("onOfferDrawBtn").onclick = async () => {
if (!activeGame || activeGame.status !== "active" || !currentUser) return;
const ok = await askOnlineConfirm(tOn("offerDraw"), tOn("offerDrawConfirm"));
if (!ok) return;
const myColor = activeGame.blackUid === currentUser.uid ? "b" : "w";
try {
await updateDoc(doc(db, "games", activeGame.id), { drawOfferBy: myColor });
} catch (e) {
alert(e.message);
}
};
document.getElementById("onAcceptDrawBtn").onclick = async () => {
if (!activeGame) return;
try {
await updateDoc(doc(db, "games", activeGame.id), {
status: "finished",
winner: "draw",
reason: "draw",
drawOfferBy: null
});
} catch (e) {
alert(e.message);
}
};
document.getElementById("onDeclineDrawBtn").onclick = async () => {
  if (!activeGame) return;
  try {
    await updateDoc(doc(db, "games", activeGame.id), { drawOfferBy: null });
  } catch (e) {
    alert(e.message);
  }
};

onAuthStateChanged(auth, (user) => {
  currentUser = user;
  document.getElementById("onLoginArea").style.display = user ? "none" : "flex";
  document.getElementById("onUserRow").style.display = user ? "flex" : "none";
  document.getElementById("onLogoutBtn").style.display = user ? "inline-block" : "none";

  if (user) {
    document.getElementById("onUserName").textContent = user.displayName || user.email.split("@")[0];
    startListeners(user.uid);
  } else {
    activeGame = null;
    syncUI();
  }
});

renderOnlineBoard();
document.querySelectorAll(".lang-switch button").forEach(btn => btn.addEventListener("click", () => setTimeout(syncUI, 50)));

