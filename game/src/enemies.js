// Enemy roster of the drowned reliquary. Each enemy has a readable intent
// pattern: the icon above its head always tells the truth about its next move,
// so the player plans around it (block the big hit, kill before the buff).
export const ENEMIES = {
  brineImp: { name: "Brine Imp", icon: "👺", hp: [24, 30], moves: [
    { kind: "attack", dmg: 7, label: "Slash" },
    { kind: "attack", dmg: 5, hits: 2, label: "Double Slash" },
    { kind: "buff", str: 2, label: "Sharpen" },
  ]},
  rustCrab: { name: "Rust Crab", icon: "🦀", hp: [34, 42], moves: [
    { kind: "block", block: 9, label: "Shell Up" },
    { kind: "attack", dmg: 9, label: "Claw" },
    { kind: "attack", dmg: 12, label: "Crush" },
  ]},
  gullWitch: { name: "Gull Witch", icon: "🦤", hp: [26, 32], moves: [
    { kind: "debuff", status: ["weak", 1], label: "Screech" },
    { kind: "attack", dmg: 8, label: "Peck" },
    { kind: "attack", dmg: 6, hits: 2, label: "Flurry" },
  ]},
  drownedAcolyte: { name: "Drowned Acolyte", icon: "🧟", hp: [30, 38], moves: [
    { kind: "attack", dmg: 6, label: "Drown" },
    { kind: "healAlly", heal: 8, label: "Mend" },
    { kind: "attack", dmg: 10, label: "Drag Under" },
  ]},
  lanternEel: { name: "Lantern Eel", icon: "🐍", hp: [28, 36], moves: [
    { kind: "attack", dmg: 4, hits: 3, label: "Coil Bites" },
    { kind: "buff", str: 2, label: "Charge" },
    { kind: "attack", dmg: 11, label: "Discharge" },
  ]},
  bellWraith: { name: "Bell Wraith", icon: "👻", hp: [32, 40], moves: [
    { kind: "debuff", status: ["vuln", 1], label: "Funeral Toll" },
    { kind: "attack", dmg: 13, label: "Spectral Slam" },
    { kind: "block", block: 12, label: "Fade" },
  ]},
  coralKnight: { name: "Coral Knight", icon: "🪸", hp: [44, 54], moves: [
    { kind: "attack", dmg: 10, label: "Lance" },
    { kind: "block", block: 14, label: "Reef Guard" },
    { kind: "attack", dmg: 7, hits: 2, label: "Twin Lance" },
    { kind: "buff", str: 3, label: "Oath" },
  ]},
  ashMoth: { name: "Ash Moth", icon: "🦋", hp: [22, 28], moves: [
    { kind: "attack", dmg: 6, label: "Ember Dust" },
    { kind: "debuff", status: ["weak", 1], label: "Ash Cloud" },
    { kind: "attack", dmg: 9, label: "Flame Dive" },
  ]},
  // elites
  tideRevenant: { name: "Tide Revenant", icon: "💀", hp: [78, 88], elite: true, moves: [
    { kind: "attack", dmg: 14, label: "Grave Tide" },
    { kind: "buff", str: 3, label: "Rise" },
    { kind: "attack", dmg: 8, hits: 2, label: "Twin Graves" },
    { kind: "block", block: 16, label: "Shroud" },
  ]},
  furnaceGolem: { name: "Furnace Golem", icon: "🤖", hp: [92, 104], elite: true, moves: [
    { kind: "attack", dmg: 16, label: "Slag Fist" },
    { kind: "block", block: 20, label: "Cooling" },
    { kind: "attack", dmg: 9, hits: 2, label: "Twin Pistons" },
    { kind: "buff", str: 4, label: "Overheat" },
  ]},
  stormSerpent: { name: "Storm Serpent", icon: "🐉", hp: [84, 96], elite: true, moves: [
    { kind: "attack", dmg: 7, hits: 3, label: "Lightning Coils" },
    { kind: "debuff", status: ["vuln", 2], label: "Eye of Storm" },
    { kind: "attack", dmg: 18, label: "Thunder Maw" },
  ]},
  // boss
  drownedBell: { name: "THE DROWNED BELL", icon: "🛎️", hp: [152, 152], boss: true, moves: [
    { kind: "attack", dmg: 15, label: "First Toll" },
    { kind: "summon", label: "Call the Drowned" },
    { kind: "attack", dmg: 9, hits: 2, label: "Second Toll" },
    { kind: "buff", str: 3, label: "The Water Rises" },
    { kind: "attack", dmg: 22, label: "FINAL TOLL" },
    { kind: "block", block: 24, label: "Submerge" },
  ]},
};

export const ENCOUNTERS = {
  early: [["brineImp"], ["brineImp", "ashMoth"], ["rustCrab"], ["gullWitch"], ["ashMoth", "ashMoth"]],
  mid: [["drownedAcolyte", "brineImp"], ["lanternEel"], ["bellWraith"], ["rustCrab", "gullWitch"], ["coralKnight"], ["lanternEel", "ashMoth"]],
  late: [["coralKnight", "gullWitch"], ["bellWraith", "drownedAcolyte"], ["lanternEel", "lanternEel"], ["coralKnight", "bellWraith"]],
  elite: [["tideRevenant"], ["furnaceGolem"], ["stormSerpent"]],
  boss: [["drownedBell"]],
};

export function intentText(move, str = 0, opt = {}) {
  if (!move) return "";
  if (move.kind === "attack") {
    let d = move.dmg + str;
    if (opt.enemyWeak) d = Math.floor(d * 0.75);
    if (opt.playerVuln) d = Math.floor(d * 1.5);
    if (opt.glassjaw) d += 1;
    return `⚔ ${d}${move.hits ? `×${move.hits}` : ""}`;
  }
  if (move.kind === "block") return `🛡 ${move.block}`;
  if (move.kind === "buff") return `⬆ +${move.str} STR`;
  if (move.kind === "debuff") return `☠ ${move.status[0] === "weak" ? "Weak" : "Vuln"}`;
  if (move.kind === "healAlly") return `✚ Heal ${move.heal}`;
  if (move.kind === "summon") return `👥 Summon`;
  return move.label;
}
