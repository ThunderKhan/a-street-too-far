// Vite's development and preview servers normally return the site's index for
// /api/customer. Mount the same server function the production host invokes.
// No client import, network proxy, or secret substitution in the frontend.
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';
import customer from '../api/customer';

export function localCustomer(): Plugin {
  const middleware = async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const pathname = req.url?.split('?')[0];
    if (pathname !== '/api/customer') return next();
    const json = (code: number, body: unknown): void => {
      res.statusCode = code;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.end(JSON.stringify(body));
    };
    try {
      let body: unknown;
      if (req.method === 'POST') {
        if (!/^application\/json(?:\s*;|$)/i.test(String(req.headers['content-type'] || ''))) return json(415, { ok:false, error:'expected_json' });
        if (Number(req.headers['content-length']) > 8192) return json(413, { ok:false, error:'request_too_large' });
        let bytes = 0;
        const chunks: Buffer[] = [];
        for await (const chunk of req) {
          const b = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          bytes += b.length;
          if (bytes > 8192) return json(413, { ok:false, error:'request_too_large' });
          chunks.push(b);
        }
        try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
        catch { return json(400, { ok:false, error:'invalid_json' }); }
      }
      const reply = {
        status(code: number) { res.statusCode = code; return reply; },
        setHeader(name: string, val: string) { res.setHeader(name, val); },
        json(value: unknown) { json(res.statusCode, value); },
      };
      const input = { method:req.method, headers:req.headers, socket:req.socket, body };
      await customer(input, reply);
    } catch {
      if (!res.headersSent) json(500, { ok:false, error:'customer_unavailable' });
      else if (!res.writableEnded) res.end();
    }
  };
  return {
    name:'street:local-customer',
    configureServer(server) { server.middlewares.use(middleware); },
    configurePreviewServer(server) { server.middlewares.use(middleware); },
  };
}
