// Ashen Tide — a roguelike deckbuilder. Climb the flooded reliquary, build a
// deck around Soaked→Lightning and Ember combos, and silence the Drowned Bell.
// Mouse: click a card, then click its target. Keys: 1-9 pick, ←/→ aim, Enter
// play, Space end turn. Enemy intents always tell the truth.
import { CARDS, STARTER_DECK, RELICS, POTIONS, cardById, relicById, upgradeCard, KEYWORDS } from "./cards.js";
import { makeRng, seedFromString } from "./random.js";
import { generateMap, nodeById, NODE_META } from "./map.js";
import { newRun, startCombat, playCard, endTurn, usePotion, canPlay, makeEnemy } from "./combat.js";
import { cardHtml, enemyHtml, playerHtml, mapSvg, esc } from "./render.js";
import { sfx, setMuted, isMuted } from "./audio.js";

const stage = document.getElementById("stage");
const overlay = document.getElementById("overlay");
const params = new URLSearchParams(location.search);
let rng, run, floors, combat = null, screen = "title";
let selectedCard = -1, selectedTarget = 0, seedLabel = "";
let pendingReward = null, shopStock = null, eventState = null;

const $ = (s, el = document) => el.querySelector(s);
const aliveEnemies = () => combat.enemies.filter((e) => e.hp > 0);

function freshDeck() { return STARTER_DECK.map((id) => ({ ...cardById(id) })); }

function startRun(seedText) {
  seedLabel = seedText || String(Math.floor(Math.random() * 89999) + 10000);
  rng = makeRng(seedFromString(seedLabel));
  run = newRun(rng, freshDeck(), []);
  floors = generateMap(rng);
  combat = null; pendingReward = null; shopStock = null; eventState = null; selectedCard = -1;
  showTitle();
}

function reachableNodes() {
  if (!run.nodeId) return new Set(floors[0].map((n) => n.id));
  return new Set(nodeById(floors, run.nodeId).next);
}

function topStats() {
  $("#deckcount").textContent = run.deck.length;
  $("#runstats").innerHTML = `
    <span class="stat">❤ <b>${run.hp}/${run.maxHp}</b></span>
    <span class="hpbar"><i style="width:${Math.max(0, run.hp / run.maxHp * 100)}%"></i></span>
    <span class="stat">🪙 <b>${run.gold}</b></span>
    <span class="stat">🗺️ Floor <b>${run.floor + 1}/9</b></span>
    <span class="stat">🎲 Seed <b>${esc(seedLabel)}</b></span>
    <span class="relicrow">${run.relics.map((id) => { const r = relicById(id); return `<span class="relic" data-tip="${esc(r.name)} — ${esc(r.text)}">${r.icon}</span>`; }).join("")}</span>`;
}

/* ---------------- title ---------------- */
function showTitle() {
  screen = "title"; topStats();
  stage.innerHTML = `<div class="screen">
    <div style="font-size:92px">🛎️</div>
    <h1>ASHEN TIDE</h1>
    <p><b>Reliquary of the Drowned Bell.</b> The tide took the chapel, but the bell
    still tolls under the water — and everything drowned answers it. Climb 9 floors,
    build a deck, and silence it.</p>
    <div class="legend panel">
      <span>💧 <b>Soaked</b> → ⚡ Lightning deals <b>double</b></span>
      <span>🔥 <b>Ember</b> burns every turn</span>
      <span>☠ <b>Brine</b> ticks down</span>
      <span>⚔ Enemy <b>intents</b> never lie</span>
    </div>
    <p class="sub">Click a card, then its target. Keys <span class="kbd">1</span>–<span class="kbd">9</span> pick,
    <span class="kbd">←</span><span class="kbd">→</span> aim, <span class="kbd">Enter</span> play, <span class="kbd">Space</span> end turn.</p>
    <button class="btn primary" id="btn-start">🔔 Begin the Climb</button>
    <p class="sub">Seed ${esc(seedLabel)} · every run is different · elites drop relics · the Bell waits on floor 9</p>
  </div>`;
  $("#btn-start").onclick = () => { sfx.bell(); showMap(); };
}

/* ---------------- map ---------------- */
function showMap() {
  screen = "map"; combat = null; topStats();
  const reach = reachableNodes();
  stage.innerHTML = `<div id="mapwrap">
    <h2>🗺️ THE FLOODED RELIQUARY — choose your next room</h2>
    <div class="hintline">${run.nodeId ? "Gold rooms are reachable. Elites 💀 pay relics; rests 🔥 heal or upgrade." : "Pick a starting room on floor 1. Every road ends at the Drowned Bell 🛎️."}</div>
    ${mapSvg(floors, run.nodeId, reach)}
  </div>`;
  stage.querySelectorAll(".mapnode.reachable").forEach((g) => {
    g.onclick = () => enterNode(g.dataset.node);
  });
}

function enterNode(id) {
  const node = nodeById(floors, id);
  run.nodeId = id; run.floor = node.floor; node.done = true;
  sfx.card();
  if (["battle", "elite", "boss"].includes(node.kind)) {
    combat = startCombat(run, rng, node.kind, node.floor);
    selectedCard = -1; selectedTarget = 0;
    showCombat(node.kind === "boss" ? "🛎️ THE DROWNED BELL TOLLS" : node.kind === "elite" ? "💀 ELITE — win a relic" : "");
  } else if (node.kind === "rest") showRest();
  else if (node.kind === "shop") showShop();
  else if (node.kind === "treasure") showTreasure();
  else showEvent();
}

/* ---------------- combat ---------------- */
function showCombat(banner = "") {
  screen = "combat"; topStats();
  const c = combat;
  const targeting = selectedCard >= 0 && c.hand[selectedCard]?.target === "enemy" && aliveEnemies().length > 1;
  const hint = c.over ? "" : targeting
    ? `🎯 Choose a target for ${c.hand[selectedCard].name} — click an enemy, or ←/→ + Enter. Esc cancels.`
    : `Your turn ${c.turn} · Energy ${c.energy}/${c.maxEnergy} · click a card to play it · Space ends the turn`;
  stage.innerHTML = `<div id="combat">
    ${banner ? `<div class="hintline banner" style="font-size:30px">${banner}</div>` : ""}
    <div id="arena">
      <div id="combatlog">${c.log.slice(-4).map((l) => `<div>${esc(l)}</div>`).join("")}</div>
      ${playerHtml(run, c)}
      <div style="display:flex;gap:26px;align-items:flex-end">
        ${c.enemies.map((e, i) => enemyHtml(e, i, {
          enemyWeak: e.status.weak > 0, playerVuln: c.turn <= (c.vulnUntil ?? 0),
          glassjaw: run.relics.includes("glassjaw"),
          targetable: targeting,
          selected: targeting && aliveEnemies()[selectedTarget] === e,
        })).join("")}
      </div>
    </div>
    <div class="hintline">${hint}</div>
    <div id="handbar">
      <div class="pile"><div class="stack">🂠</div>Draw<br><b>${c.drawPile.length}</b></div>
      <div id="energy"><div class="orb">${c.energy}/${c.maxEnergy}</div><small>ENERGY</small></div>
      <div id="hand">${c.hand.map((card, i) => cardHtml(card, {
        index: i, hotkey: i + 1,
        cls: `${canPlay(c, card) ? "" : "unplayable"} ${i === selectedCard ? "selected" : ""}`,
      })).join("") || `<p class="sub">Hand empty — end the turn.</p>`}</div>
      <div>
        <div class="potions">${run.potions.map((p, i) => {
          const pot = POTIONS.find((x) => x.id === p);
          return `<button class="potion" data-potion="${i}" data-tip="${esc(pot.name)} — ${esc(pot.text)}">${pot.icon}</button>`;
        }).join("")}</div>
        <div id="endturn"><button id="btn-end">END TURN ▶</button><small>Space · enemies act on their intent</small></div>
      </div>
      <div class="pile"><div class="stack">🗑️</div>Discard<br><b>${c.discard.length}</b></div>
    </div>
  </div>`;
  // floaters
  for (const f of c.floaters) {
    const host = stage.querySelector(`[data-uid="${f.target}"]`);
    if (host) {
      const el = document.createElement("div");
      el.className = `floater ${f.kind}`; el.textContent = f.text;
      host.appendChild(el);
    }
  }
  c.floaters = [];
  stage.querySelectorAll("#hand .card").forEach((el) => {
    el.onclick = () => clickCard(Number(el.dataset.card));
  });
  stage.querySelectorAll(".enemy").forEach((el) => {
    el.onclick = () => clickEnemy(Number(el.dataset.enemy));
  });
  stage.querySelectorAll("[data-potion]").forEach((el) => {
    el.onclick = () => {
      if (combat.over) return;
      const [p] = run.potions.splice(Number(el.dataset.potion), 1);
      usePotion(run, combat, rng, p, selectedTarget);
      sfx.lightning(); afterAction();
    };
  });
  $("#btn-end").onclick = doEndTurn;
  if (c.over && !c.finishScheduled) { c.finishScheduled = true; const done = c; setTimeout(() => { if (combat === done) combatFinished(); }, 900); }
}

function clickCard(i) {
  const card = combat.hand[i];
  if (!card || combat.over) return;
  if (!canPlay(combat, card)) { sfx.hurt(); return; }
  if (card.target === "enemy" && aliveEnemies().length > 1 && selectedCard !== i) {
    selectedCard = i; selectedTarget = 0; sfx.card(); showCombat(); return;
  }
  playAt(i, selectedTarget);
}

function clickEnemy(enemyIndex) {
  const e = combat.enemies[enemyIndex];
  if (!e || e.hp <= 0) return;
  const aliveIdx = aliveEnemies().indexOf(e);
  selectedTarget = aliveIdx;
  if (selectedCard >= 0) playAt(selectedCard, aliveIdx);
  else showCombat();
}

function playAt(i, target) {
  const card = combat.hand[i];
  const wasHp = run.hp;
  if (playCard(run, combat, rng, i, target)) {
    if (card.fx.some((f) => f.lightning)) sfx.lightning();
    else if (card.type === "attack") sfx.hit();
    else if (card.fx.some((f) => f.block)) sfx.block();
    else sfx.card();
    if (run.hp < wasHp) sfx.hurt();
    const host = stage.querySelectorAll(".enemy")[target];
    selectedCard = -1;
    afterAction(host);
  }
}

function afterAction() {
  selectedTarget = Math.min(selectedTarget, Math.max(0, aliveEnemies().length - 1));
  showCombat();
}

function doEndTurn() {
  if (!combat || combat.over) return;
  selectedCard = -1;
  const hpBefore = run.hp;
  endTurn(run, combat, rng);
  if (run.hp < hpBefore) sfx.hurt(); else sfx.turn();
  showCombat();
}

function combatFinished() {
  if (!combat || combat.finished) return;
  combat.finished = true;
  if (combat.over === "lose") return showEnd(false);
  if (combat.kind === "boss") return showEnd(true);
  run.hp = Math.min(run.maxHp, run.hp + 3 + (run.relics.includes("ironlung") ? 3 : 0)); // lantern-light mends a little
  const gold = rng.int(14, 26) + combat.floor * 3 + (combat.kind === "elite" ? 30 : 0);
  run.gold += gold;
  const choices = rollCardRewards(run.relics.includes("luckycoin") ? 4 : 3);
  const relic = combat.kind === "elite" ? rollRelic() : null;
  const potion = rng.chance(0.35) && run.potions.length < 3 ? rng.pick(POTIONS).id : null;
  if (potion) run.potions.push(potion);
  pendingReward = { gold, choices, relic, potion };
  showReward();
}

function rollCardRewards(n) {
  const pool = CARDS.filter((c) => c.rarity !== "starter");
  const out = [];
  while (out.length < n) {
    const r = rng.next();
    const rarity = r < 0.55 ? "common" : r < 0.87 ? "uncommon" : "rare";
    const card = rng.pick(pool.filter((c) => c.rarity === rarity));
    if (!out.some((c) => c.id === card.id)) out.push({ ...card });
  }
  return out;
}
function rollRelic() {
  const pool = RELICS.filter((r) => !run.relics.includes(r.id));
  return pool.length ? rng.pick(pool) : null;
}

/* ---------------- reward ---------------- */
function showReward() {
  screen = "reward";
  const r = pendingReward;
  if (r.relic && !run.relics.includes(r.relic.id)) { run.relics.push(r.relic.id); if (r.relic.id === "deeppocket") run.gold += 40; }
  topStats();
  stage.innerHTML = `<div class="screen">
    <div class="banner">⚔️ VICTORY</div>
    <p>+🪙 <b>${r.gold}</b> gold${r.potion ? ` · +🧪 ${POTIONS.find((p) => p.id === r.potion).name}` : ""}
    ${r.relic ? `<br>💀 Elite slain — relic: <b>${r.relic.icon} ${r.relic.name}</b> (${esc(r.relic.text)})` : ""}</p>
    <h2>Add a card to your deck</h2>
    <div class="choices">${r.choices.map((c, i) => cardHtml(c, { index: i })).join("")}</div>
    <button class="btn" id="btn-skip">Skip — keep the deck lean</button>
  </div>`;
  sfx.coin();
  stage.querySelectorAll(".choices .card").forEach((el) => {
    el.onclick = () => { run.deck.push(r.choices[Number(el.dataset.card)]); sfx.bell(); showMap(); };
  });
  $("#btn-skip").onclick = () => showMap();
}

/* ---------------- rest / shop / treasure / event ---------------- */
function showRest() {
  screen = "rest"; topStats();
  const heal = Math.round(run.maxHp * 0.3);
  stage.innerHTML = `<div class="screen">
    <div style="font-size:80px">🔥</div><h2>Rest by the brazier</h2>
    <p>The water is quiet here. Choose one:</p>
    <button class="btn bigchoice" id="rest-heal">❤ Rest — heal ${heal} HP<small>${run.hp}/${run.maxHp} → ${Math.min(run.maxHp, run.hp + heal)}/${run.maxHp}</small></button>
    <button class="btn bigchoice" id="rest-up">🔨 Forge — upgrade a card<small>Upgraded cards hit harder, block more, burn hotter (✦)</small></button>
  </div>`;
  $("#rest-heal").onclick = () => { run.hp = Math.min(run.maxHp, run.hp + heal); sfx.heal(); showMap(); };
  $("#rest-up").onclick = () => pickFromDeck("Choose a card to upgrade ✦", (i) => {
    run.deck[i] = upgradeCard(run.deck[i]); sfx.bell(); showMap();
  }, (c) => !c.upgraded);
}

function showShop() {
  screen = "shop";
  if (!shopStock) {
    const discount = run.relics.includes("deeppocket") ? 0.8 : 1;
    shopStock = {
      cards: rollCardRewards(3).map((c) => ({ card: c, price: Math.round((c.rarity === "rare" ? 150 : c.rarity === "uncommon" ? 95 : 55) * discount), sold: false })),
      potion: { id: rng.pick(POTIONS).id, price: Math.round(45 * discount), sold: false },
      removePrice: Math.round(75 * discount), removed: false,
    };
  }
  topStats();
  const s = shopStock;
  const pot = POTIONS.find((p) => p.id === s.potion.id);
  stage.innerHTML = `<div class="screen">
    <h2>🛒 The Drowned Merchant</h2>
    <p>🪙 <b>${run.gold}</b> gold · a lean deck draws its combos more often</p>
    <div class="shoprow">${s.cards.map((item, i) => `<div class="${item.sold ? "soldout" : ""}">
      ${cardHtml(item.card, { index: i })}<div class="price">🪙 ${item.price}</div></div>`).join("")}
    </div>
    <div class="choices">
      <button class="btn bigchoice ${s.potion.sold ? "soldout" : ""}" id="shop-potion">${pot.icon} ${pot.name} — 🪙 ${s.potion.price}<small>${esc(pot.text)}</small></button>
      <button class="btn bigchoice ${s.removed ? "soldout" : ""}" id="shop-remove">✂️ Remove a card — 🪙 ${s.removePrice}<small>Thinning the deck is the oldest combo of all</small></button>
    </div>
    <button class="btn primary" id="shop-leave">Leave ▶</button>
  </div>`;
  stage.querySelectorAll(".shoprow .card").forEach((el) => {
    el.onclick = () => {
      const item = s.cards[Number(el.dataset.card)];
      if (item.sold || run.gold < item.price) { sfx.hurt(); return; }
      run.gold -= item.price; item.sold = true; run.deck.push(item.card); sfx.coin(); showShop();
    };
  });
  $("#shop-potion").onclick = () => {
    if (s.potion.sold || run.gold < s.potion.price || run.potions.length >= 3) { sfx.hurt(); return; }
    run.gold -= s.potion.price; s.potion.sold = true; run.potions.push(s.potion.id); sfx.coin(); showShop();
  };
  $("#shop-remove").onclick = () => {
    if (s.removed || run.gold < s.removePrice) { sfx.hurt(); return; }
    pickFromDeck("Choose a card to remove ✂️", (i) => {
      run.deck.splice(i, 1); run.gold -= s.removePrice; s.removed = true; sfx.coin(); showShop();
    });
  };
  $("#shop-leave").onclick = () => { shopStock = null; showMap(); };
}

function showTreasure() {
  screen = "treasure"; topStats();
  const relic = rollRelic();
  const gold = rng.int(25, 45);
  stage.innerHTML = `<div class="screen">
    <div style="font-size:88px">🧰</div><h2>Sunken strongbox</h2>
    <p>+🪙 <b>${gold}</b> gold${relic ? `<br>Relic: <b>${relic.icon} ${relic.name}</b> — ${esc(relic.text)}` : ""}</p>
    <button class="btn primary" id="btn-take">Take it ▶</button>
  </div>`;
  $("#btn-take").onclick = () => {
    run.gold += gold;
    if (relic) { run.relics.push(relic.id); if (relic.id === "deeppocket") run.gold += 40; }
    sfx.coin(); showMap();
  };
}

const EVENTS = [
  { icon: "🪞", title: "The Mirror Pool", text: "Your reflection is holding a card you don't own.",
    choices: [
      { label: "Reach in — gain a random rare card, lose 6 HP", go: () => { run.hp -= 6; run.deck.push({ ...rng.pick(CARDS.filter((c) => c.rarity === "rare")) }); } },
      { label: "Walk away", go: () => {} },
    ] },
  { icon: "⚓", title: "The Sunken Anchor", text: "Something glitters under the anchor chain.",
    choices: [
      { label: "Haul it up — gain 60 gold, take 8 damage", go: () => { run.gold += 60; run.hp -= 8; } },
      { label: "Leave it to the tide", go: () => {} },
    ] },
  { icon: "🕯️", title: "A Hundred Candles", text: "Each candle is a name. One is yours, unlit.",
    choices: [
      { label: "Light it — heal 14 HP", go: () => { run.hp = Math.min(run.maxHp, run.hp + 14); } },
      { label: "Snuff a stranger's — gain a relic, lose 5 max HP", go: () => { const r = rollRelic(); if (r) { run.relics.push(r.id); if (r.id === "deeppocket") run.gold += 40; } run.maxHp -= 5; run.hp = Math.min(run.hp, run.maxHp); } },
    ] },
  { icon: "🐙", title: "The Polite Octopus", text: "It offers a trade, eight arms waving at your deck.",
    choices: [
      { label: "Trade — remove a random card, gain 40 gold", go: () => { run.deck.splice(rng.int(0, run.deck.length - 1), 1); run.gold += 40; } },
      { label: "Decline politely — heal 6", go: () => { run.hp = Math.min(run.maxHp, run.hp + 6); } },
    ] },
];

function showEvent() {
  screen = "event"; topStats();
  if (!eventState) eventState = rng.pick(EVENTS);
  const ev = eventState;
  stage.innerHTML = `<div class="screen">
    <div style="font-size:84px">${ev.icon}</div><h2>${ev.title}</h2><p>${ev.text}</p>
    ${ev.choices.map((c, i) => `<button class="btn bigchoice" data-choice="${i}">${esc(c.label)}</button>`).join("")}
  </div>`;
  stage.querySelectorAll("[data-choice]").forEach((el) => {
    el.onclick = () => {
      ev.choices[Number(el.dataset.choice)].go();
      eventState = null; sfx.bell();
      if (run.hp <= 0) { run.hp = 0; showEnd(false); } else showMap();
    };
  });
}

/* ---------------- end ---------------- */
function showEnd(won) {
  screen = "end"; topStats();
  if (won) sfx.win(); else sfx.lose();
  stage.innerHTML = `<div class="screen">
    <div style="font-size:96px">${won ? "🌅" : "🌊"}</div>
    <h1>${won ? "THE BELL IS SILENT" : "THE TIDE TAKES YOU"}</h1>
    <p>${won ? "Dawn breaks over a quiet chapel. The drowned rest, and so — at last — do you."
             : "Another candle for the reliquary. The bell tolls on without you."}</p>
    <div class="panel legend">
      <span>🗺️ Floor reached <b>${run.floor + 1}/9</b></span>
      <span>☠ Enemies silenced <b>${run.kills}</b></span>
      <span>🂠 Cards played <b>${run.cardsPlayed}</b></span>
      <span>🃏 Final deck <b>${run.deck.length}</b></span>
      <span>✦ Relics <b>${run.relics.length}</b></span>
      <span>🎲 Seed <b>${esc(seedLabel)}</b></span>
    </div>
    <button class="btn primary" id="btn-again">↻ New Run</button>
  </div>`;
  $("#btn-again").onclick = () => startRun();
}

/* ---------------- overlays ---------------- */
function closeOverlay() { overlay.hidden = true; overlay.innerHTML = ""; }
function pickFromDeck(title, onPick, filter = () => true) {
  overlay.hidden = false;
  overlay.innerHTML = `<div class="panel"><h2>${esc(title)}</h2>
    <div class="deckgrid">${run.deck.map((c, i) => filter(c)
      ? cardHtml(c, { index: i, cls: "pickable" }) : "").join("")}</div>
    <button class="btn" id="ov-cancel">Cancel</button></div>`;
  overlay.querySelectorAll(".card.pickable").forEach((el) => {
    el.onclick = () => { closeOverlay(); onPick(Number(el.dataset.card)); };
  });
  $("#ov-cancel").onclick = closeOverlay;
}
function showDeck() {
  overlay.hidden = false;
  const counts = {};
  for (const c of run.deck) counts[c.name] = (counts[c.name] ?? 0) + 1;
  overlay.innerHTML = `<div class="panel"><h2>🂠 Your deck (${run.deck.length})</h2>
    <div class="deckgrid">${run.deck.map((c) => cardHtml(c)).join("")}</div>
    <button class="btn primary" id="ov-close">Close</button></div>`;
  $("#ov-close").onclick = closeOverlay;
}
function showHelp() {
  overlay.hidden = false;
  overlay.innerHTML = `<div class="panel" style="text-align:left"><h2 style="text-align:center">How to play</h2>
    <p style="margin:12px 0;line-height:1.55">Each turn: <b>3 Energy</b>, draw <b>5</b>. Click a card, then its target.
    Enemies show their <b>intent</b> — plan around the big hits. Block absorbs damage, then fades.</p>
    <p style="line-height:1.7">${Object.values(KEYWORDS).map((k) => `• ${esc(k)}`).join("<br>")}</p>
    <p style="margin:12px 0;line-height:1.55">Win rooms to draft cards, take elites 💀 for relics, rest 🔥 to heal or
    upgrade, shop 🛒 to thin the deck. Floor 9: <b>THE DROWNED BELL</b> 🛎️.</p>
    <div style="text-align:center"><button class="btn primary" id="ov-close">Close</button></div></div>`;
  $("#ov-close").onclick = closeOverlay;
}

/* ---------------- input ---------------- */
document.addEventListener("keydown", (ev) => {
  if (!overlay.hidden) { if (ev.key === "Escape") closeOverlay(); return; }
  if (screen !== "combat" || !combat || combat.over) return;
  if (ev.key >= "1" && ev.key <= "9") clickCard(Number(ev.key) - 1);
  else if (ev.key === "ArrowLeft") { // aim at the enemy visually to the LEFT
    selectedTarget = Math.max(0, selectedTarget - 1); showCombat(); ev.preventDefault();
  } else if (ev.key === "ArrowRight") { // aim RIGHT
    selectedTarget = Math.min(aliveEnemies().length - 1, selectedTarget + 1); showCombat(); ev.preventDefault();
  } else if (ev.key === "Enter" && selectedCard >= 0) playAt(selectedCard, selectedTarget);
  else if (ev.key === " " || ev.key.toLowerCase() === "e") { doEndTurn(); ev.preventDefault(); }
  else if (ev.key === "Escape") { selectedCard = -1; showCombat(); }
});

const tooltip = document.getElementById("tooltip");
document.addEventListener("mousemove", (ev) => {
  const host = ev.target.closest?.("[data-tip]");
  if (host) {
    tooltip.textContent = host.dataset.tip;
    tooltip.hidden = false;
    tooltip.style.left = `${Math.min(innerWidth - 310, ev.clientX + 14)}px`;
    tooltip.style.top = `${ev.clientY + 16}px`;
  } else tooltip.hidden = true;
});

$("#btn-deck").onclick = showDeck;
$("#btn-help").onclick = showHelp;
$("#btn-map").onclick = () => {
  if (screen === "map") return;
  overlay.hidden = false;
  overlay.innerHTML = `<div class="panel"><h2>🗺️ Run map</h2>${mapSvg(floors, run.nodeId, reachableNodes())}
    <button class="btn primary" id="ov-close">Close</button></div>`;
  $("#ov-close").onclick = closeOverlay;
};
$("#btn-mute").onclick = (e) => { setMuted(!isMuted()); e.target.textContent = isMuted() ? "🔇" : "🔊"; };
$("#btn-new").onclick = () => startRun();
overlay.addEventListener("click", (ev) => { if (ev.target === overlay) closeOverlay(); });

/* ---------------- deterministic screenshot states ---------------- */
function shotState(name) {
  startRun("ASHEN-7");
  run.relics = ["stormglass", "bellrope", "emberjar"];
  run.gold = 164; run.hp = 54; run.floor = 4;
  run.deck = [...freshDeck(),
    { ...cardById("stormcall") }, { ...cardById("pyre") }, { ...cardById("shell") },
    upgradeCard({ ...cardById("arc") }), { ...cardById("furnace") }, { ...cardById("drench") }];
  if (name === "map") {
    run.nodeId = floors[3][1].id; run.floor = 3; floors.flat().forEach((n) => { n.done = n.floor <= 3; });
    showMap(); return;
  }
  if (name === "reward") {
    pendingReward = { gold: 38, potion: "surge", relic: RELICS[4],
      choices: [{ ...cardById("deluge") }, { ...cardById("conduct") }, { ...cardById("backdraft") }] };
    showReward(); return;
  }
  // combat shots: cover = mid-fight combo, boss = final toll
  const boss = name === "boss";
  combat = startCombat(run, rng, boss ? "boss" : "battle", boss ? 8 : 4);
  if (!boss) {
    combat.enemies = [makeEnemy("bellWraith", rng, 1, 0), makeEnemy("lanternEel", rng, 1, 1)];
    combat.enemies[0].hp = 21; combat.enemies[0].status.soaked = 1; combat.enemies[0].status.ember = 3;
    combat.enemies[0].move = { kind: "attack", dmg: 13, label: "Spectral Slam" };
    combat.enemies[1].hp = 17; combat.enemies[1].status.brine = 4; combat.enemies[1].status.vuln = 1;
    combat.enemies[1].move = { kind: "attack", dmg: 4, hits: 3, label: "Coil Bites" };
  } else {
    combat.enemies[0].hp = 96; run.floor = 8;
    combat.enemies[0].status.ember = 5; combat.enemies[0].status.soaked = 1;
    combat.enemies[0].move = { kind: "attack", dmg: 22, label: "FINAL TOLL" };
    run.hp = 38;
  }
  combat.turn = boss ? 6 : 3;
  combat.energy = 2; combat.block = 9; combat.powers = ["furnace"];
  combat.hand = ["arc", "drench", "pyre", "shell", "twin"].map((id) => ({ ...cardById(id) }));
  combat.drawPile = run.deck.slice(0, 7); combat.discard = run.deck.slice(0, 4);
  combat.log = boss
    ? ["— Turn 6 —", "🔥 Ember burns the Bell for 5.", "💧 Soaked: your next ⚡ deals DOUBLE."]
    : ["— Turn 3 —", "💧 Drench soaked the Bell Wraith.", "⚡ Arc Lance will deal DOUBLE — 14!"];
  selectedCard = 0; selectedTarget = 0;
  showCombat(boss ? "🛎️ FLOOR 9 — THE DROWNED BELL" : "");
}

window.__ashentide = { get run() { return run; }, get combat() { return combat; },
  get screen() { return screen; }, get selectedTarget() { return selectedTarget; },
  startRun, enterNode, clickCard, doEndTurn };

const shot = params.get("shot");
if (shot) shotState(shot);
else startRun(params.get("seed") || undefined);
