import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.0/firebase-app.js";
import {
  getAuth,
  signInAnonymously,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js";
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  setDoc,
  onSnapshot,
  runTransaction,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js";

// Your Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyCTof1bWcRxANBhFzNPQYooagWqcgjzadY",
  authDomain: "combo-con-pra-sat.firebaseapp.com",
  projectId: "combo-con-pra-sat",
  storageBucket: "combo-con-pra-sat.firebasestorage.app",
  messagingSenderId: "1057978908041",
  appId: "1:1057978908041:web:fbbd8e2dba67a0869a7558"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// Sample placeholder card pool (replace or expand with your own custom card definitions)
const CARD_POOL = [
  { id: "c1", name: "Royal Steward", zone: "castle", cost: 3, tag: "key", coinGain: 1, basePts: 2, perTag: { tag: "key", pts: 2 }, desc: "+1 coin on place; +2 pts per Key card." },
  { id: "c2", name: "Gate Sentinel", zone: "castle", cost: 2, tag: "shield", coinGain: 0, basePts: 3, perZone: { zone: "castle", pts: 1 }, desc: "+1 pt per Castle card in grid." },
  { id: "c3", name: "Court Archivist", zone: "castle", cost: 4, tag: "scroll", coinGain: 2, basePts: 4, perTag: { tag: "scroll", pts: 3 }, desc: "+2 coins on place; +3 pts per Scroll card." },
  { id: "c4", name: "Tax Collector", zone: "castle", cost: 3, tag: "coin", coinGain: 3, basePts: 1, perTag: { tag: "coin", pts: 2 }, desc: "+3 coins on place; +2 pts per Coin card." },
  { id: "v1", name: "Blacksmith", zone: "village", cost: 2, tag: "key", coinGain: 1, basePts: 2, perTag: { tag: "key", pts: 2 }, desc: "+1 coin on place; +2 pts per Key card." },
  { id: "v2", name: "Grain Merchant", zone: "village", cost: 2, tag: "coin", coinGain: 2, basePts: 2, perZone: { zone: "village", pts: 1 }, desc: "+2 coins on place; +1 pt per Village card." },
  { id: "v3", name: "Town Scribe", zone: "village", cost: 3, tag: "scroll", coinGain: 1, basePts: 3, perTag: { tag: "scroll", pts: 2 }, desc: "+1 coin on place; +2 pts per Scroll card." },
  { id: "v4", name: "Watchman", zone: "village", cost: 1, tag: "shield", coinGain: 1, basePts: 2, perTag: { tag: "shield", pts: 2 }, desc: "+1 coin on place; +2 pts per Shield card." }
];

let currentUser = null;
let currentRoomId = null;
let latestRoom = null;
let selectedDraft = null; // { market: "castle" | "village", index: number }
let unsubscribeRoom = null;

const el = {
  authStatus: document.getElementById("auth-status"),
  playerName: document.getElementById("player-name"),
  roomCode: document.getElementById("room-code"),
  createRoomBtn: document.getElementById("create-room-btn"),
  joinRoomBtn: document.getElementById("join-room-btn"),
  roomInfo: document.getElementById("room-info"),
  gameBoard: document.getElementById("game-board"),
  startGameBtn: document.getElementById("start-game-btn"),
  turnCounter: document.getElementById("turn-counter"),
  activePlayer: document.getElementById("active-player"),
  myCoins: document.getElementById("my-coins"),
  myScore: document.getElementById("my-score"),
  castleMarket: document.getElementById("castle-market"),
  villageMarket: document.getElementById("village-market"),
  myGrid: document.getElementById("my-grid"),
  playersList: document.getElementById("players-list")
};

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildDeck(zone, repeats = 4) {
  const base = CARD_POOL.filter((c) => c.zone === zone);
  const deck = [];
  for (let r = 0; r < repeats; r++) {
    base.forEach((card, idx) => {
      deck.push({ ...card, uid: `${zone}_${r}_${idx}_${Math.random().toString(36).slice(2, 6)}` });
    });
  }
  return shuffle(deck);
}

function calculateScore(grid) {
  const placed = grid.filter(Boolean);
  let score = 0;
  for (const card of placed) {
    score += card.basePts || 0;
    if (card.perTag) {
      const count = placed.filter((c) => c.tag === card.perTag.tag).length;
      score += count * card.perTag.pts;
    }
    if (card.perZone) {
      const count = placed.filter((c) => c.zone === card.perZone.zone).length;
      score += count * card.perZone.pts;
    }
  }
  return score;
}

function createInitialGameState(playerOrder) {
  const castleDeck = buildDeck("castle", 4);
  const villageDeck = buildDeck("village", 4);
  return {
    status: "playing",
    turn: 1,
    maxTurns: 9,
    turnOrder: playerOrder,
    activeIndex: 0,
    castleMarket: castleDeck.splice(0, 3),
    villageMarket: villageDeck.splice(0, 3),
    castleDeck,
    villageDeck,
    updatedAt: serverTimestamp()
  };
}

signInAnonymously(auth).catch((err) => {
  console.error("Anonymous sign-in failed:", err);
  el.authStatus.textContent = `Auth error: ${err.code || err.message}`;
});

onAuthStateChanged(auth, (user) => {
  currentUser = user;
  if (user) {
    el.authStatus.textContent = `Online • ${user.uid.slice(0, 6)}`;
  } else {
    el.authStatus.textContent = "Signed out";
  }
});

function getRoomRef(roomId) {
  return doc(db, "rooms", roomId);
}

function getPlayerRef(roomId, uid) {
  return doc(db, "rooms", roomId, "players", uid);
}

async function joinOrCreateRoom(isCreate) {
  if (!currentUser) {
    alert("Still signing in to Firebase. Check if Anonymous sign-in is enabled in Firebase Console.");
    return;
  }

  const name = (el.playerName.value || "").trim() || `Player_${currentUser.uid.slice(0, 4)}`;
  let roomId = (el.roomCode.value || "").trim().toUpperCase();

  if (!roomId) {
    roomId = `ROOM_${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
    el.roomCode.value = roomId;
  }

  try {
    const roomRef = getRoomRef(roomId);
    const snap = await getDoc(roomRef);

    if (!snap.exists()) {
      if (!isCreate) {
        alert("Room does not exist. Click Create Room first.");
        return;
      }
      await setDoc(roomRef, {
        hostUid: currentUser.uid,
        status: "lobby",
        turn: 0,
        maxTurns: 9,
        turnOrder: [currentUser.uid],
        activeIndex: 0,
        castleMarket: [],
        villageMarket: [],
        castleDeck: [],
        villageDeck: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    } else {
      await runTransaction(db, async (tx) => {
        const rDoc = await tx.get(roomRef);
        const data = rDoc.data();
        const order = Array.isArray(data.turnOrder) ? data.turnOrder : [];
        if (!order.includes(currentUser.uid) && order.length < 5) {
          tx.update(roomRef, {
            turnOrder: [...order, currentUser.uid],
            updatedAt: serverTimestamp()
          });
        }
      });
    }

    const playerRef = getPlayerRef(roomId, currentUser.uid);
    const existingPlayer = await getDoc(playerRef);
    if (!existingPlayer.exists()) {
      await setDoc(playerRef, {
        uid: currentUser.uid,
        name,
        coins: 8,
        score: 0,
        grid: Array(9).fill(null),
        joinedAt: serverTimestamp()
      });
    } else {
      await setDoc(playerRef, { name }, { merge: true });
    }

    subscribeToRoom(roomId);
  } catch (err) {
    console.error("Failed to create/join room:", err);
    alert(`Room error: ${err.code || err.message}`);
  }
}

function subscribeToRoom(roomId) {
  if (unsubscribeRoom) unsubscribeRoom();
  currentRoomId = roomId;
  el.gameBoard.classList.remove("hidden");
  el.roomInfo.textContent = `Connected to Room: ${roomId}`;

  let playersMap = {};

  const roomUnsub = onSnapshot(
    getRoomRef(roomId),
    (snap) => {
      if (!snap.exists()) return;
      latestRoom = { id: snap.id, ...snap.data() };
      render(latestRoom, playersMap);
    },
    (err) => {
      console.error("Room listener error:", err);
      el.roomInfo.textContent = `Room sync error: ${err.code || err.message}`;
    }
  );

  const playersUnsub = onSnapshot(
    collection(db, "rooms", roomId, "players"),
    (qs) => {
      playersMap = {};
      qs.forEach((d) => {
        playersMap[d.id] = d.data();
      });
      if (latestRoom) render(latestRoom, playersMap);
    },
    (err) => {
      console.error("Players listener error:", err);
    }
  );

  unsubscribeRoom = () => {
    roomUnsub();
    playersUnsub();
  };
}

el.createRoomBtn.addEventListener("click", () => joinOrCreateRoom(true));
el.joinRoomBtn.addEventListener("click", () => joinOrCreateRoom(false));

el.startGameBtn.addEventListener("click", async () => {
  if (!currentRoomId || !latestRoom || !currentUser) return;
  if (latestRoom.hostUid !== currentUser.uid) {
    alert("Only the room host can start or reset the match.");
    return;
  }

  try {
    const roomRef = getRoomRef(currentRoomId);
    const order = latestRoom.turnOrder || [currentUser.uid];
    const initState = createInitialGameState(order);

    await setDoc(roomRef, { ...latestRoom, ...initState }, { merge: true });

    await Promise.all(
      order.map((uid) =>
        setDoc(
          getPlayerRef(currentRoomId, uid),
          {
            coins: 8,
            score: 0,
            grid: Array(9).fill(null)
          },
          { merge: true }
        )
      )
    );

    selectedDraft = null;
  } catch (err) {
    console.error("Failed to start game:", err);
    alert(`Start game error: ${err.code || err.message}`);
  }
});

async function handlePlaceSelectedCard(cellIndex) {
  if (!currentRoomId || !currentUser || !selectedDraft) return;
  const { market, index } = selectedDraft;

  try {
    await runTransaction(db, async (tx) => {
      const roomRef = getRoomRef(currentRoomId);
      const playerRef = getPlayerRef(currentRoomId, currentUser.uid);

      const roomSnap = await tx.get(roomRef);
      const playerSnap = await tx.get(playerRef);
      if (!roomSnap.exists() || !playerSnap.exists()) return;

      const room = roomSnap.data();
      const player = playerSnap.data();

      if (room.status !== "playing") throw new Error("Match has not started or has ended.");
      const activeUid = room.turnOrder[room.activeIndex];
      if (activeUid !== currentUser.uid) throw new Error("It is not your turn.");

      const grid = [...(player.grid || Array(9).fill(null))];
      if (grid[cellIndex]) throw new Error("Cell is already occupied.");

      const marketList = market === "castle" ? [...room.castleMarket] : [...room.villageMarket];
      const deckList = market === "castle" ? [...room.castleDeck] : [...room.villageDeck];
      const card = marketList[index];
      if (!card) throw new Error("Card is no longer available.");

      const cost = Number(card.cost || 0);
      const currentCoins = Number(player.coins || 0);
      if (currentCoins < cost) throw new Error("Not enough coins.");

      marketList.splice(index, 1);
      if (deckList.length > 0) {
        marketList.push(deckList.shift());
      }

      grid[cellIndex] = card;
      const newCoins = currentCoins - cost + Number(card.coinGain || 0);
      const newScore = calculateScore(grid);

      tx.update(playerRef, {
        grid,
        coins: newCoins,
        score: newScore
      });

      const nextIndex = (room.activeIndex + 1) % room.turnOrder.length;
      const wrappedRound = nextIndex === 0;
      const nextTurn = wrappedRound ? room.turn + 1 : room.turn;
      const finished = nextTurn > room.maxTurns;

      tx.update(roomRef, {
        activeIndex: nextIndex,
        turn: finished ? room.maxTurns : nextTurn,
        status: finished ? "finished" : "playing",
        castleMarket: market === "castle" ? marketList : room.castleMarket,
        villageMarket: market === "village" ? marketList : room.villageMarket,
        castleDeck: market === "castle" ? deckList : room.castleDeck,
        villageDeck: market === "village" ? deckList : room.villageDeck,
        updatedAt: serverTimestamp()
      });
    });

    selectedDraft = null;
  } catch (err) {
    alert(err.message);
  }
}

function renderMarket(container, cards, marketName, isMyTurn) {
  container.innerHTML = "";
  (cards || []).forEach((card, idx) => {
    const div = document.createElement("div");
    const isSelected = selectedDraft && selectedDraft.market === marketName && selectedDraft.index === idx;
    div.className = `card ${card.zone} ${isSelected ? "selected" : ""}`;
    div.innerHTML = `
      <div class="card-title">${card.name}</div>
      <div class="card-meta">Cost: ${card.cost}🪙 • Base: ${card.basePts}⭐</div>
      <div class="card-desc">${card.desc}</div>
    `;
    div.addEventListener("click", () => {
      if (!isMyTurn) return;
      selectedDraft = isSelected ? null : { market: marketName, index: idx };
      if (latestRoom) render(latestRoom, {});
    });
    container.appendChild(div);
  });
}

function renderGrid(grid) {
  el.myGrid.innerHTML = "";
  const cells = grid && grid.length === 9 ? grid : Array(9).fill(null);
  cells.forEach((card, idx) => {
    const cell = document.createElement("div");
    if (card) {
      cell.className = `cell filled card ${card.zone}`;
      cell.innerHTML = `
        <div class="card-title">${card.name}</div>
        <div class="card-meta">${card.zone.toUpperCase()} • ${card.tag}</div>
        <div class="card-desc">${card.desc}</div>
      `;
    } else {
      cell.className = "cell";
      cell.innerHTML = `<span class="muted">Slot ${idx + 1}</span>`;
      cell.addEventListener("click", () => handlePlaceSelectedCard(idx));
    }
    el.myGrid.appendChild(cell);
  });
}

function render(room, playersMap) {
  const order = room.turnOrder || [];
  const activeUid = order[room.activeIndex];
  const isMyTurn = currentUser && activeUid === currentUser.uid && room.status === "playing";

  el.turnCounter.textContent =
    room.status === "finished" ? `Finished (${room.maxTurns}/${room.maxTurns})` : `${room.turn}/${room.maxTurns}`;
  el.activePlayer.textContent = playersMap[activeUid]?.name || activeUid || "-";

  const me = currentUser ? playersMap[currentUser.uid] : null;
  el.myCoins.textContent = me ? me.coins : 0;
  el.myScore.textContent = me ? me.score : 0;

  renderMarket(el.castleMarket, room.castleMarket, "castle", isMyTurn);
  renderMarket(el.villageMarket, room.villageMarket, "village", isMyTurn);
  renderGrid(me?.grid);

  el.playersList.innerHTML = "";
  order.forEach((uid, i) => {
    const p = playersMap[uid] || { name: uid, score: 0, coins: 0 };
    const row = document.createElement("div");
    row.className = "player-row";
    const marker = uid === activeUid && room.status === "playing" ? " ▶" : "";
    row.innerHTML = `
      <span>${i + 1}. <strong>${p.name}</strong>${marker}</span>
      <span>${p.score ?? 0} pts • ${p.coins ?? 0} 🪙</span>
    `;
    el.playersList.appendChild(row);
  });
}
