import "dotenv/config";
import http from "http";
import express from "express";
import cors from "cors";
import { config } from "./config.js";
import { uploadRouter } from "./routes/upload.js";
import { attachWebSocketServer } from "./wsHub.js";

const app = express();
app.use(cors());
app.use(express.json());

app.use("/upload", uploadRouter);

app.get("/health", (_req, res) => res.json({ ok: true }));

const server = http.createServer(app);
attachWebSocketServer(server);

server.listen(config.port, () => {
  console.log(`[Server] HTTP + WS listening on http://localhost:${config.port}`);
});
