"use strict";

const http = require("node:http");
const { randomBytes } = require("node:crypto");
const { networkInterfaces } = require("node:os");
const fs = require("node:fs");
const path = require("node:path");
const E = require("./engine");
const createRoomService = require("./room-service");

const types = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg",
};
const files = new Set(["index.html", "style.css", "engine.js", "station-art.js", "landmarks.js",
  "station-life.js", "characters.js", "battle-view.js", "scene.js", "editor.js", "dice.js",
  "camera.js", "game.js", "lan-client.js", "mountains.png", "party-island.png"]);

function addresses(port) {
  return Object.values(networkInterfaces()).flat().filter((item) => item.family === "IPv4" && !item.internal &&
    /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(item.address))
    .map(({ address }) => "http://" + address + ":" + port + "/");
}

function send(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  const parts = [];
  let length = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    length += chunk.length;
    if (length > 4096) {
      req.resume();
      return { bodyError: true };
    }
    parts.push(chunk);
  }
  return { body: Buffer.concat(parts).toString("utf8") };
}

function createServer({ publicUrl } = {}) {
  let publicOrigin;
  if (publicUrl) {
    const url = new URL(publicUrl);
    if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
      throw new Error("XIANTU_PUBLIC_URL 必须是 HTTPS 站点地址，例如 https://play.example.com");
    }
    publicOrigin = url.origin;
  }
  const roomService = createRoomService(E, { publicOrigin, randomHex: (size) => randomBytes(size).toString("hex") });

  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://localhost");
      const mode = url.pathname.split("/")[1];
      if (mode !== "lan" && mode !== "net") {
        if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, { message: "不支持此操作。" });
        const entry = decodeURIComponent(url.pathname === "/" ? "index.html" : url.pathname.slice(1));
        const extension = path.extname(entry);
        if (!files.has(entry) && !(entry.startsWith("assets/") && Object.hasOwn(types, extension) &&
            [".png", ".webp", ".jpg"].includes(extension) && entry.split("/").every((part) => part && part !== ".." && !part.includes("\\")))) {
          return send(res, 404, { message: "页面不存在。" });
        }
        const file = await fs.promises.open(path.join(__dirname, entry), "r");
        try {
          const { size, mtimeMs } = await file.stat();
          const etag = `W/"${size}-${mtimeMs}"`;
          const headers = { "Content-Type": types[extension], "Cache-Control": "no-cache", ETag: etag };
          const tags = req.headers["if-none-match"]?.split(/\s*,\s*/);
          if (tags?.includes(etag) || tags?.includes("*")) {
            res.writeHead(304, headers);
            res.end();
            return;
          }
          const data = req.method === "GET" ? await file.readFile() : undefined;
          res.writeHead(200, { ...headers, "Content-Length": size });
          res.end(data);
        } finally {
          await file.close();
        }
        return;
      }
      const localAuthority = "127.0.0.1:" + req.socket.localPort;
      const needsBody = req.method === "POST" && req.headers["content-type"]?.startsWith("application/json") &&
        /\/(?:create|action)$/.test(url.pathname);
      const input = needsBody ? await readBody(req) : {};
      const answer = roomService({
        mode, method: req.method, pathname: url.pathname, version: url.searchParams.get("version"),
        origin: req.headers.origin, authorization: req.headers.authorization, contentType: req.headers["content-type"],
        localAuthority, localHost: req.socket.remoteAddress === "127.0.0.1" && req.headers.host === localAuthority,
        addresses: url.pathname === "/lan/create" || url.pathname === "/lan/info" ? addresses(req.socket.localPort) : undefined,
        ...input,
      });
      if (answer.status === 204) {
        res.writeHead(204, { "Cache-Control": "no-store" });
        return res.end();
      }
      send(res, answer.status, answer.body);
    } catch (error) {
      if (!error.status && error.code !== "ENOENT") console.error(error);
      if (!res.headersSent) send(res, error.status ?? (error.code === "ENOENT" ? 404 : 500),
        { message: error.status ? error.message : "暂时无法处理请求。" });
    }
  });
}

if (require.main === module) {
  const port = Number(process.env.PORT ?? process.env.XIANTU_LAN_PORT ?? 8770);
  const renderUrl = process.env.RENDER_EXTERNAL_URL;
  const publicUrl = process.env.XIANTU_PUBLIC_URL || renderUrl;
  const bind = process.env.XIANTU_BIND ?? (renderUrl || !publicUrl ? "0.0.0.0" : "127.0.0.1");
  const server = createServer({ publicUrl });
  server.listen(port, bind, () => {
    const actual = server.address().port;
    console.log("房主入口 http://127.0.0.1:" + actual + "/");
    if (publicUrl) console.log("互联网联机入口 " + publicUrl);
    else {
      for (const url of addresses(actual)) console.log("同一局域网入口 " + url);
      if (bind !== "127.0.0.1" && bind !== "localhost") {
        require("./lan-discovery").startDiscovery(actual).unref();
      }
    }
  });
}

module.exports = { createServer };
