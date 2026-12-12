// Rendering helpers: cards, fighters with intent plates, and the run map.
// Everything is DOM so card text stays crisp in screenshots at any size.
import { intentText } from "./enemies.js";
import { NODE_META } from "./map.js";

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export function cardHtml(card, opt = {}) {
  const cls = ["card", card.type, card.rarity, opt.cls ?? ""].join(" ");
  return `<div class="${cls}" data-card="${opt.index ?? ""}" ${opt.attrs ?? ""} title="${esc(card.name)}">
    <div class="cost">${card.cost}</div>
    <div class="cname">${esc(card.name)}</div>
    <div class="cart">${card.icon}</div>
    <div class="ctype">${card.type} · ${card.rarity}</div>
    <div class="ctext">${esc(card.text)}</div>
    ${opt.hotkey ? `<div class="hotkey">[${opt.hotkey}]</div>` : ""}
  </div>`;
}

export function statusBadges(e) {
  const b = [];
  if (e.block > 0) b.push(`<span class="badge block">🛡 ${e.block}</span>`);
  if (e.strength) b.push(`<span class="badge str">💪 +${e.strength}</span>`);
  const s = e.status;
  if (s.soaked) b.push(`<span class="badge soaked">💧 SOAKED ×2⚡</span>`);
  if (s.ember) b.push(`<span class="badge ember">🔥 Ember ${s.ember}</span>`);
  if (s.brine) b.push(`<span class="badge brine">☠ Brine ${s.brine}</span>`);
  if (s.vuln) b.push(`<span class="badge vuln">🎯 Vuln ${s.vuln}</span>`);
  if (s.weak) b.push(`<span class="badge weak">🪶 Weak ${s.weak}</span>`);
  return b.join("");
}

export function enemyHtml(e, index, opt = {}) {
  const dead = e.hp <= 0;
  const move = e.move;
  const safe = move && move.kind !== "attack";
  return `<div class="fighter enemy ${e.boss ? "boss" : e.elite ? "elite" : ""} ${dead ? "dead" : ""} ${opt.targetable && !dead ? "targetable" : ""} ${opt.selected ? "selected" : ""}"
      data-enemy="${index}" data-uid="${e.uid}">
    ${dead ? `<div class="intent safe">☠ silenced</div>` :
      `<div class="intent ${safe ? "safe" : ""}" title="Next move: ${esc(move.label)}">${intentText(move, e.strength, opt)} <small>${esc(move.label)}</small></div>`}
    <div class="sprite">${e.icon}</div>
    <div class="nameplate">
      <div class="nm">${esc(e.name)}${e.elite ? " ★" : ""}</div>
      <div class="hpbar"><i style="width:${Math.max(0, (e.hp / e.maxHp) * 100)}%"></i></div>
      <div class="hptext">❤ ${Math.max(0, e.hp)} / ${e.maxHp}</div>
      <div class="badges">${statusBadges(e)}</div>
    </div>
  </div>`;
}

export function playerHtml(run, c) {
  const badges = [];
  if (c.block > 0) badges.push(`<span class="badge block">🛡 Block ${c.block}</span>`);
  if (c.strength) badges.push(`<span class="badge str">💪 +${c.strength}</span>`);
  if (c.turn <= (c.weakUntil ?? 0)) badges.push(`<span class="badge weak">🪶 Weak</span>`);
  if (c.turn <= (c.vulnUntil ?? 0)) badges.push(`<span class="badge vuln">🎯 Vuln</span>`);
  for (const p of c.powers) badges.push(`<span class="badge vuln">✦ ${p}</span>`);
  return `<div class="fighter" id="player-side" data-uid="player">
    <div class="intent safe">🧙 The Bell Warden</div>
    <div class="sprite">🧙</div>
    <div class="nameplate">
      <div class="nm">Bell Warden</div>
      <div class="hpbar"><i style="width:${Math.max(0, (run.hp / run.maxHp) * 100)}%"></i></div>
      <div class="hptext">❤ ${run.hp} / ${run.maxHp} · 🪙 ${run.gold}</div>
      <div class="badges">${badges.join("")}</div>
    </div>
  </div>`;
}

export function mapSvg(floors, currentId, reachable) {
  const W = 980, H = 660, top = 40, bottom = H - 34;
  const pos = new Map();
  floors.forEach((row, f) => {
    const y = bottom - (f / (floors.length - 1)) * (bottom - top);
    row.forEach((n, i) => {
      const x = row.length === 1 ? W / 2 : 150 + (i / (row.length - 1)) * (W - 300);
      pos.set(n.id, { x, y, n });
    });
  });
  let edges = "", nodes = "";
  for (const { x, y, n } of pos.values()) {
    for (const nx of n.next) {
      const t = pos.get(nx);
      const hot = reachable.has(nx) && n.id === currentId;
      edges += `<line x1="${x}" y1="${y}" x2="${t.x}" y2="${t.y}" stroke="${hot ? "#ffd23c" : "rgba(185,196,201,.4)"}" stroke-width="${hot ? 4 : 2.5}" stroke-dasharray="${hot ? "" : "6 6"}"/>`;
    }
  }
  for (const { x, y, n } of pos.values()) {
    const meta = NODE_META[n.kind];
    const r = n.kind === "boss" ? 33 : n.kind === "elite" ? 25 : 21;
    const cls = ["mapnode", reachable.has(n.id) ? "reachable" : "", n.done ? "done" : "", n.id === currentId ? "current" : ""].join(" ");
    nodes += `<g class="${cls}" data-node="${n.id}">
      <circle cx="${x}" cy="${y}" r="${r}" fill="${n.kind === "boss" ? "#5c1618" : n.kind === "elite" ? "#3d2358" : "#123a44"}" stroke="rgba(255,180,84,.75)" stroke-width="2"/>
      <text x="${x}" y="${y + 9}" text-anchor="middle" font-size="${n.kind === "boss" ? 30 : 22}">${meta.icon}</text>
      <text x="${x}" y="${y + r + 14}" text-anchor="middle" font-size="12" fill="#f3ead8">${meta.label}</text>
    </g>`;
  }
  return `<svg id="mapsvg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Run map">${edges}${nodes}</svg>`;
}
