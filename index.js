
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { Chess } = require("chess.js");

initializeApp();
const db = getFirestore();

const INITIAL_TIME_MS = 12 * 60 * 60 * 1000; // 12 timer i millisekunder
const INCREMENT_MS = 15 * 60 * 1000;       // 15 minutter inkrement per trekk
const REGION = "europe-west1";             // Server i Europa for rask responstid

// Hjelpefunksjon: Sjekk om spilleren allerede har et ventende eller aktivt parti
async function hasActiveOrWaitingGame(uid) {
  const asWhite = await db.collection("games")
    .where("whiteUid", "==", uid)
    .where("status", "in", ["waiting", "active"])
    .limit(1)
    .get();
  if (!asWhite.empty) return true;

  const asBlack = await db.collection("games")
    .where("blackUid", "==", uid)
    .where("status", "in", ["waiting", "active"])
    .limit(1)
    .get();
  return !asBlack.empty;
}

// 1. Opprett nytt parti i den åpne lobbyen
exports.createGame = onCall({ region: REGION }, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Du må være logget inn for å opprette et parti.");
  }

  const uid = request.auth.uid;
  const name = (request.auth.token.name || request.auth.token.email || "Spiller").slice(0, 24);

  if (await hasActiveOrWaitingGame(uid)) {
    throw new HttpsError("failed-precondition", "Du har allerede et aktivt eller ventende parti.");
  }

  const chess = new Chess();
  const gameRef = db.collection("games").doc();

  await gameRef.set({
    whiteUid: uid,
    whiteName: name,
    blackUid: null,
    blackName: null,
    status: "waiting",
    fen: chess.fen(),
    turn: "w",
    whiteTimeMs: INITIAL_TIME_MS,
    blackTimeMs: INITIAL_TIME_MS,
    lastMoveAt: null,
    createdAt: FieldValue.serverTimestamp(),
    moves: [],
    winner: null,
    reason: null
  });

  return { gameId: gameRef.id };
});

// 2. Bli med i et åpent parti i lobbyen (maks 2 spillere)
exports.joinGame = onCall({ region: REGION }, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Du må være logget inn.");
  }

  const { gameId } = request.data || {};
  if (!gameId || typeof gameId !== "string") {
    throw new HttpsError("invalid-argument", "Mangler gyldig parti-ID.");
  }

  const uid = request.auth.uid;
  const name = (request.auth.token.name || request.auth.token.email || "Spiller").slice(0, 24);

  if (await hasActiveOrWaitingGame(uid)) {
    throw new HttpsError("failed-precondition", "Du kan bare delta i ett aktivt parti av gangen.");
  }

  const gameRef = db.collection("games").doc(gameId);

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(gameRef);
    if (!snap.exists) {
      throw new HttpsError("not-found", "Partiet finnes ikke.");
    }
    const game = snap.data();

    if (game.status !== "waiting" || game.blackUid !== null) {
      throw new HttpsError("failed-precondition", "Partiet er allerede fullt eller startet.");
    }
    if (game.whiteUid === uid) {
      throw new HttpsError("failed-precondition", "Du kan ikke spille mot deg selv.");
    }

    tx.update(gameRef, {
      blackUid: uid,
      blackName: name,
      status: "active",
      lastMoveAt: FieldValue.serverTimestamp()
    });
  });

  return { joined: true };
});

// 3. Utfør et trekk med full server-validering og 12t + 15m klokke
exports.makeMove = onCall({ region: REGION }, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Du må være logget inn.");
  }

  const { gameId, from, to, promotion } = request.data || {};
  if (!gameId || !from || !to) {
    throw new HttpsError("invalid-argument", "Ugyldige trekkdata.");
  }

  const uid = request.auth.uid;
  const gameRef = db.collection("games").doc(gameId);
  const nowMs = Date.now();

  return await db.runTransaction(async (tx) => {
    const snap = await tx.get(gameRef);
    if (!snap.exists) {
      throw new HttpsError("not-found", "Partiet finnes ikke.");
    }
    const game = snap.data();

    if (game.status !== "active") {
      throw new HttpsError("failed-precondition", "Partiet er ikke aktivt.");
    }

    const isWhiteTurn = game.turn === "w";
    if ((isWhiteTurn && game.whiteUid !== uid) || (!isWhiteTurn && game.blackUid !== uid)) {
      throw new HttpsError("permission-denied", "Det er ikke din tur.");
    }

    const lastMoveMs = game.lastMoveAt ? game.lastMoveAt.toMillis() : nowMs;
    const elapsedMs = Math.max(0, nowMs - lastMoveMs);
    let remainingMs = (isWhiteTurn ? game.whiteTimeMs : game.blackTimeMs) - elapsedMs;

    // Sjekk om tiden gikk ut før trekket ble gjort
    if (remainingMs <= 0) {
      tx.update(gameRef, {
        status: "finished",
        winner: isWhiteTurn ? "black" : "white",
        reason: "timeout",
        whiteTimeMs: isWhiteTurn ? 0 : game.whiteTimeMs,
        blackTimeMs: isWhiteTurn ? game.blackTimeMs : 0
      });
      return { status: "timeout" };
    }

    // Valider trekket med chess.js
    const chess = new Chess(game.fen);
    let moveResult;
    try {
      moveResult = chess.move({ from, to, promotion: promotion || "q" });
    } catch (e) {
      throw new HttpsError("invalid-argument", "Ulovlig sjakktrekk.");
    }
    if (!moveResult) {
      throw new HttpsError("invalid-argument", "Ulovlig sjakktrekk.");
    }

    // Legg til 15 minutter inkrement hvis partiet fortsetter
    let nextStatus = "active";
    let winner = null;
    let reason = null;

    if (chess.isCheckmate()) {
      nextStatus = "finished";
      winner = isWhiteTurn ? "white" : "black";
      reason = "checkmate";
    } else if (chess.isDraw() || chess.isStalemate() || chess.isThreefoldRepetition() || chess.isInsufficientMaterial()) {
      nextStatus = "finished";
      winner = "draw";
      reason = chess.isStalemate() ? "stalemate" : "draw";
    } else {
      remainingMs += INCREMENT_MS;
    }

    const updateData = {
      fen: chess.fen(),
      turn: chess.turn(),
      lastMoveAt: FieldValue.serverTimestamp(),
      moves: FieldValue.arrayUnion(`${from}-${to}${moveResult.promotion ? "=" + moveResult.promotion : ""}`),
      status: nextStatus,
      winner,
      reason,
      drawOfferBy: null
    };

    if (isWhiteTurn) {
      updateData.whiteTimeMs = remainingMs;
    } else {
      updateData.blackTimeMs = remainingMs;
    }

    tx.update(gameRef, updateData);
    return { status: nextStatus, san: moveResult.san };
  });
});

// 4. Gi opp partiet (eller avbryt ventende utfordring i lobbyen)
exports.resignGame = onCall({ region: REGION }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Du må være logget inn.");

  const { gameId } = request.data || {};
  const uid = request.auth.uid;
  const gameRef = db.collection("games").doc(gameId);

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(gameRef);
    if (!snap.exists) throw new HttpsError("not-found", "Partiet finnes ikke.");
    const game = snap.data();

    if (game.status === "waiting" && game.whiteUid === uid) {
      tx.delete(gameRef);
      return;
    }

    if (game.status !== "active") {
      throw new HttpsError("failed-precondition", "Partiet er ikke aktivt.");
    }

    if (game.whiteUid !== uid && game.blackUid !== uid) {
      throw new HttpsError("permission-denied", "Du er ikke med i dette partiet.");
    }

    tx.update(gameRef, {
      status: "finished",
      winner: game.whiteUid === uid ? "black" : "white",
      reason: "resigned"
    });
  });

  return { ok: true };
});

// 5. Krev seier hvis motstanderens 12-timersklokke har gått til 0
exports.claimTimeout = onCall({ region: REGION }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Du må være logget inn.");

  const { gameId } = request.data || {};
  const gameRef = db.collection("games").doc(gameId);
  const nowMs = Date.now();

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(gameRef);
    if (!snap.exists) return;
    const game = snap.data();
    if (game.status !== "active" || !game.lastMoveAt) return;

    const isWhiteTurn = game.turn === "w";
    const elapsedMs = Math.max(0, nowMs - game.lastMoveAt.toMillis());
    const remainingMs = (isWhiteTurn ? game.whiteTimeMs : game.blackTimeMs) - elapsedMs;

    if (remainingMs <= 0) {
      tx.update(gameRef, {
        status: "finished",
        winner: isWhiteTurn ? "black" : "white",
        reason: "timeout",
        whiteTimeMs: isWhiteTurn ? 0 : game.whiteTimeMs,
        blackTimeMs: isWhiteTurn ? game.blackTimeMs : 0
      });
    }
  });

  return { ok: true };
});

// 6. Tilby, godta eller avslå remis (draw)
exports.handleDraw = onCall({ region: REGION }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Du må være logget inn.");

  const { gameId, action } = request.data || {};
  if (!gameId || !["offer", "accept", "decline"].includes(action)) {
    throw new HttpsError("invalid-argument", "Ugyldig handling.");
  }

  const uid = request.auth.uid;
  const gameRef = db.collection("games").doc(gameId);

  await db.runTransaction(async (tx) => {
    const snap = await tx.get(gameRef);
    if (!snap.exists) throw new HttpsError("not-found", "Partiet finnes ikke.");
    const game = snap.data();

    if (game.status !== "active") {
      throw new HttpsError("failed-precondition", "Partiet er ikke aktivt.");
    }

    const myColor = game.whiteUid === uid ? "w" : (game.blackUid === uid ? "b" : null);
    if (!myColor) {
      throw new HttpsError("permission-denied", "Du er ikke med i dette partiet.");
    }

    if (action === "offer") {
      tx.update(gameRef, { drawOfferBy: myColor });
    } else if (action === "accept") {
      if (!game.drawOfferBy || game.drawOfferBy === myColor) {
        throw new HttpsError("failed-precondition", "Ingen aktivt remistilbud å godta.");
      }
      tx.update(gameRef, {
        status: "finished",
        winner: "draw",
        reason: "draw",
        drawOfferBy: null
      });
    } else if (action === "decline") {
      tx.update(gameRef, { drawOfferBy: null });
    }
  });

  return { ok: true };
});
