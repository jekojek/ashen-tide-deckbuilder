// Card pool for Ashen Tide. Every card is data: cost, type, target and a list of
// effects the combat engine resolves. Combos live in the keywords:
//   SOAKED  - the next Lightning hit deals double, then Soaked is consumed
//   EMBER   - burns for its stacks at the start of the enemy turn, then -1
//   BRINE   - poison that ticks at the start of the enemy turn, then -1
//   VULN / WEAK - +50% damage taken / -25% damage dealt
export const KEYWORDS = {
  soaked: "Soaked: next Lightning damage is doubled, then Soaked ends.",
  ember: "Ember: burns for its stacks each enemy turn, then loses 1.",
  brine: "Brine: ticks for its stacks each enemy turn, then loses 1.",
  vuln: "Vulnerable: takes 50% more attack damage.",
  weak: "Weak: deals 25% less attack damage.",
  exhaust: "Exhaust: removed for the rest of this combat.",
  retain: "Retain: stays in hand at end of turn.",
  power: "Power: stays in play for the whole combat.",
};

const C = (id, name, cost, type, rarity, icon, text, fx, opt = {}) =>
  ({ id, name, cost, type, rarity, icon, text, fx, target: opt.target ?? (type === "attack" ? "enemy" : "self"), ...opt });

export const CARDS = [
  // --- starter deck ---
  C("strike", "Bell Strike", 1, "attack", "starter", "🔔", "Deal 6 damage.", [{ dmg: 6 }]),
  C("guard", "Tide Guard", 1, "skill", "starter", "🌊", "Gain 5 Block.", [{ block: 5 }]),
  C("splash", "Splash", 0, "skill", "starter", "💧", "Apply 1 Soaked.", [{ status: ["soaked", 1] }], { target: "enemy" }),
  C("kindle", "Kindle", 1, "attack", "starter", "🕯️", "Deal 4 damage. Apply 2 Ember.", [{ dmg: 4 }, { status: ["ember", 2] }]),
  // --- common attacks ---
  C("arc", "Arc Lance", 1, "attack", "common", "⚡", "Lightning: deal 7 damage. Double vs Soaked.", [{ dmg: 7, lightning: true }]),
  C("harpoon", "Harpoon", 1, "attack", "common", "🪝", "Deal 8 damage. Apply 1 Vulnerable.", [{ dmg: 8 }, { status: ["vuln", 1] }]),
  C("twin", "Twin Tolls", 1, "attack", "common", "🎐", "Deal 4 damage twice.", [{ dmg: 4, hits: 2 }]),
  C("sweep", "Net Sweep", 1, "attack", "common", "🥅", "Deal 5 damage to ALL enemies.", [{ dmg: 5, all: true }], { target: "all" }),
  C("brineblade", "Brine Blade", 1, "attack", "common", "🗡️", "Deal 5 damage. Apply 3 Brine.", [{ dmg: 5 }, { status: ["brine", 3] }]),
  C("emberfan", "Ember Fan", 1, "skill", "common", "🪭", "Apply 3 Ember to ALL enemies.", [{ status: ["ember", 3], all: true }], { target: "all" }),
  C("drench", "Drench", 1, "skill", "common", "🪣", "Apply 1 Soaked to ALL. Draw 1.", [{ status: ["soaked", 1], all: true }, { draw: 1 }], { target: "all" }),
  C("shove", "Shove", 0, "attack", "common", "🫸", "Deal 3 damage. Apply 1 Weak.", [{ dmg: 3 }, { status: ["weak", 1] }]),
  // --- common skills ---
  C("shell", "Shell Wall", 1, "skill", "common", "🐚", "Gain 8 Block.", [{ block: 8 }]),
  C("chart", "Read the Chart", 1, "skill", "common", "🗺️", "Draw 2 cards.", [{ draw: 2 }]),
  C("secondwind", "Second Wind", 0, "skill", "common", "🍃", "Gain 1 Energy. Exhaust.", [{ energy: 1 }], { exhaust: true }),
  C("lantern", "Raise Lantern", 1, "skill", "common", "🏮", "Gain 4 Block. Draw 1.", [{ block: 4 }, { draw: 1 }]),
  C("salt", "Salt in the Wound", 1, "skill", "common", "🧂", "Double an enemy's Brine and Ember.", [{ doubleDots: true }], { target: "enemy" }),
  C("anchor", "Drop Anchor", 2, "skill", "common", "⚓", "Gain 14 Block. Retain.", [{ block: 14 }], { retain: true }),
  // --- uncommon ---
  C("stormcall", "Stormcall", 2, "attack", "uncommon", "🌩️", "Lightning: deal 11 to ALL. Double vs Soaked.", [{ dmg: 11, lightning: true, all: true }], { target: "all" }),
  C("pyre", "Pyre Bell", 2, "attack", "uncommon", "🔥", "Deal 10 damage. Apply 4 Ember.", [{ dmg: 10 }, { status: ["ember", 4] }]),
  C("undertow", "Undertow", 1, "attack", "uncommon", "🌀", "Deal 6 damage. If Soaked, gain 1 Energy.", [{ dmg: 6 }, { energyIfSoaked: 1 }]),
  C("riptide", "Riptide", 1, "attack", "uncommon", "🌪️", "Deal 5 damage to ALL. Apply 1 Soaked to ALL.", [{ dmg: 5, all: true }, { status: ["soaked", 1], all: true }], { target: "all" }),
  C("furnace", "Furnace Heart", 1, "power", "uncommon", "❤️‍🔥", "Power: at turn start, apply 1 Ember to a random enemy.", [{ power: "furnace" }]),
  C("gills", "Gills", 1, "power", "uncommon", "🐠", "Power: draw 1 extra card each turn.", [{ power: "gills" }]),
  C("conduct", "Copper Veins", 1, "power", "uncommon", "🧲", "Power: your Lightning also hits a second enemy for half.", [{ power: "conduct" }]),
  C("bulwark", "Bulwark", 2, "skill", "uncommon", "🧱", "Gain 11 Block. Gain 2 Strength next turn.", [{ block: 11 }, { strengthNext: 2 }]),
  C("meditate", "Slack Water", 1, "skill", "uncommon", "🧘", "Heal 4. Exhaust.", [{ heal: 4 }], { exhaust: true }),
  C("gamble", "Loaded Dice", 0, "skill", "uncommon", "🎲", "Draw 2, then discard 1 at random.", [{ draw: 2 }, { discardRandom: 1 }]),
  C("backdraft", "Backdraft", 1, "attack", "uncommon", "💨", "Deal damage equal to ALL Ember in play, to ALL.", [{ dmgPerEmber: 1, all: true }], { target: "all" }),
  C("leech", "Leech Kiss", 1, "attack", "uncommon", "🦟", "Deal 6 damage. Heal for unblocked damage.", [{ dmg: 6, leech: true }]),
  // --- rare ---
  C("deluge", "Deluge", 3, "attack", "rare", "🌊", "Soak ALL, then Lightning: deal 16 to ALL (double vs Soaked).", [{ status: ["soaked", 1], all: true }, { dmg: 16, lightning: true, all: true }], { target: "all" }),
  C("crown", "Crown of Coals", 2, "power", "rare", "👑", "Power: Ember you apply is +1. Damaging attacks apply 1 Ember to each enemy hit.", [{ power: "crown" }]),
  C("tideform", "Tideform", 2, "power", "rare", "🧜", "Power: gain 4 Block at turn start. Soak a random enemy.", [{ power: "tideform" }]),
  C("execution", "Final Toll", 2, "attack", "rare", "☠️", "Deal 12 damage. Triple vs enemies below half HP.", [{ dmg: 12, execute: true }]),
  C("phoenix", "Phoenix Ash", 1, "skill", "rare", "🦢", "Heal 8. Gain 8 Block. Exhaust.", [{ heal: 8 }, { block: 8 }], { exhaust: true }),
  C("overcharge", "Overcharge", 0, "skill", "rare", "🔋", "Gain 2 Energy. Take 3 damage. Exhaust.", [{ energy: 2 }, { selfDmg: 3 }], { exhaust: true }),
  C("mirror", "Mirror Reef", 1, "skill", "rare", "🪞", "Copy the last card you played this turn. Exhaust.", [{ copyLast: true }], { exhaust: true, target: "enemy" }),
];

export const cardById = (id) => CARDS.find((c) => c.id === id);

/** Upgraded copy: +numbers in text via fx scaling, name gains a star. */
export function upgradeCard(card) {
  if (card.upgraded) return card;
  const fx = card.fx.map((f) => {
    const g = { ...f };
    if (g.dmg) g.dmg = Math.round(g.dmg * 1.4) + 1;
    if (g.block) g.block += 3;
    if (g.heal) g.heal += 3;
    if (g.status) g.status = [g.status[0], g.status[1] + 1];
    if (g.draw && card.rarity !== "starter") g.draw += 0;
    return g;
  });
  // Soaked does not stack: an upgraded Soak card draws instead.
  for (const f of fx) if (f.status?.[0] === "soaked" && f.status[1] > 1) { f.status[1] = 1; fx.push({ draw: 1 }); }
  const improved = JSON.stringify(fx) !== JSON.stringify(card.fx);
  const cost = improved ? card.cost : Math.max(0, card.cost - 1);
  const text = card.text
    .replace(/\d+/g, (m, off) => {
      const f = fx.find((x) => x.dmg || x.block || x.heal);
      return m; // text numbers are re-derived below instead
    });
  return { ...card, upgraded: true, cost, name: card.name + " ✦", fx, text: describeFx(fx, card) };
}

export function describeFx(fx, card) {
  const parts = [];
  for (const f of fx) {
    if (f.dmg) parts.push(`${f.lightning ? "Lightning: deal" : "Deal"} ${f.dmg}${f.hits ? `×${f.hits}` : ""}${f.all ? " to ALL" : ""}${f.lightning ? ". Double vs Soaked" : ""}${f.execute ? ". Triple below half HP" : ""}${f.leech ? ". Heal unblocked" : ""}.`);
    if (f.dmgPerEmber) parts.push("Deal damage equal to ALL Ember in play, to ALL.");
    if (f.block) parts.push(`Gain ${f.block} Block.`);
    if (f.heal) parts.push(`Heal ${f.heal}.`);
    if (f.draw) parts.push(`Draw ${f.draw}.`);
    if (f.energy) parts.push(`Gain ${f.energy} Energy.`);
    if (f.status) parts.push(`Apply ${f.status[1]} ${cap(f.status[0])}${f.all ? " to ALL" : ""}.`);
    if (f.selfDmg) parts.push(`Take ${f.selfDmg} damage.`);
    if (f.doubleDots) parts.push("Double Brine and Ember.");
    if (f.energyIfSoaked) parts.push("If Soaked, gain 1 Energy.");
    if (f.discardRandom) parts.push("Discard 1 at random.");
    if (f.strengthNext) parts.push(`Gain ${f.strengthNext} Strength next turn.`);
    if (f.copyLast) parts.push("Copy the last card played this turn.");
    if (f.power) parts.push(card.text);
  }
  if (card.exhaust) parts.push("Exhaust.");
  if (card.retain) parts.push("Retain.");
  return parts.join(" ") || card.text;
}
const cap = (s) => s[0].toUpperCase() + s.slice(1);

export const STARTER_DECK = ["strike", "strike", "strike", "strike", "guard", "guard", "guard", "splash", "kindle", "arc"];

export const RELICS = [
  { id: "bellrope", name: "Bell Rope", icon: "🪢", text: "Start each combat with 6 Block." },
  { id: "stormglass", name: "Storm Glass", icon: "🔮", text: "Enemies start Soaked." },
  { id: "coalheart", name: "Coal Heart", icon: "🖤", text: "Enemies start with 2 Ember." },
  { id: "deeppocket", name: "Deep Pocket", icon: "👝", text: "+40 gold now. Shops are 20% cheaper." },
  { id: "secondbell", name: "Second Bell", icon: "🔔", text: "Gain 1 extra Energy on turn 1." },
  { id: "tidechart", name: "Tide Chart", icon: "🧭", text: "Draw 1 extra card on turn 1." },
  { id: "ironlung", name: "Iron Lung", icon: "🫁", text: "Heal 3 after every combat." },
  { id: "glassjaw", name: "Glass Jaw Charm", icon: "🦷", text: "Your attacks deal +2, you take +1 from attacks." },
  { id: "anchorstone", name: "Anchor Stone", icon: "🪨", text: "Block does not decay below 4." },
  { id: "emberjar", name: "Ember Jar", icon: "🏺", text: "Ember no longer loses stacks." },
  { id: "luckycoin", name: "Lucky Doubloon", icon: "🪙", text: "Card rewards offer 4 choices." },
  { id: "widowveil", name: "Widow's Veil", icon: "🕸️", text: "The first hit each combat is negated." },
];
export const relicById = (id) => RELICS.find((r) => r.id === id);

export const POTIONS = [
  { id: "storm", name: "Storm Phial", icon: "⚡", text: "Lightning: 12 damage to ALL (double vs Soaked)." },
  { id: "emberoil", name: "Ember Oil", icon: "🔥", text: "Apply 5 Ember to an enemy." },
  { id: "tidewater", name: "Tidewater", icon: "💧", text: "Heal 12." },
  { id: "surge", name: "Surge Draught", icon: "🧪", text: "Gain 2 Energy and draw 2." },
];
