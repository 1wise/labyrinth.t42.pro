/**
 * camelot-ws-gateway.ts — Proceso dedicado y sin privilegios para la pasarela WebSocket SSH de Camelot.
 *
 * Se ejecuta de forma completamente independiente de `server.ts` (motor narrativo):
 *   - Sin acceso a WireGuard ni a los modelos IA de Excalibur.
 *   - Sin acceso a claves personales del anfitrión ni cuentas administrativas.
 *   - Escucha únicamente en loopback local (por defecto 127.0.0.1:8051) detrás de Nginx.
 *
 * Arranque manual para pruebas:
 *   CAMELOT_SSH_GRANT_SECRET=... CAMELOT_WS_ALLOWED_ORIGINS=https://camelot.t42.pro \
 *   npx tsx camelot-ws-gateway.ts
 */

import 'dotenv/config';
import http from 'node:http';
import {
  attachHardenedCamelotWsGateway,
  buildDefaultGatewayFromEnv,
} from './src/server/camelotWsGateway.ts';

const GW_HOST = (process.env.CAMELOT_WS_GW_HOST || '127.0.0.1').trim();
const GW_PORT = Number(process.env.CAMELOT_WS_GW_PORT || 8051);

const config = buildDefaultGatewayFromEnv(process.env);
if (!config.grantSecret || config.grantSecret.length < 24) {
  console.error(
    JSON.stringify({
      ts: new Date().toISOString(),
      event: 'gateway_boot_refused',
      reason: 'CAMELOT_SSH_GRANT_SECRET missing or shorter than 24 chars',
    }),
  );
  process.exit(1);
}
if (config.allowedOrigins.length === 0) {
  console.error(
    JSON.stringify({
      ts: new Date().toISOString(),
      event: 'gateway_boot_refused',
      reason: 'CAMELOT_WS_ALLOWED_ORIGINS must specify at least one exact HTTPS origin',
    }),
  );
  process.exit(1);
}

const server = http.createServer((req, res) => {
  if (req.url === '/healthz' && req.method === 'GET') {
    const metrics = gateway.getMetrics();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        ok: true,
        service: 'camelot-ws-ssh-gateway',
        ...metrics,
      }),
    );
    return;
  }
  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not Found');
});

const gateway = attachHardenedCamelotWsGateway(server, config);

server.listen(GW_PORT, GW_HOST, () => {
  console.info(
    JSON.stringify({
      ts: new Date().toISOString(),
      event: 'gateway_listening',
      host: GW_HOST,
      port: GW_PORT,
      wsPath: config.wsPath || '/ws/camelot-ssh',
      configuredSlots: config.slots.length,
    }),
  );
});

const shutdown = async () => {
  await gateway.close();
  server.close(() => process.exit(0));
};
process.on('SIGTERM', () => void shutdown());
process.on('SIGINT', () => void shutdown());
