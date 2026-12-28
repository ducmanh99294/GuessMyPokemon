import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import "../css/BossRaid.css";

// Boss Raid (solo prototype inside GuessMon): you + 2 AI teammates fight a
// silhouette boss top-down. WASD move, hold left mouse to shoot toward the
// cursor, Q = type skill, Space = dash. Guess the boss to break its shield.

const W = 1280, H = 600;
const SPRITE = (id) =>
    `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
const SPRITE_BACK = (id) =>
    `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/back/${id}.png`;

const ROSTER = [
    { id: 25, name: "Pikachu", types: ["electric"], hp: 170, dmg: 16, speed: 285, skill: { name: "Thunder", type: "electric", pattern: "skybolt", cd: 8, mult: 2.6 }, skill2: { name: "Electro Ball", type: "electric", pattern: "orb", cd: 6, mult: 2.0 } },
    { id: 9, name: "Blastoise", types: ["water"], hp: 300, dmg: 18, speed: 205, skill: { name: "Hydro Pump", type: "water", pattern: "kamehameha", cd: 9, mult: 3.2 }, skill2: { name: "Surf", type: "water", pattern: "nova", cd: 8, mult: 1.9 } },
    { id: 3, name: "Venusaur", types: ["grass", "poison"], hp: 300, dmg: 17, speed: 210, skill: { name: "Solar Beam", type: "grass", pattern: "kamehameha", cd: 10, mult: 3.4 }, skill2: { name: "Sludge Bomb", type: "poison", pattern: "orb", cd: 7, mult: 2.1 } },
    { id: 94, name: "Gengar", types: ["ghost", "poison"], hp: 210, dmg: 22, speed: 275, skill: { name: "Shadow Ball", type: "ghost", pattern: "orb", cd: 9, mult: 2.6 }, skill2: { name: "Hex", type: "ghost", pattern: "beam", cd: 6, mult: 1.9 } },
    { id: 149, name: "Dragonite", types: ["dragon", "flying"], hp: 320, dmg: 21, speed: 240, skill: { name: "Dragon Claw", type: "dragon", pattern: "dashstrike", cd: 7, mult: 2.8 }, skill2: { name: "Hurricane", type: "flying", pattern: "fan", cd: 8, mult: 1.8 } },
    { id: 143, name: "Snorlax", types: ["normal"], hp: 440, dmg: 17, speed: 185, skill: { name: "Body Slam", type: "normal", pattern: "nova", cd: 10, mult: 2.0 }, skill2: { name: "Rest", type: "normal", pattern: "heal", cd: 14, mult: 0 } },
    { id: 130, name: "Gyarados", types: ["water", "flying"], hp: 300, dmg: 20, speed: 235, skill: { name: "Aqua Tail", type: "water", pattern: "fan", cd: 7, mult: 1.8 }, skill2: { name: "Dragon Breath", type: "dragon", pattern: "beam", cd: 7, mult: 2.0 } },
    { id: 65, name: "Alakazam", types: ["psychic"], hp: 190, dmg: 23, speed: 270, skill: { name: "Psychic", type: "psychic", pattern: "nova", cd: 9, mult: 2.2 }, skill2: { name: "Psybeam", type: "psychic", pattern: "beam", cd: 6, mult: 1.9 } },
    { id: 76, name: "Golem", types: ["rock", "ground"], hp: 340, dmg: 20, speed: 180, skill: { name: "Earthquake", type: "ground", pattern: "nova", cd: 10, mult: 2.4 }, skill2: { name: "Rock Slide", type: "rock", pattern: "fan", cd: 7, mult: 2.2 } },
    { id: 131, name: "Lapras", types: ["water", "ice"], hp: 350, dmg: 18, speed: 200, skill: { name: "Ice Beam", type: "ice", pattern: "beam", cd: 8, mult: 2.0 }, skill2: { name: "Blizzard", type: "ice", pattern: "nova", cd: 9, mult: 2.1 } },
    { id: 135, name: "Jolteon", types: ["electric"], hp: 200, dmg: 20, speed: 305, skill: { name: "Discharge", type: "electric", pattern: "nova", cd: 8, mult: 2.0 }, skill2: { name: "Pin Missile", type: "bug", pattern: "fan", cd: 6, mult: 1.7 } },
    { id: 197, name: "Umbreon", types: ["dark"], hp: 320, dmg: 16, speed: 230, skill: { name: "Moonlight", type: "dark", pattern: "heal", cd: 12, mult: 0 }, skill2: { name: "Dark Pulse", type: "dark", pattern: "nova", cd: 8, mult: 2.0 } },
];
const BOSS = { id: 6, name: "charizard", label: "Charizard", types: ["fire", "flying"], gen: 1, maxHp: 2100 };
const GUESS_NAMES = [
    "Charizard", "Charmeleon", "Charmander", "Dragonite", "Salamence", "Garchomp",
    "Typhlosion", "Blaziken", "Infernape", "Volcarona", "Talonflame", "Moltres",
    "Ho-Oh", "Reshiram", "Arcanine", "Rapidash", "Ninetales", "Magmar", "Flareon",
    "Aerodactyl", "Pidgeot", "Staraptor", "Gyarados", "Altaria", "Flygon", "Hydreigon",
];
const TYPE_COLOR = {
    normal: "#A8A77A", fire: "#EE8130", water: "#6390F0", electric: "#E8B800",
    grass: "#6FAE4E", ice: "#7FC8C8", fighting: "#C22E28", poison: "#A33EA1",
    ground: "#D1A94F", flying: "#8E7CF0", psychic: "#F95587", bug: "#93A51A",
    rock: "#A1913B", ghost: "#735797", dragon: "#6F35FC", dark: "#5A4A3A",
    steel: "#9AA0B5", fairy: "#D685AD",
};
// Attacking-type effectiveness vs the boss (fire/flying).
const EFF_VS_BOSS = {
    normal: 1, fire: .5, water: 2, electric: 2, grass: .25, ice: 1, fighting: .5,
    poison: 1, ground: 0, flying: 1, psychic: 1, bug: .25, rock: 4, ghost: 1,
    dragon: 1, dark: 1, steel: .5, fairy: .5,
};

export default function BossRaid() {
    const canvasRef = useRef(null);
    const engineRef = useRef(null);
    const [difficulty, setDifficulty] = useState(1);
    const [msg, setMsg] = useState("Pick your Pokémon. The boss is a silhouette — hit it to learn which types hurt it, then guess its name!");
    const [known, setKnown] = useState({});
    const [guess, setGuess] = useState("");
    const [playing, setPlaying] = useState(false);
    const [phase, setPhase] = useState("pick"); // pick -> fight
    const [guessOpen, setGuessOpen] = useState(false);
    const [postGuess, setPostGuess] = useState(false);
    const guessInputRef = useRef(null);

    useEffect(() => {
        const cvs = canvasRef.current;
        const ctx = cvs.getContext("2d");
        const images = {};
        const img = (id, back) => {
            const key = back ? id + "b" : id;
            if (!images[key]) {
                const i = new Image();
                i.src = back ? SPRITE_BACK(id) : SPRITE(id);
                images[key] = i;
            }
            return images[key];
        };
        ROSTER.forEach((p) => { img(p.id); img(p.id, true); });
        img(BOSS.id); img(BOSS.id, true); img(4); img(4, true);

        const E = {
            running: false, over: false, elapsed: 0, difficulty: 1,
            player: null, allies: [], boss: null,
            bullets: [], enemyBullets: [], telegraphs: [], minions: [],
            floaters: [], particles: [], shake: 0,
            keys: {}, mouse: { x: W / 2, y: H / 2, down: false },
            knownEff: {}, wrongGuesses: 0, guessCooldownUntil: 0, bossFlash: 0, rings: [], banner: null, beams: [], bolts: [], hazards: [], slashes: [], strikes: [], fx: [], kame: [], slams: [], quakes: [], casts: [],
            revealed: false, dmgBonus: 1, shield: .7, postGuess: false,
        };
        engineRef.current = E;

        const makeUnit = (def, x, y, isPlayer) => ({
            ...def, x, y, r: 26, hp: def.hp, maxHp: def.hp, isPlayer,
            fireCd: 0, qCd: 0, eCd: 0, dashCd: 0, dashT: 0, invuln: 0,
            alive: true, reviveT: 0, shieldT: 0, shadowOrb: null, aiT: Math.random() * 2, tx: x, ty: y, face: 1, dirY: 1, atkT: 0, bobSeed: Math.random() * 7,
        });
        const floater = (x, y, text, color) => E.floaters.push({ x, y, text, color, t: 1 });

        E.start = (pick, diff) => {
            E.difficulty = diff;
            const others = ROSTER.filter((p) => p.id !== pick.id)
                .sort(() => Math.random() - .5).slice(0, 2);
            E.player = makeUnit(pick, W / 2, H - 110, true);
            E.allies = [makeUnit(others[0], W / 2 - 150, H - 90), makeUnit(others[1], W / 2 + 150, H - 90)];
            E.boss = { x: W / 2, y: 170, r: 64, hp: BOSS.maxHp * diff, maxHp: BOSS.maxHp * diff,
                       phase: 1, atkT: 2.2, moveT: 0, tx: W / 2, ty: 170, enrageT: 0, stunT: 0, slowT: 0, cast: null, atkIndex: 0 };
            E.bullets = []; E.enemyBullets = []; E.telegraphs = []; E.minions = [];
            E.floaters = []; E.particles = []; E.shake = 0;
            E.knownEff = {}; E.wrongGuesses = 0; E.guessCooldownUntil = 0;
            E.revealed = false; E.dmgBonus = 1; E.shield = .7;
            E.elapsed = 0; E.over = false; E.running = true;
            setKnown({}); setPlaying(true); setPhase("fight"); setGuessOpen(false); setPostGuess(false);
            setMsg("A silhouette boss appeared! Hit it to scout its weaknesses, then guess its name.");
        };

        function shoot(u, tx, ty) {
            if (u.id === 25 || u.id === 9 || u.id === 130 || u.id === 135) { // Pikachu phóng điện / Blastoise tia nước thẳng tới kẻ địch
                u.atkT = .18;
                const aim = Math.atan2(ty - u.y, tx - u.x);
                u.dirY = Math.sin(aim) < -.35 ? -1 : 1;
                const boss = E.boss;
                const candidates = [
                    { x: boss.x, y: boss.y, boss: true },
                    ...E.minions.map((m) => ({ x: m.x, y: m.y, minion: m })),
                ].filter((c) => {
                    const d = Math.hypot(c.x - u.x, c.y - u.y);
                    if (d > (u.id === 135 ? 340 : 450)) return false;
                    let diff = Math.atan2(c.y - u.y, c.x - u.x) - aim;
                    while (diff > Math.PI) diff -= Math.PI * 2;
                    while (diff < -Math.PI) diff += Math.PI * 2;
                    return Math.abs(diff) < .55;
                }).sort((a, b) =>
                    Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y));
                const hit = candidates[0];
                const ex = hit ? hit.x : u.x + Math.cos(aim) * 300;
                const ey = hit ? hit.y : u.y + Math.sin(aim) * 300;
                const zapLen = Math.hypot(ex - u.x, ey - (u.y - 14));
                playFx(u.id === 25 || u.id === 135 ? "elec" : "waterJet", u.x, u.y - 14, zapLen,
                    u.id === 25 || u.id === 135 ? 92 : 54, .26,
                    { angle: Math.atan2(ey - (u.y - 14), ex - u.x) });
                for (let i = 0; i < 5; i++) E.particles.push({
                    x: ex + (Math.random() - .5) * 36, y: ey + (Math.random() - .5) * 36,
                    vx: (Math.random() - .5) * 160, vy: (Math.random() - .5) * 160,
                    r: 3.4, t: .26, color: u.id === 25 || u.id === 135 ? "#FFD93C" : "#7EC8E3" });
                if (hit && hit.boss) damageBoss(u.dmg, u.types[0], u);
                if (hit && hit.minion) {
                    hit.minion.hp -= u.dmg;
                    if (hit.minion.hp <= 0) {
                        floater(hit.minion.x, hit.minion.y - 30, "KO", "#6FAE4E");
                        E.minions = E.minions.filter((m) => m.hp > 0);
                    }
                }
                return;
            }
            const a = Math.atan2(ty - u.y, tx - u.x) + (Math.random() - .5) * .045;
            const type = u.types[0];
            const special = {
                3: { homing: 2.2 },                    // Venusaur Razor Leaf
                94: { homing: 2.8, speed: 380, r: 10 },// Gengar ghost orb
                65: { homing: 3.2, speed: 520 },       // Alakazam spoon
                143: { arc: true, explode: 62, speed: 520 }, // Snorlax thrown rock
                76: { arc: true, split: true, speed: 540 },  // Golem rock
                131: { slowHit: true },                // Lapras ice shard
                197: { boomerang: true, speed: 560 },  // Umbreon crescent
            }[u.id] || {};
            const spd = special.speed || 680;
            E.bullets.push({ x: u.x + Math.cos(a) * 30, y: u.y - 6 + Math.sin(a) * 30,
                vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, r: special.r || 7,
                dmg: u.dmg, type, from: u, life: special.boomerang ? 1.5 : 1.1, ...special });
            for (let i = 0; i < 3; i++) E.particles.push({
                x: u.x + Math.cos(a) * 34, y: u.y - 6 + Math.sin(a) * 34,
                vx: Math.cos(a) * 90 + (Math.random() - .5) * 70,
                vy: Math.sin(a) * 90 + (Math.random() - .5) * 70,
                r: 3.5, t: .16, color: TYPE_COLOR[type] });
            u.atkT = .18; u.dirY = Math.sin(a) < -.35 ? -1 : 1;
            if (u.isPlayer) { u.x -= Math.cos(a) * 1.6; u.y -= Math.sin(a) * 1.6; }
        }
        function useQ(u, tx, ty, slot = 1) {
            if (u.id === 94 && u.shadowOrb && u.shadowOrb.life > 0) {
                u.x = u.shadowOrb.x; u.y = u.shadowOrb.y;
                clampToArena(u, 18);
                u.invuln = Math.max(u.invuln, .4);
                floater(u.x, u.y - 52, "Shadow Swap!", "#735797");
                u.shadowOrb.life = 0; u.shadowOrb = null;
                return;
            }
            const sk = slot === 2 ? u.skill2 : u.skill;
            if (!u.alive || !sk) return;
            if (slot === 2 ? u.eCd > 0 : u.qCd > 0) return;
            if (slot === 2) u.eCd = sk.cd; else u.qCd = sk.cd;
            u.atkT = .3;
            E.banner = { text: `${u.name} used ${sk.name}!`, color: TYPE_COLOR[sk.type], t: 1.15 };
            const dmg = u.dmg * sk.mult;
            const boss = E.boss;
            const distBoss = Math.hypot(boss.x - u.x, boss.y - u.y);
            if (sk.name === "Psychic") {
                // charge frames 1-4 at the caster, hold frame 4, then 3 orbs
                playFx("psychic", u.x, u.y - 34, 158, 158, .48,
                    { center: true, frameFrom: 0, frameTo: 3 });
                playFx("psychic", u.x, u.y - 34, 158, 158, .62,
                    { center: true, frameFrom: 3, frameTo: 3, delay: .48 });
                E.casts.push({ kind: "psychic", u, t: .48, shots: 3, gap: .18,
                    tx, ty, dmg: dmg / 3, type: sk.type });
            } else if (sk.name === "Ice Beam") {
                // 4 fast ice bolts, high damage, slow + freeze stacks
                E.casts.push({ kind: "ice", u, t: 0, shots: 4, gap: .13,
                    tx, ty, dmg: dmg * .72, type: sk.type });
            } else if (sk.pattern === "fan") {
                const base = Math.atan2(ty - u.y, tx - u.x);
                for (let i = -3; i <= 3; i++) {
                    const a = base + i * .15;
                    E.bullets.push({ x: u.x, y: u.y - 6, vx: Math.cos(a) * 620, vy: Math.sin(a) * 620,
                        r: 11, dmg, type: sk.type, from: u, life: 1.1, skill: true, knock: true });
                }
            } else if (sk.pattern === "beam") {
                const a = Math.atan2(ty - u.y, tx - u.x);
                const ex = u.x + Math.cos(a) * 900, ey = u.y + Math.sin(a) * 900;
                E.beams.push({ x1: u.x, y1: u.y - 6, x2: ex, y2: ey, t: .28, color: TYPE_COLOR[sk.type] });
                const tProj = Math.max(0, Math.min(1,
                    ((boss.x - u.x) * (ex - u.x) + (boss.y - u.y) * (ey - u.y)) / (900 * 900)));
                const px = u.x + (ex - u.x) * tProj, py = u.y + (ey - u.y) * tProj;
                if (Math.hypot(boss.x - px, boss.y - py) < boss.r + 26) {
                    damageBoss(dmg, sk.type, u);
                    if (sk.type === "ice") { boss.slowT = 3; boss.freeze = (boss.freeze || 0) + 1; if (boss.freeze >= 3) { boss.stunT = Math.max(boss.stunT, 1); boss.freeze = 0; floater(boss.x, boss.y - 110, "Frozen!", "#7FC8C8"); } }
                }
                for (const q of E.quakes) {
                ctx.globalAlpha = Math.min(1, q.t);
                ctx.strokeStyle = "#C49A5C"; ctx.lineWidth = 16;
                ctx.beginPath(); ctx.ellipse(q.x, q.y, q.r, q.r * .62, 0, 0, 7); ctx.stroke();
                ctx.strokeStyle = "#8A6A3B"; ctx.lineWidth = 5;
                ctx.beginPath(); ctx.ellipse(q.x, q.y, q.r, q.r * .62, 0, 0, 7); ctx.stroke();
                ctx.globalAlpha = 1;
            }
            // arena crowd bouncing along the rim
            for (let row = 0; row < 2; row++)
                for (let i = 0; i < 62; i++) {
                    const cx = 18 + i * 20.4 + (row ? 10 : 0);
                    const bounce = Math.abs(Math.sin(E.elapsed * 3.8 + i * 1.7 + row)) * 5;
                    const cy = row ? H - 16 + bounce : 18 - bounce;
                    ctx.fillStyle = ["#E8554E", "#FFC93C", "#6FAE4E", "#6390F0", "#F4A9C0", "#7B5EA7"][(i + row * 3) % 6];
                    ctx.beginPath(); ctx.arc(cx, cy, 6.5, 0, 7); ctx.fill();
                    ctx.fillStyle = "#F2C894";
                    ctx.beginPath(); ctx.arc(cx, cy - 6, 4, 0, 7); ctx.fill();
                }
            for (const hz of E.hazards) {
                if (hz.kind === "ring") {
                    ctx.globalAlpha = Math.min(1, hz.t);
                    ctx.strokeStyle = "#EE8130"; ctx.lineWidth = 26;
                    ctx.beginPath(); ctx.arc(hz.x, hz.y, hz.r, 0, 7); ctx.stroke();
                    ctx.strokeStyle = "#FFC93C"; ctx.lineWidth = 10;
                    ctx.beginPath(); ctx.arc(hz.x, hz.y, hz.r, 0, 7); ctx.stroke();
                    ctx.globalAlpha = 1;
                } else {
                    ctx.fillStyle = "rgba(238,129,48,.4)";
                    ctx.strokeStyle = "#EE8130"; ctx.lineWidth = 3;
                    ctx.beginPath(); ctx.ellipse(hz.x, hz.y, hz.r, hz.r * .62, 0, 0, 7);
                    ctx.fill(); ctx.stroke();
                }
            }
            for (const m of E.minions) {
                    const tm = Math.max(0, Math.min(1,
                        ((m.x - u.x) * (ex - u.x) + (m.y - u.y) * (ey - u.y)) / (900 * 900)));
                    if (Math.hypot(m.x - (u.x + (ex - u.x) * tm), m.y - (u.y + (ey - u.y) * tm)) < m.r + 22)
                        m.hp -= dmg;
                }
                E.minions = E.minions.filter((m) => m.hp > 0);
            } else if (sk.pattern === "chain") {
                if (distBoss < 460) {
                    E.bolts.push({ x1: u.x, y1: u.y - 10, x2: boss.x, y2: boss.y, t: .22 });
                    damageBoss(dmg, sk.type, u);
                    boss.stunT = Math.max(boss.stunT, .5);
                    for (const m of E.minions)
                        if (Math.hypot(m.x - boss.x, m.y - boss.y) < 190) {
                            E.bolts.push({ x1: boss.x, y1: boss.y, x2: m.x, y2: m.y, t: .22 });
                            m.hp -= dmg * .7;
                        }
                    E.minions = E.minions.filter((m) => m.hp > 0);
                } else floater(u.x, u.y - 70, "Out of range", "#5A6B8C");
            } else if (sk.pattern === "orb") {
                const a = Math.atan2(ty - u.y, tx - u.x);
                const orb = { x: u.x, y: u.y - 6, vx: Math.cos(a) * 330, vy: Math.sin(a) * 330,
                    r: 20, dmg, type: sk.type, from: u, life: 2.2, skill: true, explode: 120, shadowBall: sk.name === "Shadow Ball", age: 0 };
                E.bullets.push(orb);
                u.shadowOrb = orb;
            } else if (sk.pattern === "dashstrike") {
                const a = Math.atan2(ty - u.y, tx - u.x);
                u.x += Math.cos(a) * 190;
                u.y += Math.sin(a) * 190;
                clampToArena(u, 18);
                u.invuln = Math.max(u.invuln, .35);
                E.rings.push({ x: u.x, y: u.y, r: 16, t: .3, color: TYPE_COLOR[sk.type] });
                if (Math.hypot(boss.x - u.x, boss.y - u.y) < boss.r + 95) {
                    damageBoss(dmg, sk.type, u);
                    u.dashCd = Math.min(u.dashCd, 1.25);
                }
                for (const m of E.minions)
                    if (Math.hypot(m.x - u.x, m.y - u.y) < 120) m.hp -= dmg;
                E.minions = E.minions.filter((m) => m.hp > 0);
            } else if (sk.name === "Body Slam") {
                E.slams.push({ u, x: tx, y: ty, t: .55, dmg, type: sk.type });
                E.rings.push({ x: tx, y: ty, r: 14, t: .55, color: "#A8A77A", maxR: 150 });
            } else if (sk.name === "Earthquake") {
                E.quakes.push({ x: u.x, y: u.y, r: 40, t: 1.6, dmg, type: sk.type, from: u, hitBoss: false, hit: new Set() });
                E.shake = Math.max(E.shake, 8);
            } else if (sk.pattern === "nova") {
                const radius = 175;
                E.rings.push({ x: u.x, y: u.y, r: 20, t: .45, color: TYPE_COLOR[sk.type], maxR: radius });
                if (distBoss < radius + boss.r) {
                    damageBoss(dmg, sk.type, u);
                    if (sk.name === "Psychic") {
                        boss.slowT = 3;
                        boss.x += (u.x - boss.x) * .18; boss.y += (u.y - boss.y) * .18;
                    }
                    if (sk.name === "Discharge")
                        for (const m of E.minions)
                            E.bolts.push({ x1: u.x, y1: u.y - 10, x2: m.x, y2: m.y, t: .2 });
                }
                for (const m of E.minions)
                    if (Math.hypot(m.x - u.x, m.y - u.y) < radius) m.hp -= dmg;
                E.minions = E.minions.filter((m) => m.hp > 0);
            } else if (sk.pattern === "kamehameha") {
                // Hydro Pump: charge briefly, then a sustained beam that
                // follows the aim for 0.9s, ticking damage.
                E.kame.push({ u, angle: Math.atan2(ty - u.y, tx - u.x),
                    t: sk.name === "Solar Beam" ? 1.6 : 1.25, charge: sk.name === "Solar Beam" ? .65 : .35, tick: 0, fxT: 0, dmg: dmg / 4, type: sk.type });
            } else if (sk.pattern === "skybolt") {
                // Thunder: mark the target point, lightning strikes from the sky
                E.strikes.push({ x: tx, y: ty, t: .45, dmg, from: u });
                E.rings.push({ x: tx, y: ty, r: 12, t: .45, color: "#FFD93C", maxR: 105 });
            } else if (sk.pattern === "heal") {
                for (const t of sk.name === "Rest" ? [u] : [E.player, ...E.allies])
                    if (t.alive) {
                        t.hp = Math.min(t.maxHp, t.hp + t.maxHp * .3);
                        t.shieldT = 3;
                        floater(t.x, t.y - 52, "+HP", "#6FAE4E");
                        E.rings.push({ x: t.x, y: t.y, r: 14, t: .4, color: "#8FD07A" });
                    }
            }
        }
        function tryDash(u) {
            if (!E.running || !u || !u.alive || u.dashCd > 0) return;
            u.dashCd = 2.5; u.dashT = .18; u.invuln = Math.max(u.invuln, .25);
        }
        function endGame(win) {
            if (E.over) return;
            if (win) {
                E.banner = { text: "K.O.!", color: "#E8554E", t: 2.2 };
                for (let i = 0; i < 90; i++) E.particles.push({
                    x: E.boss.x + (Math.random() - .5) * 260, y: E.boss.y - Math.random() * 160,
                    vx: (Math.random() - .5) * 320, vy: -Math.random() * 320,
                    r: 4.5, t: 1.4, color: ["#E8554E", "#FFC93C", "#6FAE4E", "#6390F0", "#EE8130"][i % 5] });
            }
            E.over = true; E.running = false;
            if (win && !E.revealed) {
                // victory without naming the boss: hint + silhouette, keep guessing
                E.postGuess = true; setPostGuess(true);
                const typeHint = BOSS.types.length > 1
                    ? `one of its types is ${BOSS.types[0].toUpperCase()}`
                    : `it is a single-type ${BOSS.types[0].toUpperCase()} Pokémon`;
                setMsg(`VICTORY in ${E.elapsed.toFixed(0)}s! The boss is down but still unknown — ` +
                    `it is from Generation ${BOSS.gen}, and ${typeHint}. ` +
                    `Use everything you scouted and guess who it was!`);
                setGuessOpen(true);
            } else {
                setPlaying(false); setGuessOpen(false);
                setMsg(win
                    ? `VICTORY! Boss down in ${E.elapsed.toFixed(0)}s, ${E.wrongGuesses} wrong guess(es). Pick a Pokémon to play again.`
                    : "DEFEAT! Your whole team fainted. Pick a Pokémon to try a different team.");
            }
        }
        function damageBoss(amount, type, from) {
            const eff = EFF_VS_BOSS[type] ?? 1;
            if (!(type in E.knownEff)) {
                E.knownEff[type] = eff; setKnown({ ...E.knownEff });
                floater(E.boss.x, E.boss.y - 84,
                    eff === 0 ? "No effect!" : eff >= 2 ? "Super effective!" : eff < 1 ? "Not very effective..." : "",
                    "#B33730");
            }
            const dealt = amount * eff * (1 - E.shield) * E.dmgBonus;
            E.boss.hp -= dealt;
            E.bossFlash = .12;
            E.rings.push({ x: E.boss.x, y: E.boss.y, r: 18, t: .32, color: TYPE_COLOR[type] });
            if (eff >= 2) E.banner = { text: "Super effective!", color: "#E8554E", t: .9 };
            else if (eff === 0) E.banner = { text: "No effect...", color: "#5A6B8C", t: .9 };
            else if (eff < 1) E.banner = { text: "Not very effective", color: "#8A94AD", t: .7 };
            if (dealt >= 1) floater(E.boss.x + (Math.random() * 70 - 35), E.boss.y - 70,
                Math.round(dealt), eff >= 2 ? "#E8554E" : "#2B3A55");
            if (E.boss.phase === 1 && E.boss.hp < E.boss.maxHp * .5) {
                E.boss.phase = 2; E.boss.mega = true;
                E.banner = { text: "Mega Evolution!", color: "#7B5EA7", t: 1.6 };
                E.shake = Math.max(E.shake, 9);
                setMsg("The boss Mega Evolved — phase 2! Faster, harder attacks.");
            }
            if (E.boss.hp <= 0) endGame(true);
        }
        function damageUnit(u, amount) {
            if (!u.alive || u.invuln > 0 || E.over) return;
            if (u.shieldT > 0) amount *= .45;
            u.hp -= amount;
            floater(u.x, u.y - 40, "-" + Math.round(amount), "#B33730");
            if (u.hp <= 0) {
                u.alive = false; u.reviveT = 10;
                setMsg(u.isPlayer
                    ? "You fainted! A living teammate will revive you in 10 seconds."
                    : `${u.name} fainted, reviving in 10 seconds.`);
                if (!E.player.alive && E.allies.every((a) => !a.alive)) endGame(false);
            }
        }

        E.guessBoss = (raw) => {
            if (!E.running && !E.postGuess) return;
            const now = performance.now() / 1000;
            if (E.revealed) { setMsg("The boss is already revealed!"); return; }
            if (now < E.guessCooldownUntil) {
                setMsg(`Wait ${Math.ceil(E.guessCooldownUntil - now)}s before guessing again.`); return;
            }
            const val = (raw || "").trim().toLowerCase().replace(/[^a-z]/g, "");
            if (!val) { setMsg("Type the Pokémon name you guess first."); return; }
            if (val === BOSS.name) {
                E.revealed = true; E.shield = 0; E.dmgBonus = 1.3;
                if (E.postGuess) {
                    E.postGuess = false; setPostGuess(false); setPlaying(false); setGuessOpen(false);
                    setMsg(`CORRECT! It was ${BOSS.label} all along! Pick a Pokémon to play again.`);
                } else
                    setMsg(`CORRECT! The boss is ${BOSS.label}! Shield broken, your team deals +30% damage!`);
                floater(E.boss.x, E.boss.y - 110, BOSS.label.toUpperCase() + "!", "#E8930C");
            } else if (E.postGuess) {
                E.wrongGuesses++;
                if (E.wrongGuesses >= 5) {
                    E.revealed = true; E.postGuess = false; setPostGuess(false);
                    setPlaying(false); setGuessOpen(false);
                    setMsg(`5 wrong guesses — it was ${BOSS.label}. Pick a Pokémon to play again.`);
                } else
                    setMsg(`Wrong (${E.wrongGuesses}/5). Think about its moves and the types you scouted, then guess again.`);
            } else {
                E.wrongGuesses++; E.guessCooldownUntil = now + 20; E.boss.enrageT = 20;
                E.telegraphs.push({ x: E.boss.x, y: E.boss.y, r: 190, t: 1, dmg: 34 });
                if (E.wrongGuesses >= 5) {
                    E.revealed = true; E.shield = .35;
                    setMsg(`5 wrong guesses! The boss reveals itself as ${BOSS.label}, but you lose the reward — its shield only half-breaks.`);
                } else {
                    setMsg(`Wrong (${E.wrongGuesses}/5)! The boss rages with an area attack. Wait 20s to guess again.`);
                }
            }
        };

        function moveUnit(u, dx, dy, dt) {
            const len = Math.hypot(dx, dy) || 1;
            const sp = u.speed * (u.dashT > 0 ? 3.2 : 1);
            u.x += dx / len * sp * dt;
            u.y += dy / len * sp * dt;
            clampToArena(u, 18);
            if (dx) u.face = dx > 0 ? 1 : -1;
        }

        function update(dt) {
            E.elapsed += dt;
            const team = [E.player, ...E.allies];
            const boss = E.boss;
            if (E.player.alive) {
                const dx = (E.keys.d || E.keys.arrowright ? 1 : 0) - (E.keys.a || E.keys.arrowleft ? 1 : 0);
                const dy = (E.keys.s || E.keys.arrowdown ? 1 : 0) - (E.keys.w || E.keys.arrowup ? 1 : 0);
                if (dx || dy) moveUnit(E.player, dx, dy, dt);
                E.player.face = E.mouse.x >= E.player.x ? 1 : -1;
                E.player.dirY = E.mouse.y < E.player.y - 30 ? -1 : 1;
                E.player.fireCd -= dt;
                if (E.mouse.down && E.player.fireCd <= 0) {
                    shoot(E.player, E.mouse.x, E.mouse.y); E.player.fireCd = .45;
                }
            }
            for (const a of E.allies) {
                if (!a.alive) continue;
                a.aiT -= dt;
                const danger = E.telegraphs.find((t) => Math.hypot(a.x - t.x, a.y - t.y) < t.r + 30);
                if (danger) {
                    moveUnit(a, a.x - danger.x, a.y - danger.y, dt);
                    if (Math.random() < dt * 2) tryDash(a);
                } else {
                    if (a.aiT <= 0) {
                        a.aiT = 1.6 + Math.random() * 1.6;
                        const ang = Math.random() * Math.PI * 2, dist = 250 + Math.random() * 90;
                        a.tx = Math.max(50, Math.min(W - 50, boss.x + Math.cos(ang) * dist));
                        a.ty = Math.max(110, Math.min(H - 50, boss.y + Math.sin(ang) * dist * .7));
                    }
                    if (Math.hypot(a.tx - a.x, a.ty - a.y) > 14) moveUnit(a, a.tx - a.x, a.ty - a.y, dt);
                }
                a.face = boss.x >= a.x ? 1 : -1;
                a.dirY = boss.y < a.y - 30 ? -1 : 1;
                a.fireCd -= dt;
                if (a.fireCd <= 0) {
                    shoot(a, boss.x + (Math.random() * 50 - 25), boss.y + (Math.random() * 40 - 20));
                    a.fireCd = .85;
                }
                if (a.qCd <= 0 && Math.random() < dt * .14) useQ(a, boss.x, boss.y, 1);
                if (a.eCd <= 0 && Math.random() < dt * .1) useQ(a, boss.x, boss.y, 2);
            }
            for (const u of team) {
                u.qCd -= dt; u.eCd -= dt; u.dashCd -= dt; u.dashT -= dt; u.invuln -= dt; u.atkT -= dt; u.shieldT -= dt;
                if (!u.alive) {
                    u.reviveT -= dt;
                    if (u.reviveT <= 0 && team.some((t) => t.alive)) {
                        u.alive = true; u.hp = u.maxHp * .5; u.invuln = 1.5;
                        setMsg(`${u.name} is back up!`);
                    }
                }
            }
            boss.moveT -= dt;
            if (boss.moveT <= 0) {
                boss.moveT = 2.6;
                boss.tx = 180 + Math.random() * (W - 360);
                boss.ty = 130 + Math.random() * 190;
            }
            const bd = Math.hypot(boss.tx - boss.x, boss.ty - boss.y);
            if (bd > 6 && boss.stunT <= 0) { const bs = 94 * (boss.slowT > 0 ? .45 : 1); boss.x += (boss.tx - boss.x) / bd * bs * dt; boss.y += (boss.ty - boss.y) / bd * bs * dt; }
            clampToArena(boss, 46);
            boss.enrageT -= dt; boss.stunT -= dt; boss.slowT -= dt;
            if (boss.stunT <= 0) boss.atkT -= dt * (boss.phase === 2 ? 1.25 : 1) * (boss.slowT > 0 ? .55 : 1);
            // Charizard signature moves, rotating
            if (boss.cast) {
                const c = boss.cast;
                c.t -= dt;
                if (c.kind === "flamethrower") {
                    const target = c.target.alive ? c.target : E.player;
                    const want = Math.atan2(target.y - boss.y, target.x - boss.x);
                    let diff = want - c.angle;
                    while (diff > Math.PI) diff -= Math.PI * 2;
                    while (diff < -Math.PI) diff += Math.PI * 2;
                    c.angle += Math.max(-.85 * dt, Math.min(.85 * dt, diff));
                    c.tick -= dt;
                    if (c.tick <= 0) {
                        c.tick = .07;
                        const spread = (Math.random() - .5) * .22;
                        E.enemyBullets.push({ x: boss.x + Math.cos(c.angle) * 56,
                            y: boss.y + Math.sin(c.angle) * 56,
                            vx: Math.cos(c.angle + spread) * 430,
                            vy: Math.sin(c.angle + spread) * 430,
                            r: 13, dmg: 13, life: 1.15 });
                    }
                } else if (c.kind === "dragonclaw") {
                    boss.x += c.vx * dt; boss.y += c.vy * dt;
                    clampToArena(boss, 46);
                    for (const u of team)
                        if (u.alive && !c.hit.has(u) && Math.hypot(u.x - boss.x, u.y - boss.y) < boss.r + 34) {
                            c.hit.add(u);
                            damageUnit(u, 36 * E.difficulty);
                            E.slashes.push({ x: u.x, y: u.y, t: .3, angle: Math.atan2(c.vy, c.vx) });
                        }
                }
                if (c.t <= 0) boss.cast = null;
            } else if (boss.atkT <= 0 && boss.stunT <= 0) {
                boss.atkT = boss.phase === 2 ? 2.0 : 2.4;
                const alive = team.filter((u) => u.alive);
                const target = alive[Math.floor(Math.random() * alive.length)];
                const rotation = boss.phase === 2
                    ? ["flamethrower", "firespin", "dragonclaw", "blastburn", "airslash"]
                    : ["flamethrower", "firespin", "dragonclaw", "airslash"];
                const move = rotation[boss.atkIndex % rotation.length];
                boss.atkIndex++;
                const names = { flamethrower: "Flamethrower!", firespin: "Fire Spin!",
                    dragonclaw: "Dragon Claw!", blastburn: "Blast Burn!", airslash: "Air Slash!" };
                E.banner = { text: names[move], color: "#EE8130", t: 1.15 };
                if (move === "flamethrower" && target) {
                    boss.cast = { kind: move, t: 1.5, tick: 0,
                        angle: Math.atan2(target.y - boss.y, target.x - boss.x), target };
                } else if (move === "firespin") {
                    E.hazards.push({ kind: "ring", x: boss.x, y: boss.y, r: 70, t: 2.6, hit: new Set() });
                } else if (move === "dragonclaw" && target) {
                    const a = Math.atan2(target.y - boss.y, target.x - boss.x);
                    boss.cast = { kind: move, t: .62, vx: Math.cos(a) * 560, vy: Math.sin(a) * 560, hit: new Set() };
                    E.slashes.push({ x: boss.x, y: boss.y, t: .35, angle: a });
                } else if (move === "blastburn" && target) {
                    E.telegraphs.push({ x: target.x, y: target.y, r: 150, t: 1.0, dmg: 52, pool: true });
                } else if (move === "airslash" && target) {
                    const base = Math.atan2(target.y - boss.y, target.x - boss.x);
                    for (let i = -2; i <= 2; i++) {
                        const a = base + i * .17;
                        E.enemyBullets.push({ x: boss.x + Math.cos(a) * 60,
                            y: boss.y + Math.sin(a) * 60,
                            vx: Math.cos(a) * 520, vy: Math.sin(a) * 520,
                            r: 15, dmg: 20, life: 1.6, wind: true });
                    }
                }
            }
            for (const hz of E.hazards) {
                hz.t -= dt;
                if (hz.kind === "ring") {
                    hz.r += 118 * dt;
                    for (const u of team) {
                        if (!u.alive || hz.hit.has(u)) continue;
                        if (Math.abs(Math.hypot(u.x - hz.x, u.y - hz.y) - hz.r) < 30) {
                            hz.hit.add(u);
                            damageUnit(u, 28 * E.difficulty);
                        }
                    }
                } else if (hz.kind === "pool") {
                    hz.tick = (hz.tick || 0) - dt;
                    if (hz.tick <= 0) {
                        hz.tick = .5;
                        for (const u of team)
                            if (u.alive && Math.hypot(u.x - hz.x, u.y - hz.y) < hz.r)
                                damageUnit(u, 9 * E.difficulty);
                    }
                    if (Math.random() < dt * 22)
                        E.particles.push({ x: hz.x + (Math.random() - .5) * hz.r * 1.5,
                            y: hz.y + (Math.random() - .5) * hz.r * .8,
                            vx: 0, vy: -70, r: 5, t: .5, color: "#EE8130" });
                }
            }
            E.hazards = E.hazards.filter((hz) => hz.t > 0);
            for (const sl of E.slashes) sl.t -= dt;
            E.slashes = E.slashes.filter((sl) => sl.t > 0);
            for (const t of E.telegraphs) {
                t.t -= dt;
                if (t.t <= 0 && !t.done) {
                    t.done = true; E.shake = Math.max(E.shake, 7);
                    for (const u of team)
                        if (Math.hypot(u.x - t.x, u.y - t.y) < t.r)
                            damageUnit(u, t.dmg * E.difficulty * (boss.enrageT > 0 ? 1.1 : 1));
                    floater(t.x, t.y, "BOOM", "#E8554E");
                    if (t.pool) E.hazards.push({ kind: "pool", x: t.x, y: t.y, r: t.r * .8, t: 4 });
                }
            }
            E.telegraphs = E.telegraphs.filter((t) => !t.done);
            for (const m of E.minions) {
                const alive = team.filter((u) => u.alive);
                if (!alive.length) break;
                const t = alive.slice().sort((a, b) =>
                    Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y))[0];
                const d = Math.hypot(t.x - m.x, t.y - m.y);
                if (d > 130) { m.x += (t.x - m.x) / d * m.speed * dt; m.y += (t.y - m.y) / d * m.speed * dt; }
                clampToArena(m, 14);
                m.fireCd -= dt;
                if (m.fireCd <= 0 && d < 330) {
                    m.fireCd = 1.7;
                    const a = Math.atan2(t.y - m.y, t.x - m.x);
                    E.enemyBullets.push({ x: m.x, y: m.y, vx: Math.cos(a) * 260,
                        vy: Math.sin(a) * 260, r: 8, dmg: 12, life: 2 });
                }
            }
            for (const b of E.bullets) {
                if (b.homing) {
                    const t = Math.hypot(boss.x - b.x, boss.y - b.y) < 520
                        ? boss : E.minions[0];
                    if (t) {
                        const cur = Math.atan2(b.vy, b.vx);
                        let diff = Math.atan2(t.y - b.y, t.x - b.x) - cur;
                        while (diff > Math.PI) diff -= Math.PI * 2;
                        while (diff < -Math.PI) diff += Math.PI * 2;
                        const na = cur + Math.max(-b.homing * dt, Math.min(b.homing * dt, diff));
                        const sp = Math.hypot(b.vx, b.vy);
                        b.vx = Math.cos(na) * sp; b.vy = Math.sin(na) * sp;
                    }
                }
                if (b.boomerang && b.life < .75 && b.from && b.from.alive) {
                    const a = Math.atan2(b.from.y - b.y, b.from.x - b.x);
                    b.vx += Math.cos(a) * 1500 * dt; b.vy += Math.sin(a) * 1500 * dt;
                }
                b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; b.age = (b.age || 0) + dt;
                if (b.arc && b.life <= 0 && !b.landed) {
                    b.landed = true;
                    E.rings.push({ x: b.x, y: b.y, r: 12, t: .3,
                        color: TYPE_COLOR[b.type], maxR: b.explode || 46 });
                    if (Math.hypot(boss.x - b.x, boss.y - b.y) < (b.explode || 46) + boss.r)
                        damageBoss(b.dmg, b.type, b.from);
                    if (b.split)
                        for (let i = 0; i < 3; i++) {
                            const a = Math.random() * Math.PI * 2;
                            E.bullets.push({ x: b.x, y: b.y, vx: Math.cos(a) * 260,
                                vy: Math.sin(a) * 260, r: 5, dmg: b.dmg * .45,
                                type: b.type, from: b.from, life: .4 });
                        }
                }
                if (Math.hypot(b.x - boss.x, b.y - boss.y) < boss.r) {
                    damageBoss(b.dmg, b.type, b.from); b.life = 0;
                    if (b.slowHit) boss.slowT = Math.max(boss.slowT, .8);
                    if (b.freezeHit) {
                        boss.freeze = (boss.freeze || 0) + 1;
                        if (boss.freeze >= 3) {
                            boss.stunT = Math.max(boss.stunT, 1); boss.freeze = 0;
                            floater(boss.x, boss.y - 110, "Frozen!", "#7FC8C8");
                        }
                    }
                    if (b.explode) {
                        E.rings.push({ x: b.x, y: b.y, r: 20, t: .4, color: TYPE_COLOR[b.type], maxR: b.explode });
                        E.shake = Math.max(E.shake, 6);
                        for (const m of E.minions)
                            if (Math.hypot(m.x - b.x, m.y - b.y) < b.explode) m.hp -= b.dmg * .8;
                        E.minions = E.minions.filter((m) => m.hp > 0);
                    }
                    for (let i = 0; i < 6; i++) {
                        const a = Math.random() * 7;
                        E.particles.push({ x: b.x, y: b.y, vx: Math.cos(a) * 170,
                            vy: Math.sin(a) * 170, r: 4, t: .3, color: TYPE_COLOR[b.type] });
                    }
                    if (b.from && b.from.isPlayer) E.shake = Math.max(E.shake, 2.2);
                }
                for (const m of E.minions)
                    if (b.life > 0 && Math.hypot(b.x - m.x, b.y - m.y) < m.r) {
                        m.hp -= b.dmg; b.life = 0;
                        if (b.knock) { m.x += b.vx * .14; m.y += b.vy * .14; }
                        if (b.slowHit) m.speed = Math.min(m.speed, 55);
                        if (m.hp <= 0) floater(m.x, m.y - 30, "KO", "#6FAE4E");
                    }
            }
            for (const b of E.bullets)
                if (b.sheetOrb === "psychic" && b.life <= 0 && !b.exploded) {
                    b.exploded = true;
                    playFx("psychic", b.x, b.y, 170, 170, .32,
                        { center: true, frameFrom: 7, frameTo: 7 });
                }
            for (const b of E.bullets)
                if (b.shadowBall && b.life <= 0 && !b.exploded) {
                    b.exploded = true;
                    playFx("shadowBall", b.x, b.y, 190, 190, .34,
                        { center: true, frameFrom: 7, frameTo: 7 });
                    E.rings.push({ x: b.x, y: b.y, r: 18, t: .4, color: "#735797", maxR: 120 });
                }
            E.bullets = E.bullets.filter((b) => b.life > 0);
            E.minions = E.minions.filter((m) => m.hp > 0);
            for (const b of E.enemyBullets) {
                b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
                for (const u of team)
                    if (b.life > 0 && u.alive && Math.hypot(b.x - u.x, b.y - u.y) < u.r) {
                        damageUnit(u, b.dmg * E.difficulty * (boss.enrageT > 0 ? 1.1 : 1));
                        b.life = 0;
                    }
            }
            E.enemyBullets = E.enemyBullets.filter((b) => b.life > 0);
            for (const pt of E.particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.t -= dt; }
            E.particles = E.particles.filter((pt) => pt.t > 0);
            E.shake = Math.max(0, E.shake - dt * 26);
            E.bossFlash = Math.max(0, E.bossFlash - dt);
            for (const r of E.rings) { r.r += 260 * dt; r.t -= dt; }
            E.rings = E.rings.filter((r) => r.t > 0);
            if (E.banner) { E.banner.t -= dt; if (E.banner.t <= 0) E.banner = null; }
            for (const b of E.beams) b.t -= dt;
            E.beams = E.beams.filter((b) => b.t > 0);
            for (const b of E.bolts) b.t -= dt;
            for (const st of E.strikes) {
                st.t -= dt;
                if (st.t <= 0 && !st.done) {
                    st.done = true;
                    playFx("thunder", st.x, st.y + 14, 250, 434, .5, { anchorBottom: true });
                    E.rings.push({ x: st.x, y: st.y, r: 16, t: .4, color: "#FFD93C", maxR: 120 });
                    E.shake = Math.max(E.shake, 6);
                    for (let i = 0; i < 14; i++) E.particles.push({
                        x: st.x + (Math.random() - .5) * 90, y: st.y + (Math.random() - .5) * 40,
                        vx: (Math.random() - .5) * 260, vy: -Math.random() * 220,
                        r: 4, t: .45, color: "#FFD93C" });
                    if (Math.hypot(boss.x - st.x, boss.y - st.y) < 125) {
                        damageBoss(st.dmg, "electric", st.from);
                        boss.stunT = Math.max(boss.stunT, .8);
                    }
                    for (const m of E.minions)
                        if (Math.hypot(m.x - st.x, m.y - st.y) < 125) m.hp -= st.dmg;
                    E.minions = E.minions.filter((m) => m.hp > 0);
                }
            }
            E.strikes = E.strikes.filter((st) => !st.done);
            for (const k of E.kame) {
                k.t -= dt;
                const aimX = k.u.isPlayer ? E.mouse.x : boss.x;
                const aimY = k.u.isPlayer ? E.mouse.y : boss.y;
                if (k.charge > 0) {
                    k.charge -= dt;
                    k.angle = Math.atan2(aimY - k.u.y, aimX - k.u.x);
                    E.particles.push({ x: k.u.x + Math.cos(k.angle) * 34 + (Math.random() - .5) * 30,
                        y: k.u.y - 10 + Math.sin(k.angle) * 34 + (Math.random() - .5) * 30,
                        vx: -Math.cos(k.angle) * 60, vy: -Math.sin(k.angle) * 60,
                        r: 4.5, t: .3, color: "#7EC8E3" });
                } else {
                    const want = Math.atan2(aimY - k.u.y, aimX - k.u.x);
                    let diff = want - k.angle;
                    while (diff > Math.PI) diff -= Math.PI * 2;
                    while (diff < -Math.PI) diff += Math.PI * 2;
                    k.angle += Math.max(-1.5 * dt, Math.min(1.5 * dt, diff));
                    k.fxT -= dt;
                    if (k.fxT <= 0) {
                        k.fxT = .3;
                        playFx(k.type === "grass" ? "solar" : "hydro", k.u.x + Math.cos(k.angle) * 30, k.u.y - 10,
                            640, 168, .32, { angle: k.angle });
                    }
                    k.tick -= dt;
                    if (k.tick <= 0) {
                        k.tick = .22;
                        const ex = k.u.x + Math.cos(k.angle) * 640;
                        const ey = k.u.y - 10 + Math.sin(k.angle) * 640;
                        const tProj = Math.max(0, Math.min(1,
                            ((boss.x - k.u.x) * (ex - k.u.x) + (boss.y - k.u.y) * (ey - k.u.y)) / (640 * 640)));
                        if (Math.hypot(boss.x - (k.u.x + (ex - k.u.x) * tProj),
                                       boss.y - (k.u.y + (ey - k.u.y) * tProj)) < boss.r + 44)
                            damageBoss(k.dmg, k.type, k.u);
                        for (const m of E.minions) {
                            const tm = Math.max(0, Math.min(1,
                                ((m.x - k.u.x) * (ex - k.u.x) + (m.y - k.u.y) * (ey - k.u.y)) / (640 * 640)));
                            if (Math.hypot(m.x - (k.u.x + (ex - k.u.x) * tm),
                                           m.y - (k.u.y + (ey - k.u.y) * tm)) < m.r + 40)
                                m.hp -= k.dmg;
                        }
                        E.minions = E.minions.filter((m) => m.hp > 0);
                    }
                    E.shake = Math.max(E.shake, 2.4);
                }
            }
            E.kame = E.kame.filter((k) => k.t > 0 && k.u.alive);
            for (const sl of E.slams) {
                sl.t -= dt;
                if (sl.t <= 0 && !sl.done) {
                    sl.done = true;
                    sl.u.x = sl.x; sl.u.y = sl.y; clampToArena(sl.u, 18);
                    E.shake = Math.max(E.shake, 8);
                    E.rings.push({ x: sl.x, y: sl.y, r: 20, t: .45, color: "#A8A77A", maxR: 165 });
                    if (Math.hypot(boss.x - sl.x, boss.y - sl.y) < 165 + boss.r) {
                        damageBoss(sl.dmg, sl.type, sl.u);
                        boss.stunT = Math.max(boss.stunT, 1.2);
                    }
                    for (const m of E.minions)
                        if (Math.hypot(m.x - sl.x, m.y - sl.y) < 165) m.hp -= sl.dmg;
                    E.minions = E.minions.filter((m) => m.hp > 0);
                }
            }
            E.slams = E.slams.filter((sl) => !sl.done);
            for (const q of E.quakes) {
                q.t -= dt; q.r += 330 * dt;
                if (!q.hitBoss && Math.abs(Math.hypot(boss.x - q.x, boss.y - q.y) - q.r) < 60) {
                    q.hitBoss = true; damageBoss(q.dmg, q.type, q.from);
                }
                for (const m of E.minions)
                    if (!q.hit.has(m) && Math.abs(Math.hypot(m.x - q.x, m.y - q.y) - q.r) < 44) {
                        q.hit.add(m); m.hp -= q.dmg;
                        floater(m.x, m.y - 34, "Launched!", "#C49A5C");
                    }
                E.minions = E.minions.filter((m) => m.hp > 0);
            }
            E.quakes = E.quakes.filter((q) => q.t > 0);
            for (const c of E.casts) {
                c.t -= dt;
                if (c.t <= 0 && c.shots > 0 && c.u.alive) {
                    c.shots--; c.t = c.gap;
                    const aimX = c.u.isPlayer ? E.mouse.x : boss.x;
                    const aimY = c.u.isPlayer ? E.mouse.y : boss.y;
                    const a = Math.atan2(aimY - c.u.y, aimX - c.u.x);
                    if (c.kind === "psychic")
                        E.bullets.push({ x: c.u.x + Math.cos(a) * 36, y: c.u.y - 30 + Math.sin(a) * 36,
                            vx: Math.cos(a) * 640, vy: Math.sin(a) * 640, r: 17,
                            dmg: c.dmg, type: c.type, from: c.u, life: 1.6, skill: true,
                            homing: 1.6, sheetOrb: "psychic", age: 0 });
                    else
                        E.bullets.push({ x: c.u.x + Math.cos(a) * 36, y: c.u.y - 10 + Math.sin(a) * 36,
                            vx: Math.cos(a) * 940, vy: Math.sin(a) * 940, r: 14,
                            dmg: c.dmg, type: c.type, from: c.u, life: 1.1, skill: true,
                            slowHit: true, freezeHit: true, sheetOrb: "iceBeam", age: 0 });
                }
            }
            E.casts = E.casts.filter((c) => c.shots > 0);
            for (const f of E.fx) f.t += dt;
            E.fx = E.fx.filter((f) => f.t < f.dur + (f.delay || 0));
            E.bolts = E.bolts.filter((b) => b.t > 0);
            for (const f of E.floaters) { f.y -= 34 * dt; f.t -= dt; }
            E.floaters = E.floaters.filter((f) => f.t > 0);
            if (E.elapsed > 300) endGame(false);
        }

        // Walkable dirt area of the arena artwork, as an ellipse in canvas
        // coordinates. Everything that moves gets clamped inside it.
        const ARENA = { cx: W / 2, cy: 336, rx: 566, ry: 224 };
        const arenaImg = new Image();
        arenaImg.src = "/boss-arena.png";
        // User-supplied effect spritesheets (8 frames each, one row)
        const FX_SHEETS = {
            elec: { img: new Image(), frames: 8, fw: 512, fh: 256 },
            thunder: { img: new Image(), frames: 8, fw: 256, fh: 444 },
            waterJet: { img: new Image(), frames: 8, fw: 256, fh: 128 },
            hydro: { img: new Image(), frames: 8, fw: 512, fh: 256 },
            solar: { img: new Image(), frames: 8, fw: 512, fh: 256 },
            shadowBall: { img: new Image(), frames: 8, fw: 256, fh: 256 },
            psychic: { img: new Image(), frames: 8, fw: 256, fh: 256 },
            iceBeam: { img: new Image(), frames: 8, fw: 256, fh: 256 },
        };
        FX_SHEETS.elec.img.src = "/effects/elec_attack.png";
        FX_SHEETS.thunder.img.src = "/effects/thunderbolt.png";
        FX_SHEETS.waterJet.img.src = "/effects/water_jet.png";
        FX_SHEETS.hydro.img.src = "/effects/hydro_pump.png";
        FX_SHEETS.solar.img.src = "/effects/solar_beam.png";
        FX_SHEETS.shadowBall.img.src = "/effects/shadow_ball.png";
        FX_SHEETS.psychic.img.src = "/effects/psychic.png";
        FX_SHEETS.iceBeam.img.src = "/effects/ice_beam_v2.png";
        function playFx(sheet, x, y, w, h, dur, opts = {}) {
            E.fx.push({ sheet, x, y, w, h, t: 0, dur, angle: opts.angle || 0,
                        anchorBottom: !!opts.anchorBottom, center: !!opts.center,
                        frameFrom: opts.frameFrom || 0, frameTo: opts.frameTo, delay: opts.delay || 0 });
        }
        function clampToArena(u, margin = 0) {
            const rx = ARENA.rx - margin, ry = ARENA.ry - margin;
            const dx = u.x - ARENA.cx, dy = u.y - ARENA.cy;
            const d = (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry);
            if (d > 1) {
                const k = 1 / Math.sqrt(d);
                u.x = ARENA.cx + dx * k;
                u.y = ARENA.cy + dy * k;
            }
        }
        const off = document.createElement("canvas");
        off.width = off.height = 160;
        function drawSprite(id, x, y, size, flip, silhouette, back) {
            const im = img(id, back && !silhouette);
            ctx.save(); ctx.translate(x, y); if (flip) ctx.scale(-1, 1);
            ctx.fillStyle = "rgba(43,58,85,.18)";
            ctx.beginPath(); ctx.ellipse(0, size * .42, size * .34, size * .12, 0, 0, 7); ctx.fill();
            if (im.complete && im.naturalWidth) {
                if (silhouette) {
                    const o = off.getContext("2d");
                    o.clearRect(0, 0, 160, 160);
                    o.globalCompositeOperation = "source-over";
                    o.drawImage(im, 0, 0, 160, 160);
                    o.globalCompositeOperation = "source-in";
                    o.fillStyle = "#232B3D"; o.fillRect(0, 0, 160, 160);
                    ctx.drawImage(off, -size / 2, -size / 2, size, size);
                } else ctx.drawImage(im, -size / 2, -size / 2, size, size);
            } else {
                ctx.fillStyle = "#B9C1D6";
                ctx.beginPath(); ctx.arc(0, 0, size / 3, 0, 7); ctx.fill();
            }
            ctx.restore();
        }
        function bar(x, y, w, h, frac, color) {
            ctx.fillStyle = "#FFFDF5"; ctx.strokeStyle = "#2B3A55"; ctx.lineWidth = 2;
            ctx.fillRect(x - w / 2, y, w, h); ctx.strokeRect(x - w / 2, y, w, h);
            ctx.fillStyle = color;
            ctx.fillRect(x - w / 2 + 1, y + 1, (w - 2) * Math.max(0, frac), h - 2);
        }
        // Each type gets its own projectile shape, drawn pointing along +x.
        function drawProjectile(b) {
            const a = Math.atan2(b.vy, b.vx);
            const s = b.skill ? 1.55 : 1;
            ctx.save();
            ctx.translate(b.x, b.y);
            ctx.rotate(a);
            ctx.scale(s, s);
            ctx.lineWidth = 2;
            ctx.strokeStyle = "#2B3A55";
            const c = TYPE_COLOR[b.type] || "#2B3A55";
            if (b.skill) { // skill glow ring
                ctx.globalAlpha = .35; ctx.fillStyle = c;
                ctx.beginPath(); ctx.arc(0, 0, 15, 0, 7); ctx.fill();
                ctx.globalAlpha = 1;
            }
            switch (b.type) {
                case "fire": // flame teardrop, tip forward
                    ctx.fillStyle = "#EE8130";
                    ctx.beginPath();
                    ctx.moveTo(13, 0); ctx.quadraticCurveTo(2, -9, -8, -4);
                    ctx.quadraticCurveTo(-13, 0, -8, 4); ctx.quadraticCurveTo(2, 9, 13, 0);
                    ctx.fill(); ctx.stroke();
                    ctx.fillStyle = "#FFC93C";
                    ctx.beginPath(); ctx.ellipse(1, 0, 6, 3.6, 0, 0, 7); ctx.fill();
                    break;
                case "water": // droplet
                    ctx.fillStyle = "#6390F0";
                    ctx.beginPath();
                    ctx.moveTo(12, 0); ctx.quadraticCurveTo(0, -8, -6, -3);
                    ctx.quadraticCurveTo(-11, 0, -6, 3); ctx.quadraticCurveTo(0, 8, 12, 0);
                    ctx.fill(); ctx.stroke();
                    ctx.fillStyle = "#CFE8F7";
                    ctx.beginPath(); ctx.ellipse(-2, -2, 3.4, 2, -.5, 0, 7); ctx.fill();
                    break;
                case "electric": // lightning bolt
                    ctx.fillStyle = "#FFD93C";
                    ctx.beginPath();
                    ctx.moveTo(12, -2); ctx.lineTo(1, -2); ctx.lineTo(5, -9);
                    ctx.lineTo(-9, 3); ctx.lineTo(-1, 3); ctx.lineTo(-5, 10);
                    ctx.lineTo(9, -1); ctx.closePath();
                    ctx.fill(); ctx.stroke();
                    break;
                case "grass": // leaf
                    ctx.fillStyle = "#6FAE4E";
                    ctx.beginPath();
                    ctx.moveTo(12, 0); ctx.quadraticCurveTo(0, -9, -11, 0);
                    ctx.quadraticCurveTo(0, 9, 12, 0);
                    ctx.fill(); ctx.stroke();
                    ctx.strokeStyle = "#3E6B2E"; ctx.lineWidth = 1.6;
                    ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(10, 0); ctx.stroke();
                    break;
                case "poison": // bubble
                    ctx.fillStyle = "rgba(163,62,161,.75)";
                    ctx.beginPath(); ctx.arc(0, 0, 8, 0, 7); ctx.fill(); ctx.stroke();
                    ctx.fillStyle = "#E7B7E6";
                    ctx.beginPath(); ctx.arc(-3, -3, 2.6, 0, 7); ctx.fill();
                    break;
                case "ghost": // wisp orb with tail
                    ctx.fillStyle = "#735797";
                    ctx.beginPath();
                    ctx.arc(3, 0, 7.5, 0, 7);
                    ctx.moveTo(-3, -5); ctx.quadraticCurveTo(-14, 0, -3, 5);
                    ctx.fill(); ctx.stroke();
                    ctx.fillStyle = "#D9CCF2";
                    ctx.beginPath(); ctx.arc(5, -2, 2.2, 0, 7); ctx.fill();
                    break;
                case "dragon": // violet comet
                    ctx.fillStyle = "#6F35FC";
                    ctx.beginPath();
                    ctx.moveTo(13, 0); ctx.quadraticCurveTo(0, -7, -13, -3);
                    ctx.quadraticCurveTo(-7, 0, -13, 3); ctx.quadraticCurveTo(0, 7, 13, 0);
                    ctx.fill(); ctx.stroke();
                    ctx.fillStyle = "#C9B3FF";
                    ctx.beginPath(); ctx.ellipse(4, 0, 4.6, 2.8, 0, 0, 7); ctx.fill();
                    break;
                case "psychic": // ring orb
                    ctx.fillStyle = "#F95587";
                    ctx.beginPath(); ctx.arc(0, 0, 7, 0, 7); ctx.fill(); ctx.stroke();
                    ctx.strokeStyle = "#F9A8C4"; ctx.lineWidth = 2.6;
                    ctx.beginPath(); ctx.ellipse(0, 0, 11, 4.4, -.4, 0, 7); ctx.stroke();
                    break;
                case "rock": case "ground": { // jagged stone
                    ctx.fillStyle = b.type === "rock" ? "#A1913B" : "#C49A5C";
                    ctx.beginPath();
                    const pts = [[10,0],[4,-7],[-5,-6],[-10,1],[-4,7],[5,6]];
                    ctx.moveTo(pts[0][0], pts[0][1]);
                    pts.slice(1).forEach(([x,y]) => ctx.lineTo(x,y));
                    ctx.closePath(); ctx.fill(); ctx.stroke();
                    break;
                }
                case "ice": // ice shard
                    ctx.fillStyle = "#BDEFF2";
                    ctx.beginPath();
                    ctx.moveTo(13, 0); ctx.lineTo(-4, -6); ctx.lineTo(-9, 0); ctx.lineTo(-4, 6);
                    ctx.closePath(); ctx.fill(); ctx.stroke();
                    break;
                case "flying": // wind crescent
                    ctx.strokeStyle = "#8E7CF0"; ctx.lineWidth = 4;
                    ctx.beginPath(); ctx.arc(-4, 0, 10, -1.1, 1.1); ctx.stroke();
                    ctx.strokeStyle = "#C9BFF7"; ctx.lineWidth = 2.4;
                    ctx.beginPath(); ctx.arc(-8, 0, 8, -1, 1); ctx.stroke();
                    break;
                case "dark": // dark crescent
                    ctx.fillStyle = "#3A2F28";
                    ctx.beginPath(); ctx.arc(0, 0, 8.5, 0, 7); ctx.fill(); ctx.stroke();
                    ctx.fillStyle = "#FFF6DE";
                    ctx.beginPath(); ctx.arc(4.5, -2.5, 6.5, 0, 7); ctx.fill();
                    break;
                case "steel": // metal shard
                    ctx.fillStyle = "#C7CCD9";
                    ctx.beginPath();
                    ctx.moveTo(13, 0); ctx.lineTo(0, -4); ctx.lineTo(-11, -2);
                    ctx.lineTo(-7, 0); ctx.lineTo(-11, 2); ctx.lineTo(0, 4);
                    ctx.closePath(); ctx.fill(); ctx.stroke();
                    break;
                case "fairy": // sparkle star
                    ctx.fillStyle = "#F2A7C3";
                    ctx.beginPath();
                    for (let i = 0; i < 8; i++) {
                        const ang = i * Math.PI / 4, rad = i % 2 ? 4 : 11;
                        const x = Math.cos(ang) * rad, y = Math.sin(ang) * rad;
                        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
                    }
                    ctx.closePath(); ctx.fill(); ctx.stroke();
                    break;
                case "bug": // needle
                    ctx.fillStyle = "#93A51A";
                    ctx.beginPath();
                    ctx.moveTo(13, 0); ctx.lineTo(-9, -3.4); ctx.lineTo(-5, 0); ctx.lineTo(-9, 3.4);
                    ctx.closePath(); ctx.fill(); ctx.stroke();
                    break;
                case "fighting": // energy fist orb
                    ctx.fillStyle = "#C22E28";
                    ctx.beginPath(); ctx.arc(0, 0, 8, 0, 7); ctx.fill(); ctx.stroke();
                    ctx.strokeStyle = "#F2B8B5"; ctx.lineWidth = 2.2;
                    ctx.beginPath(); ctx.moveTo(-6, -3); ctx.lineTo(6, -3);
                    ctx.moveTo(-6, 2); ctx.lineTo(6, 2); ctx.stroke();
                    break;
                default: // normal: plain energy bolt
                    ctx.fillStyle = "#EDE7D3";
                    ctx.beginPath(); ctx.ellipse(0, 0, 10, 5.4, 0, 0, 7); ctx.fill(); ctx.stroke();
            }
            ctx.restore();
        }
        function draw() {
            ctx.clearRect(0, 0, W, H);
            ctx.save();
            if (E.shake > 0) ctx.translate((Math.random() - .5) * E.shake, (Math.random() - .5) * E.shake);
            if (arenaImg.complete && arenaImg.naturalWidth) {
                ctx.drawImage(arenaImg, 0, 0, W, H);
            } else {
                ctx.strokeStyle = "#D9CFB4"; ctx.lineWidth = 3;
                ctx.beginPath(); ctx.ellipse(ARENA.cx, ARENA.cy, ARENA.rx, ARENA.ry, 0, 0, 7); ctx.stroke();
            }
            if (!E.player) {
                ctx.fillStyle = "#5A6B8C"; ctx.font = "900 26px Nunito, sans-serif"; ctx.textAlign = "center";
                ctx.fillText("Pick your Pokémon above to enter the arena", W / 2, H / 2);
                ctx.restore();
                return;
            }
            const boss = E.boss;
            for (const t of E.telegraphs) {
                ctx.fillStyle = "rgba(232,85,78,.28)"; ctx.strokeStyle = "#E8554E"; ctx.lineWidth = 3;
                ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, 7); ctx.fill(); ctx.stroke();
                ctx.fillStyle = "rgba(232,85,78,.5)";
                ctx.beginPath(); ctx.arc(t.x, t.y, t.r * (1 - t.t), 0, 7); ctx.fill();
            }
            for (const m of E.minions) {
                drawSprite(4, m.x, m.y + Math.sin(E.elapsed * 4 + m.x) * 2, 58, false, false, false);
                bar(m.x, m.y - 42, 52, 7, m.hp / m.maxHp, "#E8554E");
            }
            const bossBob = Math.sin(E.elapsed * 2.2) * 5;
            if (boss.mega) {
                const auraR = 118 + Math.sin(E.elapsed * 7.5) * 10;
                const grad = ctx.createRadialGradient(boss.x, boss.y - 20, 20, boss.x, boss.y - 20, auraR);
                grad.addColorStop(0, "rgba(90,50,160,.55)");
                grad.addColorStop(1, "rgba(90,50,160,0)");
                ctx.fillStyle = grad;
                ctx.beginPath(); ctx.arc(boss.x, boss.y - 20, auraR, 0, 7); ctx.fill();
            }
            if (E.postGuess && !E.revealed) {
                drawSprite(BOSS.id, boss.x, boss.y + bossBob, 190, false, true, false);
            } else if (E.revealed) {
                drawSprite(BOSS.id, boss.x, boss.y + bossBob, 190, false, false, false);
            } else {
                // mystery form: amorphous shadow blob, no species silhouette
                const bx = boss.x, by = boss.y + bossBob;
                const wob = Math.sin(E.elapsed * 3.1) * 7;
                ctx.fillStyle = "rgba(30,26,48,.28)";
                ctx.beginPath(); ctx.ellipse(bx, by + 74, 86, 20, 0, 0, 7); ctx.fill();
                const grad = ctx.createRadialGradient(bx, by - 26, 14, bx, by, 112);
                grad.addColorStop(0, "#3A3358");
                grad.addColorStop(.72, "#241F3D");
                grad.addColorStop(1, "rgba(36,31,61,0)");
                ctx.fillStyle = grad;
                // form morphs with HP: 100% smooth black circle ->
                // 75% angular -> low HP near-true silhouette
                const hpPct = Math.max(0, boss.hp / boss.maxHp);
                const morph = Math.max(0, Math.min(1, (1 - hpPct) / .75));
                const points = Math.round(28 - morph * 18); // 28 -> 10 sharp corners
                ctx.beginPath();
                for (let i = 0; i <= points; i++) {
                    const a = i / points * Math.PI * 2;
                    const spike = Math.sin(a * 5 + 1.3) * 30 * morph
                        + Math.sin(a * 3 + E.elapsed * 2.4) * (3 + morph * 9)
                        + wob * Math.cos(a * 2) * morph;
                    const rr = 88 + spike;
                    const px = bx + Math.cos(a) * rr;
                    const py = by - 8 + Math.sin(a) * rr * .94;
                    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
                }
                ctx.closePath(); ctx.fill();
                if (hpPct < .25) {
                    // true shape bleeds through as HP runs out
                    ctx.globalAlpha = (0.25 - hpPct) / .25 * .9;
                    drawSprite(BOSS.id, bx, by, 190, false, true, false);
                    ctx.globalAlpha = 1;
                }
                // drifting shadow wisps
                if (Math.random() < .45) E.particles.push({
                    x: bx + (Math.random() - .5) * 150, y: by + 46,
                    vx: (Math.random() - .5) * 36, vy: -64 - Math.random() * 50,
                    r: 6.5, t: .9, color: "#3A3358" });
                // glowing eyes only
                const blink = Math.sin(E.elapsed * 1.7) > .96 ? .15 : 1;
                ctx.fillStyle = "#FFD93C";
                for (const sgn of [-1, 1]) {
                    ctx.beginPath();
                    ctx.ellipse(bx + sgn * 27, by - 30, 9, 13 * blink, sgn * .18, 0, 7);
                    ctx.fill();
                }
                ctx.fillStyle = "rgba(255,217,60,.22)";
                ctx.beginPath(); ctx.arc(bx, by - 30, 44, 0, 7); ctx.fill();
            }
            ctx.fillStyle = "#2B3A55"; ctx.font = "900 17px Nunito, sans-serif"; ctx.textAlign = "center";
            ctx.fillText(E.revealed ? BOSS.label + (boss.phase === 2 ? " — PHASE 2" : "") : "??? BOSS ???",
                boss.x, boss.y - 104);
            if (E.bossFlash > 0 && E.revealed) {
                ctx.globalAlpha = Math.min(.75, E.bossFlash * 6);
                drawSprite(BOSS.id, boss.x, boss.y + bossBob, 190, false, true, false);
                ctx.globalAlpha = 1;
            }
            for (const r of E.rings) {
                ctx.globalAlpha = Math.max(0, r.t * 2.4);
                ctx.strokeStyle = r.color; ctx.lineWidth = 4;
                ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, 7); ctx.stroke();
                ctx.globalAlpha = 1;
            }
            bar(boss.x, boss.y - 96, 300, 15, boss.hp / boss.maxHp, "#E8554E");
            if (E.shield > 0) bar(boss.x, boss.y - 78, 300, 8, E.shield / .7, "#7EC8E3");
            for (const u of [E.player, ...E.allies]) {
                if (!u.alive) {
                    ctx.fillStyle = "#8A94AD"; ctx.font = "900 15px Nunito, sans-serif"; ctx.textAlign = "center";
                    ctx.fillText(`${u.name} revives in ${Math.ceil(u.reviveT)}s`, u.x, u.y);
                    continue;
                }
                if (u.invuln > 0 && Math.floor(E.elapsed * 14) % 2) ctx.globalAlpha = .45;
                const idleBob = Math.sin(E.elapsed * 3.4 + u.bobSeed) * 2.6;
                const atkScale = u.atkT > 0 ? 1 + (u.atkT / .18) * .12 : 1;
                drawSprite(u.id, u.x, u.y + idleBob, 76 * atkScale, u.face < 0, false, u.dirY < 0);
                if (u.shieldT > 0) {
                    ctx.strokeStyle = "rgba(126,200,227,.85)"; ctx.lineWidth = 3.5;
                    ctx.beginPath(); ctx.arc(u.x, u.y - 4, 42, 0, 7); ctx.stroke();
                }
                ctx.globalAlpha = 1;
                ctx.fillStyle = "#2B3A55"; ctx.font = "900 13px Nunito, sans-serif"; ctx.textAlign = "center";
                ctx.fillText(u.isPlayer ? `${u.name} (you)` : u.name, u.x, u.y - 48);
                bar(u.x, u.y - 42, 64, 8, u.hp / u.maxHp, u.isPlayer ? "#6FAE4E" : "#7EC8E3");
            }
            for (const sl of E.slashes) {
                ctx.save();
                ctx.translate(sl.x, sl.y); ctx.rotate(sl.angle);
                ctx.globalAlpha = Math.min(1, sl.t * 3.4);
                ctx.strokeStyle = "#C9B3FF"; ctx.lineWidth = 6; ctx.lineCap = "round";
                for (let i = -1; i <= 1; i++) {
                    ctx.beginPath();
                    ctx.moveTo(-34, i * 20 - 16);
                    ctx.quadraticCurveTo(10, i * 20, 44, i * 20 + 14);
                    ctx.stroke();
                }
                ctx.restore(); ctx.globalAlpha = 1;
            }
            for (const b of E.beams) {
                ctx.globalAlpha = Math.min(1, b.t * 3.4);
                ctx.strokeStyle = b.color; ctx.lineWidth = 26; ctx.lineCap = "round";
                ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
                ctx.strokeStyle = "#FFFDF5"; ctx.lineWidth = 10;
                ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
                ctx.globalAlpha = 1;
            }
            for (const b of E.bolts) {
                ctx.globalAlpha = Math.min(1, b.t * 4);
                ctx.strokeStyle = "#FFD93C"; ctx.lineWidth = b.sky ? 9 : 4; ctx.lineJoin = "round";
                ctx.beginPath(); ctx.moveTo(b.x1, b.y1);
                const seg = 6;
                for (let i = 1; i < seg; i++) {
                    const t = i / seg;
                    ctx.lineTo(b.x1 + (b.x2 - b.x1) * t + (Math.random() - .5) * 44,
                               b.y1 + (b.y2 - b.y1) * t + (Math.random() - .5) * 44);
                }
                ctx.lineTo(b.x2, b.y2); ctx.stroke();
                ctx.globalAlpha = 1;
            }
            for (const f of E.fx) {
                const sh = FX_SHEETS[f.sheet];
                if (!sh.img.complete || !sh.img.naturalWidth) continue;
                const lastF = f.frameTo !== undefined ? f.frameTo : sh.frames - 1;
                if (f.t < (f.delay || 0)) continue;
                const frame = Math.min(lastF, f.frameFrom +
                    Math.floor((f.t - (f.delay || 0)) / f.dur * (lastF - f.frameFrom + 1)));
                ctx.save();
                ctx.translate(f.x, f.y);
                ctx.rotate(f.angle);
                ctx.imageSmoothingEnabled = false;
                if (f.anchorBottom)
                    ctx.drawImage(sh.img, frame * sh.fw, 0, sh.fw, sh.fh,
                        -f.w / 2, -f.h, f.w, f.h);
                else if (f.center)
                    ctx.drawImage(sh.img, frame * sh.fw, 0, sh.fw, sh.fh,
                        -f.w / 2, -f.h / 2, f.w, f.h);
                else
                    ctx.drawImage(sh.img, frame * sh.fw, 0, sh.fw, sh.fh,
                        0, -f.h / 2, f.w, f.h);
                ctx.restore();
            }
            for (const b of E.bullets) {
                if (b.shadowBall) {
                    const sh = FX_SHEETS.shadowBall;
                    if (sh.img.complete && sh.img.naturalWidth) {
                        const age = b.age || 0;
                        const frame = age < .42 ? Math.floor(age / .07)
                            : 5 + (Math.floor((age - .42) / .13) % 2); // alternate frames 6-7 in flight
                        ctx.save();
                        ctx.translate(b.x, b.y);
                        ctx.rotate(Math.atan2(b.vy, b.vx));
                        ctx.imageSmoothingEnabled = false;
                        ctx.drawImage(sh.img, frame * sh.fw, 0, sh.fw, sh.fh,
                            -62, -62, 124, 124);
                        ctx.restore();
                    } else if (b.sheetOrb) {
                    const sh = FX_SHEETS[b.sheetOrb];
                    if (sh.img.complete && sh.img.naturalWidth) {
                        const frame = b.sheetOrb === "psychic"
                            ? 4 + (Math.floor((b.age || 0) / .1) % 3)   // frames 5-7
                            : 1 + (Math.floor((b.age || 0) / .08) % 6); // frames 2-7
                        ctx.save();
                        ctx.translate(b.x, b.y);
                        ctx.rotate(Math.atan2(b.vy, b.vx));
                        ctx.imageSmoothingEnabled = false;
                        const sz = b.sheetOrb === "psychic" ? 118 : 132;
                        ctx.drawImage(sh.img, frame * sh.fw, 0, sh.fw, sh.fh,
                            -sz / 2, -sz / 2, sz, sz);
                        ctx.restore();
                    } else drawProjectile(b);
                } else drawProjectile(b);
                } else drawProjectile(b);
            }
            for (const b of E.enemyBullets) drawProjectile({ ...b, type: b.wind ? "flying" : "fire", skill: b.r > 10 });
            for (const pt of E.particles) {
                ctx.globalAlpha = Math.max(0, pt.t * 3);
                ctx.fillStyle = pt.color;
                ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, 7); ctx.fill();
            }
            ctx.globalAlpha = 1;
            for (const f of E.floaters) {
                ctx.globalAlpha = Math.max(0, f.t);
                ctx.fillStyle = f.color; ctx.font = "900 16px Nunito, sans-serif"; ctx.textAlign = "center";
                ctx.fillText(f.text, f.x, f.y); ctx.globalAlpha = 1;
            }
            // team panel (top-left)
            [E.player, ...E.allies].forEach((u, i) => {
                const px = 14, py = 14 + i * 46;
                ctx.fillStyle = "rgba(255,253,245,.92)";
                ctx.strokeStyle = "#2B3A55"; ctx.lineWidth = 2.5;
                ctx.beginPath(); ctx.roundRect(px, py, 196, 40, 10); ctx.fill(); ctx.stroke();
                const im = img(u.id);
                if (im.complete && im.naturalWidth) ctx.drawImage(im, px + 2, py + 2, 36, 36);
                ctx.fillStyle = "#2B3A55"; ctx.font = "900 12px Nunito, sans-serif"; ctx.textAlign = "left";
                ctx.fillText(u.isPlayer ? `${u.name} (you)` : u.name, px + 42, py + 16);
                bar(px + 42 + 72, py + 22, 144, 9, u.alive ? u.hp / u.maxHp : 0,
                    u.isPlayer ? "#6FAE4E" : "#7EC8E3");
                if (!u.alive) {
                    ctx.fillStyle = "#B33730"; ctx.font = "900 11px Nunito, sans-serif";
                    ctx.fillText(`revive ${Math.ceil(u.reviveT)}s`, px + 42, py + 36);
                }
            });
            // skill boxes (bottom-center): Q with type color + cooldown sweep, Dash
            const skillBox = (cx, label, cd, maxCd, color) => {
                const sz = 54, x = cx - sz / 2, y = H - sz - 12;
                ctx.fillStyle = "#FFFDF5"; ctx.strokeStyle = "#2B3A55"; ctx.lineWidth = 3;
                ctx.beginPath(); ctx.roundRect(x, y, sz, sz, 12); ctx.fill(); ctx.stroke();
                if (cd > 0) {
                    ctx.save();
                    ctx.beginPath(); ctx.roundRect(x, y, sz, sz, 12); ctx.clip();
                    ctx.fillStyle = "rgba(43,58,85,.45)";
                    ctx.fillRect(x, y, sz, sz * Math.min(1, cd / maxCd));
                    ctx.restore();
                }
                ctx.fillStyle = color;
                ctx.beginPath(); ctx.arc(cx, y + 20, 11, 0, 7); ctx.fill();
                ctx.strokeStyle = "#2B3A55"; ctx.lineWidth = 2; ctx.stroke();
                ctx.fillStyle = "#2B3A55"; ctx.font = "900 13px Nunito, sans-serif"; ctx.textAlign = "center";
                ctx.fillText(cd > 0 ? cd.toFixed(1) : label, cx, y + 47);
            };
            skillBox(W / 2 - 72, "Q", Math.max(0, E.player.qCd), E.player.skill.cd,
                TYPE_COLOR[E.player.skill.type]);
            skillBox(W / 2, "E", Math.max(0, E.player.eCd), E.player.skill2.cd,
                TYPE_COLOR[E.player.skill2.type]);
            ctx.fillStyle = "#2B3A55"; ctx.font = "900 12px Nunito, sans-serif"; ctx.textAlign = "center";
            ctx.fillText(E.player.skill.name, W / 2 - 72, H - 74);
            ctx.fillText(E.player.skill2.name, W / 2, H - 74);
            skillBox(W / 2 + 72, "Dash", Math.max(0, E.player.dashCd), 2.5, "#B9C1D6");
            ctx.textAlign = "right";
            const left = Math.max(0, 300 - E.elapsed);
            ctx.fillText(`${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, "0")}`, W - 16, H - 16);
            if (E.banner) {
                ctx.globalAlpha = Math.min(1, E.banner.t * 2);
                ctx.fillStyle = E.banner.color;
                ctx.save();
                ctx.translate(W / 2, 64);
                const pop = E.banner.text === "K.O.!" ? 2.1
                    : 1 + Math.max(0, E.banner.t - .95) * 1.6;
                ctx.scale(pop, pop);
                ctx.translate(-W / 2, -64);
                ctx.font = "900 34px 'Baloo 2', cursive"; ctx.textAlign = "center";
                ctx.strokeStyle = "#FFFDF5"; ctx.lineWidth = 6;
                ctx.strokeText(E.banner.text, W / 2, 64);
                ctx.fillText(E.banner.text, W / 2, 64);
                ctx.restore();
                ctx.globalAlpha = 1;
            }
            ctx.restore();
            if (E.over) {
                ctx.fillStyle = "rgba(43,58,85,.45)"; ctx.fillRect(0, 0, W, H);
                ctx.fillStyle = "#FFFDF5"; ctx.font = "900 44px Nunito, sans-serif"; ctx.textAlign = "center";
                ctx.fillText(boss.hp <= 0 ? "VICTORY!" : "DEFEAT", W / 2, H / 2);
            }
        }

        let raf, last = 0;
        const loop = (ts) => {
            const dt = Math.min(.033, (ts - last) / 1000 || 0); last = ts;
            if (E.running && !E.over) update(dt);
            draw();
            raf = requestAnimationFrame(loop);
        };
        raf = requestAnimationFrame(loop);

        const onKeyDown = (e) => {
            const tag = (e.target.tagName || "").toLowerCase();
            if (tag === "input" || tag === "textarea") return;
            E.keys[e.key.toLowerCase()] = true;
            if (e.key === " ") { e.preventDefault(); tryDash(E.player); }
            if (e.key.toLowerCase() === "q" && E.running) useQ(E.player, E.mouse.x, E.mouse.y, 1);
            if (e.key.toLowerCase() === "e" && E.running) useQ(E.player, E.mouse.x, E.mouse.y, 2);
            if (e.key.toLowerCase() === "g") window.dispatchEvent(new CustomEvent("bossraid-toggle-guess"));
        };
        const onKeyUp = (e) => { E.keys[e.key.toLowerCase()] = false; };
        const onMove = (e) => {
            const r = cvs.getBoundingClientRect();
            E.mouse.x = (e.clientX - r.left) * W / r.width;
            E.mouse.y = (e.clientY - r.top) * H / r.height;
        };
        const onDown = () => { E.mouse.down = true; };
        const onUp = () => { E.mouse.down = false; };
        window.addEventListener("keydown", onKeyDown);
        window.addEventListener("keyup", onKeyUp);
        cvs.addEventListener("mousemove", onMove);
        cvs.addEventListener("mousedown", onDown);
        window.addEventListener("mouseup", onUp);
        return () => {
            cancelAnimationFrame(raf);
            window.removeEventListener("keydown", onKeyDown);
            window.removeEventListener("keyup", onKeyUp);
            cvs.removeEventListener("mousemove", onMove);
            cvs.removeEventListener("mousedown", onDown);
            window.removeEventListener("mouseup", onUp);
        };
    }, []);

    useEffect(() => {
        const toggle = () => setGuessOpen((v) => !v);
        window.addEventListener("bossraid-toggle-guess", toggle);
        return () => window.removeEventListener("bossraid-toggle-guess", toggle);
    }, []);
    useEffect(() => {
        if (guessOpen && guessInputRef.current) guessInputRef.current.focus();
    }, [guessOpen]);

    const suggestions = guess.trim()
        ? GUESS_NAMES.filter((n) => n.toLowerCase().includes(guess.trim().toLowerCase())).slice(0, 6)
        : [];
    const knownParts = Object.entries(known).map(([t, m]) =>
        `${t}: ${m === 0 ? "no effect" : m >= 2 ? "super effective!" : m < 1 ? "not very effective" : "normal"}`);

    return (
        <div className="bossraid-fight">
            <canvas ref={canvasRef} width={W} height={H} className="bossraid-fullcanvas" />
            {phase === "pick" && (
                <div className="bossraid-pickoverlay">
                    <header className="bossraid-head">
                        <Link to="/" className="bossraid-back">← Home</Link>
                        <h1>Boss Raid</h1>
                        <span className="bossraid-tag">Pick your Pokémon — two AI teammates join you</span>
                    </header>
                    <div className="bossraid-controls">
                        <span className="bossraid-chip">WASD move</span>
                        <span className="bossraid-chip">Hold left mouse: shoot toward cursor</span>
                        <span className="bossraid-chip">Q type skill</span>
                        <span className="bossraid-chip">Space dash</span>
                        <span className="bossraid-chip">G guess the boss</span>
                        <span className="bossraid-chip">
                            Difficulty:
                            {[["Easy", .7], ["Normal", 1], ["Hard", 1.45]].map(([label, v]) => (
                                <button key={label} type="button"
                                    className={difficulty === v ? "bossraid-diff active" : "bossraid-diff"}
                                    onClick={() => setDifficulty(v)}>{label}</button>
                            ))}
                        </span>
                    </div>
                    <div className="bossraid-pick">
                        {ROSTER.map((p) => (
                            <button key={p.id} type="button" className="bossraid-card"
                                onClick={() => engineRef.current && engineRef.current.start(p, difficulty)}>
                                <img src={SPRITE(p.id)} alt={p.name} />
                                <strong>{p.name}</strong>
                                <span className="bossraid-types">
                                    {p.types.map((t) => (
                                        <span key={t} className="bossraid-type"
                                            style={{ background: TYPE_COLOR[t] }}>{t}</span>
                                    ))}
                                </span>
                                <small className="bossraid-stats">
                                    HP {p.hp} · DMG {p.dmg} · SPD {p.speed}
                                </small>
                                <span className="bossraid-skill"
                                    style={{ background: TYPE_COLOR[p.skill.type] }}>
                                    Q · {p.skill.name} · E · {p.skill2.name}
                                </span>
                            </button>
                        ))}
                    </div>
                    <p className="bossraid-msg">{msg}</p>
                </div>
            )}
            {phase === "fight" && (
                <>
                    <button type="button" className="bossraid-exit"
                        onClick={() => { setPhase("pick"); setPlaying(false); }}>
                        ← Change Pokémon
                    </button>
                    <button type="button"
                        className={guessOpen ? "bossraid-guesstab open" : "bossraid-guesstab"}
                        onClick={() => setGuessOpen((v) => !v)}>
                        Guess boss (G)
                    </button>
                    <aside className={guessOpen ? "bossraid-drawer open" : "bossraid-drawer"}>
                        <h2>Who is the boss?</h2>
                        {postGuess && (
                            <img className="bossraid-boss-silhouette" src={SPRITE(BOSS.id)}
                                alt="Boss silhouette" />
                        )}
                        <div className="bossraid-guesswrap">
                            <input ref={guessInputRef} value={guess}
                                placeholder="Guess the boss... (type a Pokémon name)"
                                onChange={(e) => setGuess(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                        engineRef.current && engineRef.current.guessBoss(guess);
                                        setGuess("");
                                    }
                                }} />
                            {suggestions.length > 0 && (
                                <div className="bossraid-suggest">
                                    {suggestions.map((n) => (
                                        <button key={n} type="button" onClick={() => setGuess(n)}>{n}</button>
                                    ))}
                                </div>
                            )}
                        </div>
                        <button type="button" className="bossraid-guessbtn" disabled={!playing}
                            onClick={() => {
                                engineRef.current && engineRef.current.guessBoss(guess);
                                setGuess("");
                            }}>
                            Guess boss
                        </button>
                        <div className="bossraid-scouted-list">
                            <strong>Scouted types</strong>
                            {knownParts.length ? knownParts.map((part) => {
                                const t = part.split(":")[0];
                                return (
                                    <span key={part} className="bossraid-type"
                                        style={{ background: TYPE_COLOR[t] }}>{part}</span>
                                );
                            }) : <span>No type scouted yet — hit the boss to learn.</span>}
                        </div>
                        <p className="bossraid-drawer-msg">{msg}</p>
                    </aside>
                    {!guessOpen && <p className="bossraid-fight-msg">{msg}</p>}
                </>
            )}
        </div>
    );
}
