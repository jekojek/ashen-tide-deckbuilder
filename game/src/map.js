// Branching run map: 9 floors of rooms, every path ends at the Drowned Bell.
// Node kinds force real choices: elites pay relics but bite, rests heal or
// upgrade, shops thin the deck, events gamble.
export const NODE_META = {
  battle: { icon: "⚔️", label: "Battle" },
  elite: { icon: "💀", label: "Elite — relic" },
  rest: { icon: "🔥", label: "Rest" },
  shop: { icon: "🛒", label: "Shop" },
  event: { icon: "❓", label: "Mystery" },
  treasure: { icon: "🧰", label: "Treasure" },
  boss: { icon: "🛎️", label: "THE DROWNED BELL" },
};

export function generateMap(rng) {
  const floors = [];
  const plan = [
    ["battle", "battle", "battle"],
    null, null,
    ["rest", "shop", "event"],
    null,
    ["elite", "battle", "treasure"],
    null,
    ["rest", "shop", "rest"],
    ["boss"],
  ];
  for (let f = 0; f < plan.length; f++) {
    const kinds = plan[f] ?? Array.from({ length: rng.int(2, 3) }, () => rollKind(rng, f));
    floors.push(kinds.map((kind, i) => ({ id: `${f}-${i}`, floor: f, col: i, kind, next: [], done: false })));
  }
  for (let f = 0; f < floors.length - 1; f++) {
    const cur = floors[f], nxt = floors[f + 1];
    cur.forEach((node, i) => {
      const targets = new Set();
      targets.add(Math.min(nxt.length - 1, Math.max(0, Math.round((i / Math.max(1, cur.length - 1)) * (nxt.length - 1)))));
      if (rng.chance(0.55)) targets.add(rng.int(0, nxt.length - 1));
      node.next = [...targets].sort((a, b) => a - b).map((j) => nxt[j].id);
    });
    // guarantee every next node is reachable
    for (const n of nxt) {
      if (!cur.some((c) => c.next.includes(n.id))) rng.pick(cur).next.push(n.id);
    }
    cur.forEach((c) => { c.next = [...new Set(c.next)].sort(); });
  }
  return floors;
}

function rollKind(rng, floor) {
  const r = rng.next();
  if (floor >= 4 && r < 0.16) return "elite";
  if (r < 0.58) return "battle";
  if (r < 0.72) return "event";
  if (r < 0.84) return "shop";
  if (r < 0.94) return "rest";
  return "treasure";
}

export const nodeById = (floors, id) => floors.flat().find((n) => n.id === id);
