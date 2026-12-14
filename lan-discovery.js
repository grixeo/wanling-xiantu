"use strict";

const { createSocket } = require("node:dgram");
const request = Buffer.from("XIANTU_DISCOVER_V1");
const discoveryPort = 8770;

function startDiscovery(httpPort, port = discoveryPort) {
  const socket = createSocket("udp4");
  const answer = Buffer.from("XIANTU_LAN_V1 " + httpPort);
  socket.on("message", (packet, sender) => {
    if (!packet.equals(request)) return;
    const [first, second] = sender.address.split(".").map(Number);
    if (!(first === 10 || (first === 192 && second === 168) ||
        (first === 172 && second >= 16 && second <= 31))) return;
    socket.send(answer, sender.port, sender.address, () => {});
  });
  socket.on("error", (error) => {
    console.error("局域网搜索服务未启动：" + error.message);
    socket.close();
  });
  socket.bind(port, "0.0.0.0");
  return socket;
}

if (require.main === module) {
  const port = Number(process.argv[2] ?? 8770);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error("联机端口无效。");
  startDiscovery(port).on("listening", () => console.log("局域网搜索已开启 · 网页端口 " + port));
}

module.exports = { startDiscovery };
