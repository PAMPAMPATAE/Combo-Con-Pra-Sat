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

// 16 Original Illustrated Characters (8 Castle + 8 Village)
const CARD_POOL = [
  // CASTLE CHARACTERS
  {
    id: "c1",
    name: "ราชาผู้ทรงธรรม",
    enName: "High King Arthuron",
    zone: "castle",
    cost: 4,
    tag: "crown",
    coinGain: 1,
    basePts: 3,
    perTag: { tag: "crown", pts: 3 },
    desc: "+1 🪙 on place. +3 ⭐ per Crown card in your grid.",
    art: { bg1: "#1d3557", bg2: "#457b9d", skin: "#f4c29f", hair: "#e9ecef", outfit: "#c1121f", hat: "crown", prop: "scepter" }
  },
  {
    id: "c2",
    name: "อัศวินหน้าประตู",
    enName: "Gate Sentinel",
    zone: "castle",
    cost: 2,
    tag: "shield",
    coinGain: 0,
    basePts: 3,
    perZone: { zone: "castle", pts: 1 },
    desc: "+1 ⭐ per Castle card in your 3×3 grid.",
    art: { bg1: "#2b2d42", bg2: "#4a5568", skin: "#e0ac69", hair: "#3d2c2e", outfit: "#718096", hat: "helm", prop: "shield" }
  },
  {
    id: "c3",
    name: "มหาปราชญ์หอคอย",
    enName: "Grand Archmage",
    zone: "castle",
    cost: 4,
    tag: "scroll",
    coinGain: 2,
    basePts: 3,
    perTag: { tag: "scroll", pts: 3 },
    desc: "+2 🪙 on place. +3 ⭐ per Scroll card in your grid.",
    art: { bg1: "#240046", bg2: "#5a189a", skin: "#f1c27d", hair: "#ffffff", outfit: "#3c096c", hat: "wizard", prop: "orb" }
  },
  {
    id: "c4",
    name: "ขุนคลังหลวง",
    enName: "Royal Treasurer",
    zone: "castle",
    cost: 3,
    tag: "coin",
    coinGain: 3,
    basePts: 1,
    perTag: { tag: "coin", pts: 2 },
    desc: "+3 🪙 on place. +2 ⭐ per Coin card in your grid.",
    art: { bg1: "#3d2c00", bg2: "#9c6615", skin: "#f4c29f", hair: "#6c757d", outfit: "#b5838d", hat: "cap", prop: "coin" }
  },
  {
    id: "c5",
    name: "เจ้าหญิงแห่งแสงดาว",
    enName: "Starlight Princess",
    zone: "castle",
    cost: 3,
    tag: "crown",
    coinGain: 1,
    basePts: 2,
    adjacentDifferentZone: 2,
    desc: "+1 🪙 on place. +2 ⭐ per adjacent Village card.",
    art: { bg1: "#3a0ca3", bg2: "#7209b7", skin: "#ffdbac", hair: "#ffd166", outfit: "#f72585", hat: "tiara", prop: "star" }
  },
  {
    id: "c6",
    name: "แม่ทัพพิทักษ์วัง",
    enName: "Vanguard Commander",
    zone: "castle",
    cost: 3,
    tag: "shield",
    coinGain: 0,
    basePts: 2,
    sameRowBonus: 2,
    desc: "+2 ⭐ for each card in the same horizontal row.",
    art: { bg1: "#1b263b", bg2: "#415a77", skin: "#d2996c", hair: "#1f1f1f", outfit: "#e63946", hat: "helm", prop: "sword" }
  },
  {
    id: "c7",
    name: "นักดาราศาสตร์หลวง",
    enName: "Court Astronomer",
    zone: "castle",
    cost: 2,
    tag: "scroll",
    coinGain: 1,
    basePts: 2,
    cornerBonus: 4,
    desc: "+1 🪙 on place. +4 ⭐ if placed in a corner slot.",
    art: { bg1: "#0b132b", bg2: "#1c2541", skin: "#f4c29f", hair: "#adb5bd", outfit: "#3a506b", hat: "wizard", prop: "star" }
  },
  {
    id: "c8",
    name: "ราชองครักษ์เงา",
    enName: "Shadow Bodyguard",
    zone: "castle",
    cost: 1,
    tag: "key",
    coinGain: 2,
    basePts: 2,
    perTag: { tag: "key", pts: 2 },
    desc: "+2 🪙 on place. +2 ⭐ per Key card in your grid.",
    art: { bg1: "#111827", bg2: "#374151", skin: "#e0ac69", hair: "#111111", outfit: "#1f2937", hat: "hood", prop: "key" }
  },

  // VILLAGE CHARACTERS
  {
    id: "v1",
    name: "ช่างตีเหล็กแห่งหมู่บ้าน",
    enName: "Master Blacksmith",
    zone: "village",
    cost: 2,
    tag: "key",
    coinGain: 1,
    basePts: 2,
    perTag: { tag: "shield", pts: 2 },
    desc: "+1 🪙 on place. +2 ⭐ per Shield card in your grid.",
    art: { bg1: "#3d1e00", bg2: "#7f4f24", skin: "#c68642", hair: "#2b2d42", outfit: "#582f0e", hat: "bandana", prop: "hammer" }
  },
  {
    id: "v2",
    name: "พ่อค้าธัญพืช",
    enName: "Grain Merchant",
    zone: "village",
    cost: 2,
    tag: "coin",
    coinGain: 3,
    basePts: 2,
    perZone: { zone: "village", pts: 1 },
    desc: "+3 🪙 on place. +1 ⭐ per Village card in your grid.",
    art: { bg1: "#283618", bg2: "#606c38", skin: "#f1c27d", hair: "#6f4e37", outfit: "#bc6c25", hat: "straw", prop: "coin" }
  },
  {
    id: "v3",
    name: "อาลักษณ์ประจำเมือง",
    enName: "Town Chronicler",
    zone: "village",
    cost: 3,
    tag: "scroll",
    coinGain: 1,
    basePts: 3,
    perTag: { tag: "scroll", pts: 2 },
    desc: "+1 🪙 on place. +2 ⭐ per Scroll card in your grid.",
    art: { bg1: "#1b4332", bg2: "#2d6a4f", skin: "#ffdbac", hair: "#8d99ae", outfit: "#40916c", hat: "cap", prop: "scroll" }
  },
  {
    id: "v4",
    name: "ยามเฝ้าหอระฆัง",
    enName: "Belfry Watchman",
    zone: "village",
    cost: 1,
    tag: "shield",
    coinGain: 1,
    basePts: 2,
    perTag: { tag: "shield", pts: 2 },
    desc: "+1 🪙 on place. +2 ⭐ per Shield card in your grid.",
    art: { bg1: "#1d3557", bg2: "#2a9d8f", skin: "#e0ac69", hair: "#4a3525", outfit: "#264653", hat: "cap", prop: "lantern" }
  },
  {
    id: "v5",
    name: "แม่มดสมุนไพร",
    enName: "Forest Herbalist",
    zone: "village",
    cost: 3,
    tag: "scroll",
    coinGain: 2,
    basePts: 2,
    centerBonus: 5,
    desc: "+2 🪙 on place. +5 ⭐ if placed in the center slot (Slot 5).",
    art: { bg1: "#132a13", bg2: "#31572c", skin: "#f4c29f", hair: "#d4a373", outfit: "#4f772d", hat: "wizard", prop: "potion" }
  },
  {
    id: "v6",
    name: "โจรสลัดแม่น้ำ",
    enName: "River Smuggler",
    zone: "village",
    cost: 1,
    tag: "key",
    coinGain: 3,
    basePts: 1,
    perTag: { tag: "coin", pts: 2 },
    desc: "+3 🪙 on place. +2 ⭐ per Coin card in your grid.",
    art: { bg1: "#14213d", bg2: "#005f73", skin: "#d2996c", hair: "#1f1f1f", outfit: "#9b2226", hat: "bandana", prop: "key" }
  },
  {
    id: "v7",
    name: "นักดนตรีพเนจร",
    enName: "Wandering Bard",
    zone: "village",
    cost: 2,
    tag: "crown",
    coinGain: 1,
    basePts: 2,
    adjacentDifferentZone: 2,
    desc: "+1 🪙 on place. +2 ⭐ per adjacent Castle card.",
    art: { bg1: "#3c1642", bg2: "#086375", skin: "#ffdbac", hair: "#e07a5f", outfit: "#f4a261", hat: "feather", prop: "lute" }
  },
  {
    id: "v8",
    name: "นายกเทศมนตรี",
    enName: "Village Mayor",
    zone: "village",
    cost: 4,
    tag: "crown",
    coinGain: 2,
    basePts: 3,
    sameColBonus: 2,
    desc: "+2 🪙 on place. +2 ⭐ for each card in the same vertical column.",
    art: { bg1: "#2f3e46", bg2: "#52796f", skin: "#f4c29f", hair: "#ced4da", outfit: "#354f52", hat: "tophat", prop: "coin" }
  }
];

function renderCharacterSVG(card) {
  const a = card.art || { bg1: "#243b55", bg2: "#141e30", skin: "#f4c29f", hair: "#333", outfit: "#4ea8de", hat: "cap", prop: "star" };
  const uid = `g_${card.id}_${Math.random().toString(36).slice(2, 6)}`;

  let hatSvg = "";
  if (a.hat === "crown") {
    hatSvg = `<polygon points="58,24 64,12 72,21 80,10 88,21 96,12 102,24" fill="#ffd166" stroke="#b58300" stroke-width="1.5"/>`;
  } else if (a.hat === "tiara") {
    hatSvg = `<path d="M62,25 Q80,11 98,25 Z" fill="#ffd166"/><circle cx="80" cy="18" r="2.5" fill="#ff4d6d"/>`;
  } else if (a.hat === "wizard") {
    hatSvg = `<polygon points="54,27 80,4 106,27" fill="#5a189a"/><ellipse cx="80" cy="27" rx="30" ry="4" fill="#3c096c"/><circle cx="80" cy="16" r="2" fill="#ffd166"/>`;
  } else if (a.hat === "helm") {
    hatSvg = `<path d="M58,34 C58,15 102,15 102,34 Z" fill="#adb5bd"/><rect x="77" y="22" width="6" height="14" fill="#495057"/>`;
  } else if (a.hat === "hood") {
    hatSvg = `<path d="M54,48 C54,14 106,14 106,48 Z" fill="#1f2937"/>`;
  } else if (a.hat === "straw") {
    hatSvg = `<ellipse cx="80" cy="25" rx="34" ry="5" fill="#e9c46a"/><path d="M62,25 C64,13 96,13 98,25 Z" fill="#f4a261"/>`;
  } else if (a.hat === "tophat") {
    hatSvg = `<rect x="64" y="8" width="32" height="16" rx="2" fill="#1b263b"/><ellipse cx="80" cy="24" rx="26" ry="4" fill="#0d1b2a"/>`;
  } else if (a.hat === "bandana") {
    hatSvg = `<path d="M59,28 C61,16 99,16 101,28 Z" fill="#d62828"/>`;
  } else if (a.hat === "feather") {
    hatSvg = `<path d="M60,26 C65,16 95,16 100,26 Z" fill="#2a9d8f"/><path d="M95,22 Q112,8 106,24" stroke="#ffd166" stroke-width="3" fill="none"/>`;
  } else {
    hatSvg = `<path d="M60,26 C62,15 98,15 100,26 Z" fill="#495057"/>`;
  }

  let propSvg = "";
  if (a.prop === "scepter" || a.prop === "sword") {
    propSvg = `<line x1="122" y1="20" x2="122" y2="74" stroke="#e9ecef" stroke-width="3"/><circle cx="122" cy="18" r="5" fill="#ffd166"/>`;
  } else if (a.prop === "shield") {
    propSvg = `<path d="M114,42 L132,42 L132,58 Q123,70 114,58 Z" fill="#90e0ef" stroke="#1d3557" stroke-width="2"/>`;
  } else if (a.prop === "orb" || a.prop === "potion") {
    propSvg = `<circle cx="122" cy="54" r="10" fill="#c77dff"/><circle cx="119" cy="51" r="3" fill="#ffffff" opacity="0.7"/>`;
  } else if (a.prop === "coin") {
    propSvg = `<circle cx="122" cy="54" r="10" fill="#ffd166" stroke="#b58300" stroke-width="2"/><text x="122" y="58" text-anchor="middle" font-size="11" font-weight="bold" fill="#7f4f24">$</text>`;
  } else if (a.prop === "scroll") {
    propSvg = `<rect x="113" y="42" width="18" height="24" rx="3" fill="#faedcd" stroke="#d4a373" stroke-width="2"/>`;
  } else if (a.prop === "key") {
    propSvg = `<circle cx="122" cy="44" r="6" fill="none" stroke="#ffd166" stroke-width="3"/><line x1="122" y1="50" x2="122" y2="68" stroke="#ffd166" stroke-width="3"/>`;
  } else if (a.prop === "hammer") {
    propSvg = `<line x1="122" y1="42" x2="122" y2="72" stroke="#bc6c25" stroke-width="3"/><rect x="112" y="36" width="20" height="10" rx="2" fill="#adb5bd"/>`;
  } else {
    propSvg = `<polygon points="122,40 125,48 134,48 127,53 129,62 122,57 115,62 117,53 110,48 119,48" fill="#ffd166"/>`;
  }

  return `
    <svg viewBox="0 0 160 76" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="${uid}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${a.bg1}" />
          <stop offset="100%" stop-color="${a.bg2}" />
        </linearGradient>
      </defs>
      <rect width="160" height="76" fill="url(#${uid})" />
      <circle cx="28" cy="20" r="16" fill="#ffffff" opacity="0.06" />
      <circle cx="140" cy="64" r="22" fill="#ffffff" opacity="0.06" />
      <!-- Shoulders / Outfit -->
      <path d="M46,76 C48,54 112,54 114,76 Z" fill="${a.outfit}" />
      <!-- Neck & Head -->
      <rect x="74" y="46" width="12" height="10" rx="4" fill="${a.skin}" />
      <circle cx="80" cy="36" r="16" fill="${a.skin}" />
      <!-- Eyes & Smile -->
      <circle cx="74" cy="35" r="2" fill="#1f2421" />
      <circle cx="86" cy="35" r="2" fill="#1f2421" />
      <path d="M75,42 Q80,46 85,42" stroke="#7f4f24" stroke-width="1.8" fill="none" stroke-linecap="round" />
      ${hatSvg}
      ${propSvg}
    </svg>
  `;
}

let currentUser = null;
let currentRoomId = null;
let latestRoom = null;
let latestPlayersMap = {};
let selectedDraft = null;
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

function buildDeck(zone, repeats = 2) {
  const base = CARD_POOL.filter((c) => c.zone === zone);
  const deck = [];
  for (let r = 0; r < repeats; r++) {
    base.forEach((card, idx) => {
      deck.push({ ...card, uid: `${zone}_${r}_${idx}_${Math.random().toString(36).slice(2, 6)}` });
    });
  }
  return shuffle(deck);
}

function getAdjacentIndices(idx) {
  const row = Math.floor(idx / 3);
  const col = idx % 3;
  const adj = [];
  if (row > 0) adj.push(idx - 3);
  if (row < 2) adj.push(idx + 3);
  if (col > 0) adj.push(idx - 1);
  if (col < 2) adj.push(idx + 1);
  return adj;
}

function calculateScore(grid) {
  const placed = grid.filter(Boolean);
  let score = 0;

  grid.forEach((card, idx) => {
    if (!card) return;
    score += card.basePts || 0;

    if (card.perTag) {
      const count = placed.filter((c) => c.tag === card.perTag.tag).length;
      score += count * card.perTag.pts;
    }
    if (card.perZone) {
      const count = placed.filter((c) => c.zone === card.perZone.zone).length;
      score += count * card.perZone.pts;
    }
    if (card.adjacentDifferentZone) {
      const neighbors = getAdjacentIndices(idx).map((n) => grid[n]).filter(Boolean);
      const diffCount = neighbors.filter((n) => n.zone !== card.zone).length;
      score += diffCount * card.adjacentDifferentZone;
    }
    if (card.sameRowBonus) {
      const row = Math.floor(idx / 3);
      const rowCards = [0, 1, 2].map((c) => grid[row * 3 + c]).filter(Boolean);
      score += rowCards.length * card.sameRowBonus;
    }
    if (card.sameColBonus) {
      const col = idx % 3;
      const colCards = [0, 1, 2].map((r) => grid[r * 3 + col]).filter(Boolean);
      score += colCards.length * card.sameColBonus;
    }
    if (card.cornerBonus && [0, 2, 6, 8].includes(idx)) {
      score += card.cornerBonus;
    }
    if (card.centerBonus && idx === 4) {
      score += card.centerBonus;
    }
  });

  return score;
}

function createInitialGameState(playerOrder) {
  const castleDeck = buildDeck("castle", 2);
  const villageDeck = buildDeck("village", 2);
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

  const roomUnsub = onSnapshot(
    getRoomRef(roomId),
    (snap) => {
      if (!snap.exists()) return;
      latestRoom = { id: snap.id, ...snap.data() };
      render(latestRoom, latestPlayersMap);
    },
    (err) => {
      console.error("Room listener error:", err);
      el.roomInfo.textContent = `Room sync error: ${err.code || err.message}`;
    }
  );

  const playersUnsub = onSnapshot(
    collection(db, "rooms", roomId, "players"),
    (qs) => {
      latestPlayersMap = {};
      qs.forEach((d) => {
        latestPlayersMap[d.id] = d.data();
      });
      if (latestRoom) render(latestRoom, latestPlayersMap);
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

function buildCardHTML(card, showCost = true) {
  return `
    <div class="card-header">
      ${showCost ? `<span class="badge-cost">Cost ${card.cost}🪙</span>` : `<span class="tag-pill">${card.zone}</span>`}
      <span class="tag-pill">${card.tag}</span>
      <span class="badge-pts">+${card.basePts}⭐</span>
    </div>
    <div class="portrait-box">${renderCharacterSVG(card)}</div>
    <div class="card-title">${card.name}</div>
    <div class="card-sub">${card.enName || ""}</div>
    <div class="card-desc">${card.desc}</div>
  `;
}

function renderMarket(container, cards, marketName, isMyTurn) {
  container.innerHTML = "";
  (cards || []).forEach((card, idx) => {
    const div = document.createElement("div");
    const isSelected = selectedDraft && selectedDraft.market === marketName && selectedDraft.index === idx;
    div.className = `card ${card.zone} ${isSelected ? "selected" : ""}`;
    div.innerHTML = buildCardHTML(card, true);
    div.addEventListener("click", () => {
      if (!isMyTurn) return;
      selectedDraft = isSelected ? null : { market: marketName, index: idx };
      if (latestRoom) render(latestRoom, latestPlayersMap);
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
      cell.innerHTML = buildCardHTML(card, false);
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
