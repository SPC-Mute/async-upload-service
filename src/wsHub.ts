import { WebSocketServer, WebSocket } from "ws";
import type { Server } from "http";
import { redisSub } from "./redis.js";
import { getCachedStatus } from "./jobStatus.js";

// jobId → set of connected clients
const clients = new Map<string, Set<WebSocket>>();

function subscribe(jobId: string, ws: WebSocket): void {
  if (!clients.has(jobId)) clients.set(jobId, new Set());
  clients.get(jobId)!.add(ws);
}

function unsubscribe(jobId: string, ws: WebSocket): void {
  const set = clients.get(jobId);
  if (!set) return;
  set.delete(ws);
  if (set.size === 0) clients.delete(jobId);
}

// Receive published Redis messages and fan-out to WebSocket clients
redisSub.on("pmessage", (_pattern, channel, message) => {
  const jobId = channel.replace("job:", "");
  const set = clients.get(jobId);
  if (!set || set.size === 0) return;
  for (const ws of set) {
    if (ws.readyState === WebSocket.OPEN) ws.send(message);
  }
});

redisSub.psubscribe("job:*");

export function attachWebSocketServer(server: Server): void {
  const wss = new WebSocketServer({ server, path: "/ws" });

  wss.on("connection", async (ws, req) => {
    // Client connects with ?jobId=<id>
    const url = new URL(req.url ?? "/", "http://localhost");
    const jobId = url.searchParams.get("jobId");

    if (!jobId) {
      ws.send(JSON.stringify({ error: "Missing jobId query parameter" }));
      ws.close();
      return;
    }

    subscribe(jobId, ws);

    // Send cached status immediately so client doesn't have to wait
    const cached = await getCachedStatus(jobId);
    if (cached && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(cached));
    }

    ws.on("close", () => unsubscribe(jobId, ws));
    ws.on("error", () => unsubscribe(jobId, ws));
  });

  console.log("[WS] WebSocket hub attached at /ws");
}
