import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import "../css/BossRaid.css";

// Boss Raid (solo prototype inside GuessMon): you + 2 AI teammates fight a
// silhouette boss top-down. WASD move, hold left mouse to shoot toward the
// cursor, Q = type skill, Space = dash. Guess the boss to break its shield.

const W = 960, H = 600;
const SPRITE = (id) =>
    `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png`;
const SPRITE_BACK = (id) =>
    `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/back/${id}.png`;

const ROSTER = [
    { id: 25, name: "Pikachu", types: ["electric"], hp: 170, dmg: 16, speed: 285 },
    { id: 9, name: "Blastoise", types: ["water"], hp: 300, dmg: 18, speed: 205 },
    { id: 3, name: "Venusaur", types: ["grass", "poison"], hp: 300, dmg: 17, speed: 210 },
    { id: 94, name: "Gengar", types: ["ghost", "poison"], hp: 210, dmg: 22, speed: 275 },
    { id: 149, name: "Dragonite", types: ["dragon", "flying"], hp: 320, dmg: 21, speed: 240 },
    { id: 143, name: "Snorlax", types: ["normal"], hp: 440, dmg: 17, speed: 185 },
    { id: 130, name: "Gyarados", types: ["water", "flying"], hp: 300, dmg: 20, speed: 235 },
    { id: 65, name: "Alakazam", types: ["psychic"], hp: 190, dmg: 23, speed: 270 },
    { id: 76, name: "Golem", types: ["rock", "ground"], hp: 340, dmg: 20, speed: 180 },
    { id: 131, name: "Lapras", types: ["water", "ice"], hp: 350, dmg: 18, speed: 200 },
    { id: 135, name: "Jolteon", types: ["electric"], hp: 200, dmg: 20, speed: 305 },
    { id: 197, name: "Umbreon", types: ["dark"], hp: 320, dmg: 16, speed: 230 },
];
const BOSS = { id: 6, name: "charizard", label: "Charizard", types: ["fire", "flying"], maxHp: 2600 };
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
            knownEff: {}, wrongGuesses: 0, guessCooldownUntil: 0,
            revealed: false, dmgBonus: 1, shield: .7,
        };
        engineRef.current = E;

        const makeUnit = (def, x, y, isPlayer) => ({
            ...def, x, y, r: 26, hp: def.hp, maxHp: def.hp, isPlayer,
            fireCd: 0, qCd: 0, dashCd: 0, dashT: 0, invuln: 0,
            alive: true, reviveT: 0, aiT: Math.random() * 2, tx: x, ty: y, face: 1, dirY: 1, atkT: 0, bobSeed: Math.random() * 7,
        });
        const floater = (x, y, text, color) => E.floaters.push({ x, y, text, color, t: 1 });

        E.start = (pick, diff) => {
            E.difficulty = diff;
            const others = ROSTER.filter((p) => p.id !== pick.id)
                .sort(() => Math.random() - .5).slice(0, 2);
            E.player = makeUnit(pick, W / 2, H - 110, true);
            E.allies = [makeUnit(others[0], W / 2 - 150, H - 90), makeUnit(others[1], W / 2 + 150, H - 90)];
            E.boss = { x: W / 2, y: 170, r: 64, hp: BOSS.maxHp * diff, maxHp: BOSS.maxHp * diff,
                       phase: 1, atkT: 2.2, moveT: 0, tx: W / 2, ty: 170, enrageT: 0 };
            E.bullets = []; E.enemyBullets = []; E.telegraphs = []; E.minions = [];
            E.floaters = []; E.particles = []; E.shake = 0;
            E.knownEff = {}; E.wrongGuesses = 0; E.guessCooldownUntil = 0;
            E.revealed = false; E.dmgBonus = 1; E.shield = .7;
            E.elapsed = 0; E.over = false; E.running = true;
            setKnown({}); setPlaying(true);
            setMsg("A silhouette boss appeared! Hit it to scout its weaknesses, then guess its name.");
        };

        function shoot(u, tx, ty) {
            const a = Math.atan2(ty - u.y, tx - u.x) + (Math.random() - .5) * .045;
            const type = u.types[0];
            E.bullets.push({ x: u.x + Math.cos(a) * 30, y: u.y - 6 + Math.sin(a) * 30,
                vx: Math.cos(a) * 680, vy: Math.sin(a) * 680, r: 7, dmg: u.dmg, type, from: u, life: 1.1 });
            for (let i = 0; i < 3; i++) E.particles.push({
                x: u.x + Math.cos(a) * 34, y: u.y - 6 + Math.sin(a) * 34,
                vx: Math.cos(a) * 90 + (Math.random() - .5) * 70,
                vy: Math.sin(a) * 90 + (Math.random() - .5) * 70,
                r: 3.5, t: .16, color: TYPE_COLOR[type] });
            u.atkT = .18; u.dirY = Math.sin(a) < -.35 ? -1 : 1;
            if (u.isPlayer) { u.x -= Math.cos(a) * 1.6; u.y -= Math.sin(a) * 1.6; }
        }
        function useQ(u, tx, ty) {
            if (u.qCd > 0 || !u.alive) return;
            u.qCd = 7;
            const base = Math.atan2(ty - u.y, tx - u.x);
            for (let i = -2; i <= 2; i++) {
                const a = base + i * .16;
                E.bullets.push({ x: u.x, y: u.y - 6, vx: Math.cos(a) * 620, vy: Math.sin(a) * 620,
                    r: 11, dmg: u.dmg * 1.7, type: u.types[u.types.length - 1], from: u, life: 1.1, skill: true });
            }
            u.atkT = .3;
            floater(u.x, u.y - 46, "Q!", "#E8930C");
        }
        function tryDash(u) {
            if (!E.running || !u || !u.alive || u.dashCd > 0) return;
            u.dashCd = 2.5; u.dashT = .18; u.invuln = Math.max(u.invuln, .25);
        }
        function endGame(win) {
            if (E.over) return;
            E.over = true; E.running = false; setPlaying(false);
            setMsg(win
                ? `VICTORY! ${BOSS.label} down in ${E.elapsed.toFixed(0)}s, ${E.wrongGuesses} wrong guess(es). Pick a Pokémon to play again.`
                : "DEFEAT! Your whole team fainted. Pick a Pokémon to try a different team.");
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
            if (dealt >= 1) floater(E.boss.x + (Math.random() * 70 - 35), E.boss.y - 70,
                Math.round(dealt), eff >= 2 ? "#E8554E" : "#2B3A55");
            if (E.boss.phase === 1 && E.boss.hp < E.boss.maxHp * .5) {
                E.boss.phase = 2; setMsg("The boss is enraged — phase 2! Faster, harder attacks.");
            }
            if (E.boss.hp <= 0) endGame(true);
        }
        function damageUnit(u, amount) {
            if (!u.alive || u.invuln > 0 || E.over) return;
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
            if (!E.running || E.over) return;
            const now = performance.now() / 1000;
            if (E.revealed) { setMsg("The boss is already revealed!"); return; }
            if (now < E.guessCooldownUntil) {
                setMsg(`Wait ${Math.ceil(E.guessCooldownUntil - now)}s before guessing again.`); return;
            }
            const val = (raw || "").trim().toLowerCase().replace(/[^a-z]/g, "");
            if (!val) { setMsg("Type the Pokémon name you guess first."); return; }
            if (val === BOSS.name) {
                E.revealed = true; E.shield = 0; E.dmgBonus = 1.3;
                setMsg(`CORRECT! The boss is ${BOSS.label}! Shield broken, your team deals +30% damage!`);
                floater(E.boss.x, E.boss.y - 110, BOSS.label.toUpperCase() + "!", "#E8930C");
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
            u.x = Math.max(34, Math.min(W - 34, u.x + dx / len * sp * dt));
            u.y = Math.max(90, Math.min(H - 34, u.y + dy / len * sp * dt));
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
                    shoot(E.player, E.mouse.x, E.mouse.y); E.player.fireCd = .24;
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
                    a.fireCd = .55;
                }
                if (a.qCd <= 0 && Math.random() < dt * .14) useQ(a, boss.x, boss.y);
            }
            for (const u of team) {
                u.qCd -= dt; u.dashCd -= dt; u.dashT -= dt; u.invuln -= dt; u.atkT -= dt;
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
            if (bd > 6) { boss.x += (boss.tx - boss.x) / bd * 72 * dt; boss.y += (boss.ty - boss.y) / bd * 72 * dt; }
            boss.enrageT -= dt;
            boss.atkT -= dt * (boss.phase === 2 ? 1.25 : 1);
            if (boss.atkT <= 0) {
                boss.atkT = 2.3;
                const alive = team.filter((u) => u.alive);
                const target = alive[Math.floor(Math.random() * alive.length)];
                const roll = Math.random();
                if (roll < .45 && target) {
                    E.telegraphs.push({ x: target.x, y: target.y, r: 92, t: 1, dmg: 30 });
                } else if (roll < .75) {
                    const near = alive.slice().sort((a, b) =>
                        Math.hypot(a.x - boss.x, a.y - boss.y) - Math.hypot(b.x - boss.x, b.y - boss.y))[0];
                    if (near) {
                        const base = Math.atan2(near.y - boss.y, near.x - boss.x);
                        for (let i = -2; i <= 2; i++) {
                            const a = base + i * .18;
                            E.enemyBullets.push({ x: boss.x, y: boss.y, vx: Math.cos(a) * 300,
                                vy: Math.sin(a) * 300, r: 11, dmg: 20, life: 2.4 });
                        }
                    }
                } else if (E.minions.length < 4) {
                    for (let i = 0; i < 3; i++) E.minions.push({
                        x: boss.x + (Math.random() * 160 - 80), y: boss.y + 70,
                        hp: 90, maxHp: 90, r: 22, fireCd: 1 + Math.random(), speed: 105 });
                    setMsg("The boss called Charmander reinforcements!");
                }
            }
            for (const t of E.telegraphs) {
                t.t -= dt;
                if (t.t <= 0 && !t.done) {
                    t.done = true; E.shake = Math.max(E.shake, 7);
                    for (const u of team)
                        if (Math.hypot(u.x - t.x, u.y - t.y) < t.r)
                            damageUnit(u, t.dmg * E.difficulty * (boss.enrageT > 0 ? 1.1 : 1));
                    floater(t.x, t.y, "BOOM", "#E8554E");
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
                m.fireCd -= dt;
                if (m.fireCd <= 0 && d < 330) {
                    m.fireCd = 1.7;
                    const a = Math.atan2(t.y - m.y, t.x - m.x);
                    E.enemyBullets.push({ x: m.x, y: m.y, vx: Math.cos(a) * 260,
                        vy: Math.sin(a) * 260, r: 8, dmg: 12, life: 2 });
                }
            }
            for (const b of E.bullets) {
                b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
                if (Math.hypot(b.x - boss.x, b.y - boss.y) < boss.r) {
                    damageBoss(b.dmg, b.type, b.from); b.life = 0;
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
                        if (m.hp <= 0) floater(m.x, m.y - 30, "KO", "#6FAE4E");
                    }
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
            for (const f of E.floaters) { f.y -= 34 * dt; f.t -= dt; }
            E.floaters = E.floaters.filter((f) => f.t > 0);
            if (E.elapsed > 300) endGame(false);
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
            ctx.strokeStyle = "#D9CFB4"; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.ellipse(W / 2, H / 2 + 30, 430, 250, 0, 0, 7); ctx.stroke();
            ctx.beginPath(); ctx.ellipse(W / 2, H / 2 + 30, 300, 168, 0, 0, 7); ctx.stroke();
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
            drawSprite(BOSS.id, boss.x, boss.y + bossBob, 190, false, !E.revealed, false);
            ctx.fillStyle = "#2B3A55"; ctx.font = "900 17px Nunito, sans-serif"; ctx.textAlign = "center";
            ctx.fillText(E.revealed ? BOSS.label + (boss.phase === 2 ? " — PHASE 2" : "") : "??? BOSS ???",
                boss.x, boss.y - 104);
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
                ctx.globalAlpha = 1;
                ctx.fillStyle = "#2B3A55"; ctx.font = "900 13px Nunito, sans-serif"; ctx.textAlign = "center";
                ctx.fillText(u.isPlayer ? `${u.name} (you)` : u.name, u.x, u.y - 48);
                bar(u.x, u.y - 42, 64, 8, u.hp / u.maxHp, u.isPlayer ? "#6FAE4E" : "#7EC8E3");
            }
            for (const b of E.bullets) drawProjectile(b);
            for (const b of E.enemyBullets) drawProjectile({ ...b, type: "fire", skill: b.r > 10 });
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
            ctx.fillStyle = "#2B3A55"; ctx.font = "900 15px Nunito, sans-serif"; ctx.textAlign = "left";
            ctx.fillText(`Q: ${E.player.qCd > 0 ? E.player.qCd.toFixed(1) + "s" : "ready"}   Dash: ${E.player.dashCd > 0 ? E.player.dashCd.toFixed(1) + "s" : "ready"}`, 16, H - 16);
            ctx.textAlign = "right";
            const left = Math.max(0, 300 - E.elapsed);
            ctx.fillText(`${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, "0")}`, W - 16, H - 16);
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
            if (e.key.toLowerCase() === "q" && E.running) useQ(E.player, E.mouse.x, E.mouse.y);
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

    const suggestions = guess.trim()
        ? GUESS_NAMES.filter((n) => n.toLowerCase().includes(guess.trim().toLowerCase())).slice(0, 6)
        : [];
    const knownParts = Object.entries(known).map(([t, m]) =>
        `${t}: ${m === 0 ? "no effect" : m >= 2 ? "super effective!" : m < 1 ? "not very effective" : "normal"}`);

    return (
        <div className="bossraid-page">
            <header className="bossraid-head">
                <Link to="/" className="bossraid-back">← Home</Link>
                <h1>Boss Raid</h1>
                <span className="bossraid-tag">You + 2 AI teammates vs a silhouette boss</span>
            </header>

            <div className="bossraid-controls">
                <span className="bossraid-chip">WASD move</span>
                <span className="bossraid-chip">Hold left mouse: shoot toward cursor</span>
                <span className="bossraid-chip">Q type skill</span>
                <span className="bossraid-chip">Space dash</span>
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
                        <small>{p.types.join(" / ")}</small>
                    </button>
                ))}
            </div>

            <div className="bossraid-arena">
                <canvas ref={canvasRef} width={W} height={H} />
            </div>

            <div className="bossraid-guessbar">
                <div className="bossraid-guesswrap">
                    <input value={guess} placeholder="Guess the boss... (type a Pokémon name)"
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
                <span className="bossraid-chip">
                    {knownParts.length ? "Scouted: " + knownParts.join(" · ") : "No type scouted yet"}
                </span>
            </div>

            <p className="bossraid-msg">{msg}</p>
        </div>
    );
}
