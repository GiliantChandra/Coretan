// Versi Cloudflare Workers dari server Coretan.
// - File website (dist/) disajikan langsung oleh Cloudflare (lihat "assets" di wrangler.jsonc).
// - /ws dan /health diteruskan ke satu Durable Object yang memegang semua ruangan battle.
import { DurableObject } from 'cloudflare:workers';
import { createHub } from '../server/battle.js';

export class BattleHub extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.hub = createHub();
  }

  async fetch(request) {
    if (request.headers.get('Upgrade') !== 'websocket') {
      return Response.json(this.hub.stats());
    }
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();
    const link = this.hub.open({
      send: (text) => server.send(text),
      close: (code, reason) => server.close(code, reason),
    });
    server.addEventListener('message', (e) => link.message(typeof e.data === 'string' ? e.data : ''));
    server.addEventListener('close', () => link.close());
    server.addEventListener('error', () => link.close());
    return new Response(null, { status: 101, webSocket: client });
  }
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/ws' || pathname === '/health') {
      const stub = env.BATTLE.get(env.BATTLE.idFromName('utama'));
      return stub.fetch(request);
    }
    return env.ASSETS.fetch(request);
  },
};
