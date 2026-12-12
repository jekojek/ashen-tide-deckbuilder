// Combat engine: pure state transitions (no DOM), so node tests can play
// whole runs headlessly. The renderer only reads this state.
import { ENEMIES, ENCOUNTERS } from "./enemies.js";

export function newRun(rng, deck, relics = []) {
  return {
    hp: 84, maxHp: 84, gold: 99, deck: [...deck], relics: [...relics],
    potions: ["storm"], floor: -1, nodeId: null, kills: 0, cardsPlayed: 0,
  };
}

export function startCombat(run, rng, kind, floor) {
  const tier = kind === "boss" ? "boss" : kind === "elite" ? "elite"
    : floor <= 1 ? "early" : floor <= 5 ? "mid" : "late";
  const ids = rng.pick(ENCOUNTERS[tier]);
  const scale = 1 + floor * 0.025;
  const enemies = ids.map((id, i) => makeEnemy(id, rng, scale, i));
  const c = {
    kind, floor, turn: 0, energy: 0, maxEnergy: 3, block: 0, strength: 0,
    strengthNext: 0, drawPile: rng.shuffle(run.deck), hand: [], discard: [],
    exhaustPile: [], enemies, powers: [], lastPlayed: null, over: false,
    veilUsed: false, log: [], floaters: [],
  };
  if (run.relics.includes("bellrope")) c.block += 6;
  for (const e of enemies) {
    if (run.relics.includes("stormglass")) e.status.soaked = 1;
    if (run.relics.includes("coalheart")) e.status.ember = 2;
  }
  beginPlayerTurn(run, c, rng, true);
  return c;
}

export function makeEnemy(id, rng, scale = 1, slot = 0) {
  const def = ENEMIES[id];
  const hp = Math.round(rng.int(def.hp[0], def.hp[1]) * scale);
  const e = {
    uid: `${id}-${slot}-${rng.int(0, 1e9)}`, id, name: def.name, icon: def.icon,
    hp, maxHp: hp, block: 0, strength: 0, elite: !!def.elite, boss: !!def.boss,
    status: { soaked: 0, ember: 0, brine: 0, vuln: 0, weak: 0 },
    moveIndex: rng.int(0, def.moves.length - 1), move: null,
  };
  e.move = def.moves[e.moveIndex];
  return e;
}

const alive = (c) => c.enemies.filter((e) => e.hp > 0);

export function drawCards(c, rng, n) {
  for (let i = 0; i < n; i++) {
    if (c.hand.length >= 10) return;
    if (!c.drawPile.length) {
      if (!c.discard.length) return;
      c.drawPile = rng.shuffle(c.discard); c.discard = [];
    }
    c.hand.push(c.drawPile.pop());
  }
}

export function beginPlayerTurn(run, c, rng, first = false) {
  c.turn++;
  c.strength += c.strengthNext; c.strengthNext = 0;
  if (!first) c.block = run.relics.includes("anchorstone") ? Math.min(c.block, 4) : 0;
  c.energy = c.maxEnergy + (first && run.relics.includes("secondbell") ? 1 : 0);
  let draw = 5 + (c.powers.includes("gills") ? 1 : 0)
    + (first && run.relics.includes("tidechart") ? 1 : 0);
  if (c.powers.includes("tideform")) {
    c.block += 4;
    const t = rng.pick(alive(c)); if (t) t.status.soaked = Math.max(1, t.status.soaked);
  }
  if (c.powers.includes("furnace")) {
    const t = rng.pick(alive(c)); if (t) t.status.ember += 1;
  }
  c.lastPlayed = null;
  drawCards(c, rng, draw);
  c.log.push(`— Turn ${c.turn} —`);
}

function damageEnemy(run, c, e, raw, opt = {}) {
  if (e.hp <= 0) return 0;
  let dmg = raw;
  if (opt.lightning && e.status.soaked > 0) { dmg *= 2; e.status.soaked = 0; c.log.push(`⚡ Soaked conducts! ${e.name} takes double.`); }
  if (opt.attack && e.status.vuln > 0) dmg = Math.floor(dmg * 1.5);
  if (opt.execute && e.hp <= e.maxHp / 2) dmg *= 3;
  const blocked = Math.min(e.block, dmg);
  e.block -= blocked;
  const dealt = dmg - blocked;
  e.hp -= dealt;
  c.floaters.push({ target: e.uid, text: dealt > 0 ? `-${dealt}` : "BLOCKED", kind: opt.lightning ? "lightning" : "dmg" });
  if (e.hp <= 0) { run.kills++; c.log.push(`${e.icon} ${e.name} is silenced.`); }
  return dealt;
}

function damagePlayer(run, c, raw, fromAttack = true) {
  let dmg = raw;
  if (fromAttack && run.relics.includes("glassjaw")) dmg += 1;
  if (fromAttack && c.turn <= (c.vulnUntil ?? 0)) dmg = Math.floor(dmg * 1.5);
  if (fromAttack && run.relics.includes("widowveil") && !c.veilUsed && dmg > 0) {
    c.veilUsed = true; c.floaters.push({ target: "player", text: "VEILED", kind: "block" });
    c.log.push("🕸️ Widow's Veil negates the hit."); return 0;
  }
  const blocked = Math.min(c.block, dmg);
  c.block -= blocked;
  const dealt = dmg - blocked;
  run.hp -= dealt;
  c.floaters.push({ target: "player", text: dealt > 0 ? `-${dealt}` : "BLOCKED", kind: "hurt" });
  return dealt;
}

export function canPlay(c, card) { return !c.over && c.energy >= card.cost; }

/** Play hand[index] at enemies[targetIndex] (ignored for self/all cards). */
export function playCard(run, c, rng, index, targetIndex = 0) {
  const card = c.hand[index];
  if (!card || !canPlay(c, card)) return false;
  c.energy -= card.cost;
  c.hand.splice(index, 1);
  run.cardsPlayed++;
  const targets = card.target === "all" ? alive(c)
    : card.target === "enemy" ? [alive(c)[targetIndex] ?? alive(c)[0]].filter(Boolean) : [];
  resolveFx(run, c, rng, card, targets);
  if (card.type === "power") {
    for (const f of card.fx) if (f.power && !c.powers.includes(f.power)) c.powers.push(f.power);
  } else if (card.exhaust) c.exhaustPile.push(card);
  else c.discard.push(card);
  if (!card.fx.some((f) => f.copyLast)) c.lastPlayed = card;
  checkOver(run, c);
  return true;
}

export function resolveFx(run, c, rng, card, targets) {
  for (const f of card.fx) {
    const ts = f.all ? alive(c) : targets;
    if (f.status) for (const e of ts) {
      let n = f.status[1];
      if (f.status[0] === "ember" && c.powers.includes("crown")) n += 1;
      e.status[f.status[0]] = f.status[0] === "soaked" ? Math.max(1, e.status.soaked) : e.status[f.status[0]] + n;
    }
    if (f.dmg) for (const e of [...ts]) {
      const hits = f.hits ?? 1;
      let totalDealt = 0;
      const raw = Math.floor((f.dmg + c.strength) * (c.turn <= (c.weakUntil ?? 0) ? 0.75 : 1)) + (run.relics.includes("glassjaw") ? 2 : 0);
      for (let h = 0; h < hits && e.hp > 0; h++) {
        totalDealt += damageEnemy(run, c, e, raw, { attack: true, lightning: f.lightning, execute: f.execute });
      }
      if (f.leech && totalDealt) run.hp = Math.min(run.maxHp, run.hp + totalDealt);
      if (f.lightning && c.powers.includes("conduct")) {
        const other = alive(c).find((x) => x !== e);
        if (other) damageEnemy(run, c, other, Math.ceil(raw / 2), { attack: true, lightning: true });
      }
      if (card.type === "attack" && c.powers.includes("crown") && e.hp > 0) e.status.ember += 1;
    }
    if (f.dmgPerEmber) {
      const total = alive(c).reduce((s, e) => s + e.status.ember, 0);
      for (const e of alive(c)) damageEnemy(run, c, e, Math.max(1, total), { attack: true });
      c.log.push(`💨 Backdraft: ${total} Ember erupts.`);
      if (c.powers.includes("crown")) for (const e of alive(c)) e.status.ember += 1;
    }
    if (f.block) { c.block += f.block; c.floaters.push({ target: "player", text: `+${f.block} 🛡`, kind: "block" }); }
    if (f.heal) { run.hp = Math.min(run.maxHp, run.hp + f.heal); c.floaters.push({ target: "player", text: `+${f.heal} ❤`, kind: "heal" }); }
    if (f.draw) drawCards(c, rng, f.draw);
    if (f.energy) c.energy += f.energy;
    if (f.energyIfSoaked && targets[0]?.status.soaked > 0) c.energy += f.energyIfSoaked;
    if (f.selfDmg) damagePlayer(run, c, f.selfDmg, false);
    if (f.strengthNext) c.strengthNext += f.strengthNext;
    if (f.doubleDots) for (const e of ts) { e.status.brine *= 2; e.status.ember *= 2; }
    if (f.discardRandom && c.hand.length) c.discard.push(c.hand.splice(rng.int(0, c.hand.length - 1), 1)[0]);
    if (f.copyLast && c.lastPlayed) {
      const copy = c.lastPlayed;
      const ct = copy.target === "all" ? alive(c) : copy.target === "enemy" ? targets : [];
      c.log.push(`🪞 Mirror Reef repeats ${copy.name}.`);
      resolveFx(run, c, rng, copy, ct);
      if (copy.type === "power") for (const pf of copy.fx) if (pf.power && !c.powers.includes(pf.power)) c.powers.push(pf.power);
    }
  }
  c.log.push(`${card.icon} ${card.name}`);
}

export function usePotion(run, c, rng, potionId, targetIndex = 0) {
  const t = alive(c)[targetIndex] ?? alive(c)[0];
  if (potionId === "storm") for (const e of alive(c)) damageEnemy(run, c, e, 12, { lightning: true, attack: true });
  else if (potionId === "emberoil" && t) t.status.ember += 5;
  else if (potionId === "tidewater") run.hp = Math.min(run.maxHp, run.hp + 12);
  else if (potionId === "surge") { c.energy += 2; drawCards(c, rng, 2); }
  else return false;
  checkOver(run, c);
  return true;
}

/** End turn: discard non-retained, tick dots, enemies act on their intent. */
export function endTurn(run, c, rng) {
  if (c.over) return;
  c.discard.push(...c.hand.filter((x) => !x.retain));
  c.hand = c.hand.filter((x) => x.retain);
  for (const e of alive(c)) {
    const dot = e.status.ember + e.status.brine;
    if (dot > 0) {
      e.hp -= dot;
      c.floaters.push({ target: e.uid, text: `-${dot} ${e.status.ember ? "🔥" : "☠"}`, kind: "dot" });
      c.log.push(`${e.name} burns/brines for ${dot}.`);
      if (e.hp <= 0) { run.kills++; c.log.push(`${e.icon} ${e.name} is silenced.`); }
    }
    if (!run.relics.includes("emberjar")) e.status.ember = Math.max(0, e.status.ember - 1);
    e.status.brine = Math.max(0, e.status.brine - 1);
  }
  if (checkOver(run, c)) return;
  for (const e of alive(c)) {
    e.block = 0;
    const m = e.move;
    if (m.kind === "attack") {
      let dmg = m.dmg + e.strength;
      if (e.status.weak > 0) dmg = Math.floor(dmg * 0.75);
      for (let h = 0; h < (m.hits ?? 1); h++) damagePlayer(run, c, dmg);
      c.log.push(`${e.icon} ${e.name}: ${m.label}.`);
    } else if (m.kind === "block") { e.block += m.block; c.log.push(`${e.icon} ${e.name} gains ${m.block} Block.`); }
    else if (m.kind === "buff") { e.strength += m.str; c.log.push(`${e.icon} ${e.name} gains +${m.str} Strength.`); }
    else if (m.kind === "debuff") { c[m.status[0] === "weak" ? "weakUntil" : "vulnUntil"] = c.turn + m.status[1]; c.log.push(`${e.icon} ${e.name}: ${m.label} — you are ${m.status[0]}.`); }
    else if (m.kind === "healAlly") {
      const ally = alive(c).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      if (ally) ally.hp = Math.min(ally.maxHp, ally.hp + m.heal);
    } else if (m.kind === "summon" && alive(c).length < 3) {
      c.enemies.push(makeEnemy("drownedAcolyte", rng, 1, c.enemies.length));
      c.log.push("👥 The Bell calls a Drowned Acolyte.");
    }
    if (run.hp <= 0) break;
    // advance intent, never repeat a buff twice in a row
    const def = ENEMIES[e.id];
    e.moveIndex = (e.moveIndex + 1) % def.moves.length;
    e.move = def.moves[e.moveIndex];
    if (e.status.vuln > 0) e.status.vuln--;
    if (e.status.weak > 0) e.status.weak--;
  }
  if (checkOver(run, c)) return;
    beginPlayerTurn(run, c, rng);
}

export function checkOver(run, c) {
  if (run.hp <= 0) { run.hp = 0; c.over = "lose"; return true; }
  if (alive(c).length === 0) { c.over = "win"; return true; }
  return false;
}
