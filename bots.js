'use strict';
// Bots: stand-in players for playing solo or testing. They live on the server and act only through the
// same messages a real player's screen sends, so the server checks everything they do the same way.
const C = require('./content');
const { GAMES, CARS, stick, pick, rnd, clamp } = require('./games');
const { drive } = require('./botplay');

const NAMES = ['Clank', 'Toaster', 'Dot', 'Widget', 'Sprocket', 'Beep', 'Fuse', 'Gizmo', 'Rusty', 'Bolt', 'Unit Gary', 'Doorbell'];
// Mini games a bot can fight in: everything except Cringe-Off, which needs a voice.
const CAN = ['duel', 'blackjack', 'quip', 'draw', 'fit', 'roulette', 'pill', 'zombies', 'fps', 'rift', 'race', 'knife'];
const canFight = g => CAN.includes(g);
const ANSWERS = ['A haunted vending machine', 'Forty raccoons in a trench coat', 'Whatever is in the back of the fridge', 'A strongly worded letter', 'Crying in a parking lot, but make it fashion', 'Three ferrets and a dream', 'Gas station sushi', 'My browser history', 'A pigeon with a motivational podcast', 'Dad’s cargo shorts', 'Getting left on read by my own mom', 'One (1) soggy fry', 'Accidentally waving back', 'The group chat at 3am', 'Reply all', 'Microwaved fish in the break room', 'A suspiciously cheap timeshare', 'Losing to a robot at a party game', 'Beef. Emotionally.', 'A canoe full of soup', 'Lawyer up immediately', 'Pretending the phone call dropped', 'A goose with a grudge', 'Eleven unread voicemails'];
const THROW = ['mayo', 'worms', 'plank', 'chair'], PRICE = { mayo: 25, worms: 50, plank: 100, chair: 200 };
const PELT_OK = { fps: ['play'], zombies: ['play'], race: ['play'], duel: ['ready', 'draw'], fit: ['walk'], rift: ['play'] };

function add(room, rid, chars) {
  const used = new Set(room.players.map(p => p.name.toLowerCase())), name = NAMES.find(n => !used.has(n.toLowerCase())) || `Bot ${rnd(900) + 100}`;
  const free = [...Array(chars).keys()].filter(c => !room.players.some(q => q.char === c));
  return { id: rid(4), token: rid(16), name, char: free.length ? pick(free) : null, score: 0, fit: null, on: true, ws: null, bot: true };
}

// Each bot does each thing once per moment of the game, after a human-ish pause.
function once(p, k, lo, hi) { const A = p.ai, now = Date.now(); let e = A.m.get(k); if (!e) { e = { at: now + lo + rnd(Math.max(1, hi - lo)), done: false }; A.m.set(k, e); } if (e.done || now < e.at) return false; e.done = true; return true; }
const say = (room, p, m) => { const t0 = room.touched; try { room.msg(p, m); } catch (e) { console.error(e); } room.touched = t0; };

function tick(room) {
  const bots = room.players.filter(p => p.bot && p.on); if (!room.players.some(p => p.bot)) return false;
  const humans = room.players.some(p => !p.bot && p.on), now = Date.now();
  // nobody real left: wrap up instead of letting the bots play to an empty room
  if (!humans) { if (!room.lonely) room.lonely = now; else if (now - room.lonely > 60000 && room.phase !== 'lobby') room.toLobby(); return true; } room.lonely = 0;
  const t = room.turn, g = room.game, base = `${room.phase}|${room.round}|${t ? t.n : 0}|${g ? g.key : 0}|${t && t.game || ''}`;
  for (const p of bots) { if (!p.ai || p.ai.base !== base) p.ai = { base, m: new Map() }; try { act(room, p, t, g); } catch (e) { console.error(e); } }
  return true;
}

function act(room, p, t, g) {
  const ph = room.phase, me = p.id, F = t && (me === t.ans || me === t.ask), send = m => say(room, p, m);
  if (ph === 'write' && room.order.includes(me) && !room.qs[me]) { if (once(p, 'q', 4000, 16000)) send({ t: 'q', text: pick(p.ideas && p.ideas.length ? p.ideas : C.QUESTIONS) }); return; }
  if (!t) return;
  if (ph === 'pick' && me === t.ans) { if (once(p, 'pick', 2500, 7000)) { const o = room.players.filter(q => q.on && q.id !== me); if (o.length) send({ t: 'pick', id: pick(o).id }); } return; }
  if (ph === 'versus' && !F && !t.practice && !t.tieNote) { if (once(p, 'bet', 2000, 10000) && Math.random() < .8) { const amt = p.score <= 0 ? 0 : Math.max(10, Math.round(p.score * (.08 + Math.random() * .3) / 10) * 10); send({ t: 'bet', id: pick([t.ans, t.ask]), amt }); } return; }
  if (ph === 'hush' && me === t.ans) { if (once(p, 'hush', 3000, 8000)) send(Math.random() < .55 ? { t: 'hush', amt: clamp(Math.round(p.score * (.2 + Math.random() * .3) / 10) * 10, 100, p.score) } : { t: 'hush', amt: 0 }); return; }
  if (ph === 'outbid' && me !== t.ans) { if (once(p, 'bid', 2500, 11000) && Math.random() < .3 && p.score > t.hush + 20) send({ t: 'bid', amt: Math.min(p.score, t.hush + 10 + rnd(5) * 10) }); return; }
  if (ph === 'reveal' && !t.out && !t.practice) {
    if (me === t.ans) { for (const id of Object.keys(t.offers || {})) if (once(p, 'ans' + id, 2000, 6000)) send({ t: 'answer', id, yes: Math.random() < .6 }); }
    else if (!F && once(p, 'offer', 3000, 12000) && Math.random() < .15 && p.score >= 30) send({ t: 'offer', amt: 10 + rnd(3) * 10 });
    return;
  }
  if (ph !== 'game' || !g || g.over) return;
  const id = g.constructor.id, G = m => send({ t: 'g', ...m }), st = g.stage;
  if (st === 'load' && g.isF(me)) { if (once(p, 'load', 300, 1500)) G({ a: 'loaded' }); return; }
  // the crowd's jobs: vote, write prompts, throw things
  if (!g.isF(me)) {
    if (st === 'vote' && once(p, 'vote', 3000, 11000)) G({ a: 'vote', i: rnd(2) });
    if (id === 'quip' && st === 'prompt' && once(p, 'prompt', 5000, 18000)) G({ text: pick(C.QUIP) });
    if (id === 'quip' && st === 'answer' && once(p, 'splat' + rnd(3), 4000, 30000)) G({ a: 'throw', id: pick([g.a, g.b]) });
    if (id === 'roulette' && st === 'aim' && once(p, 'load', 2000, 8000) && Math.random() < .1 && (t.practice || p.score >= 450)) G({ a: 'load' });
    if ((PELT_OK[id] || []).includes(st) && once(p, 'pelt' + Math.floor(Date.now() / 9000), 1500, 7000) && Math.random() < .3) { const k = pick(THROW.filter(k => t.practice || p.score >= PRICE[k] * 3)); if (k) send({ t: 'pelt', k, id: pick([g.a, g.b]) }); }
    return;
  }
  // fighting
  if (id === 'fps' && st === 'pick' && g.cls[me] == null && once(p, 'gun', 1500, 5000)) G({ a: 'class', c: rnd(4) });
  drive(room, p, g, CARS);
  if (id === 'blackjack' && st === 'play' && !g.done[me] && !g.want[me] && once(p, 'bj' + g.key, 1200, 4200)) { const T = g.seen(me), d = g.add[me]; G({ a: d ? (T < 6 ? 'hit' : 'stand') : T <= 8 && Math.random() < .45 ? 'drink' : T < 17 || (T < 19 && Math.random() < .15) ? 'hit' : 'stand' }); }
  if (id === 'duel') {
    if (st === 'ready' && once(p, 'jump', 600, 2500) && Math.random() < .05) G({ a: 'early', n: g.n });
    // a bot draws about as quick as a person, and misses about as much
    if (st === 'draw' && once(p, 'draw', 0, 1)) { const n = g.n, t0 = Date.now(), S = me === g.a ? 1 : -1; let left = 6;
      const shoot = () => { if (room.game !== g || g.over || g.stage !== 'draw' || g.n !== n || g.res) return; const ms = Date.now() - t0;
        if (!left) { left = 6; say(room, p, { t: 'g', a: 'grab', n }); return setTimeout(shoot, 1250 + rnd(300)); } left--;
        if (Math.random() < .52) return say(room, p, { t: 'g', a: 'hit', n, ms, p: pick(['head', 'chest', 'chest', 'gut', 'arm', 'leg']) });
        say(room, p, { t: 'g', a: 'miss', n, at: [S * (9 + rnd(9)), 0, (rnd(30) - 15) / 10] }); setTimeout(shoot, 430 + rnd(320)); };
      setTimeout(shoot, 620 + rnd(520) + (g.jam && g.jam[me] ? 500 : 0)); }
  }
  if (id === 'roulette' && st === 'aim' && g.who === me && once(p, 'pull', 2200, 5500)) G({ a: 'pull' });
  if (id === 'pill') { if (st === 'offer' && me === g.dealer && once(p, 'offer', 3000, 8000)) G({ a: 'offer', i: rnd(2) }); if (st === 'decide' && me === g.taker && once(p, 'pick', 4000, 10000)) G({ a: Math.random() < .5 ? 'swap' : 'keep' }); }
  if (id === 'quip' && st === 'answer' && once(p, 'ans', 8000, 22000)) G({ text: pick(ANSWERS) });
  if (id === 'draw' && st === 'draw' && once(p, 'art', 9000, 24000)) G({ a: 'art', art: stick() });
  if (id === 'fit' && st === 'dress' && once(p, 'fit', 8000, 20000)) G({ a: 'lock', fit: [...g.rack.map(r => pick(r)), rnd(16), rnd(16), rnd(16), rnd(16), rnd(16), rnd(16)] });
  if (id === 'cringe' && st === 'perform' && g.who === me && once(p, 'done', 3000, 5000)) G({ a: 'done' });
}

module.exports = { add, tick, canFight, CAN };
