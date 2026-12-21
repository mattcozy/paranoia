// Paranoia's free cloud server on Cloudflare Workers. Each room is its own Durable Object (a tiny server that lives
// as long as people are in the room), running the exact same game logic as the PC server (../core.js).
// Ranks, bug reports and the developer password live in one small shared Durable Object ("Vault").
import { DurableObject } from 'cloudflare:workers';
import makeCore from '../core.js';

const LET = 'BCDFGHJKLMNPQRSTVWXZ';
const newCode = () => { const b = new Uint8Array(4); crypto.getRandomValues(b); return Array.from(b, x => LET[x % LET.length]).join(''); };
const SHARED = ['ranks.json', 'dev-password.txt'];

export class Room extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.core = null; this.files = {}; this.socks = new Set(); this.sweeper = null; }
  async setup(code) {
    if (this.core) return;
    const vault = this.env.VAULT.getByName('vault');
    for (const f of SHARED) this.files[f] = await vault.load(f);
    if (this.env.DEV_PASSWORD) this.files['dev-password.txt'] = this.env.DEV_PASSWORD;
    this.core = makeCore({ fixedCode: code,
      load: n => this.files[n] ?? null,
      save: (n, t) => { this.files[n] = t; this.ctx.waitUntil(vault.save(n, t)); },
      append: (n, t) => { if (n === 'playtest-log.txt') return; this.ctx.waitUntil(vault.append(n, t)); } });
    // close sockets that went quiet (the game pings every few seconds) and let the room end when everyone's gone
    this.sweeper = setInterval(() => { const now = Date.now(); for (const s of this.socks) if (now - (s.seen || 0) > 45000) { try { s.close(); } catch {} } this.core.sweep(); }, 15000);
  }
  async fetch(req) {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('expected a websocket', { status: 426 });
    const code = new URL(req.url).searchParams.get('code') || '';
    await this.setup(code);
    const pair = new WebSocketPair(), [client, server] = Object.values(pair);
    server.accept();
    const sock = { seen: Date.now(), send: t => { try { server.send(t); } catch {} }, close: () => { try { server.close(1000, 'bye'); } catch {} } };
    this.socks.add(sock);
    const h = this.core.attach(sock);
    server.addEventListener('message', e => { sock.seen = Date.now(); h.message(typeof e.data === 'string' ? e.data : new TextDecoder().decode(e.data)); });
    const gone = () => { if (!this.socks.has(sock)) return; this.socks.delete(sock); h.close(); };
    server.addEventListener('close', gone); server.addEventListener('error', gone);
    return new Response(null, { status: 101, webSocket: client });
  }
}

export class Vault extends DurableObject {
  async load(name) { return (await this.ctx.storage.get(name)) ?? null; }
  async save(name, text) { await this.ctx.storage.put(name, String(text).slice(0, 1_500_000)); }
  async append(name, text) { const cur = (await this.ctx.storage.get(name)) || ''; await this.ctx.storage.put(name, (cur + text).slice(-500_000)); }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/health') return new Response('ok');
    if (url.pathname === '/ws') {
      // create: pick a fresh code and hand the player to that room's server. join/rejoin: go straight to that room.
      let code = (url.searchParams.get('room') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
      if (url.searchParams.get('new') === '1' || code.length !== 4) code = newCode();
      const u = new URL(req.url); u.searchParams.set('code', code);
      return env.ROOMS.getByName(code).fetch(new Request(u.toString(), req));
    }
    return new Response('Paranoia game server. Play at the link your friends sent you.', { headers: { 'Content-Type': 'text/plain' } });
  }
};
