"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const [jdk, tools, platformJar, keystore, destination] = process.argv.slice(2);
if (!destination || !process.env.XIANTU_KEYSTORE_PASSWORD) {
  console.error("用法: node android/build.js <JDK目录> <SDK build-tools目录> <android.jar> <PKCS12签名库> <输出APK>");
  console.error("在环境变量 XIANTU_KEYSTORE_PASSWORD 中提供签名库密码。");
  process.exit(1);
}

const stage = fs.mkdtempSync(path.join(os.tmpdir(), "xiantu-apk-"));
const game = path.dirname(__dirname);
const bins = process.platform === "win32" ? ".exe" : "";
const javaBin = (program) => path.join(jdk, "bin", program + bins);
const tool = (program) => path.join(tools, program + bins);
const run = (program, args) => execFileSync(program, args, { stdio: "inherit", windowsHide: true });
const java = (...args) => run(javaBin("java"), args);

try {
  const assets = path.join(stage, "assets");
  const web = path.join(assets, "game");
  const classes = path.join(stage, "classes");
  const dex = path.join(stage, "dex");
  const jar = path.join(stage, "classes.jar");
  const resources = path.join(stage, "resources.zip");
  const unsigned = path.join(stage, "unsigned.apk");
  const aligned = path.join(stage, "aligned.apk");
  for (const folder of [web, classes, dex]) fs.mkdirSync(folder, { recursive: true });

  // Bundle the same scripts and artwork as the web game. The phone picks a server only for online play.
  const html = fs.readFileSync(path.join(game, "index.html"), "utf8");
  const offlineHtml = html.replace(/^(.*id="menu-lan".*)\r?\n^(.*id="menu-net".*)\r?\n/m,
    (_, lanButton, netButton) => lanButton.replace('id="menu-lan"', 'id="menu-lan" hidden') + "\n" +
      netButton.replace('id="menu-net"', 'id="menu-net" hidden') + "\n" +
      '      <button type="button" class="secondary" onclick="location.href=\'/discover\'">局域网联机</button>\n' +
      '      <button type="button" class="secondary" onclick="location.href=\'/invite\'">互联网联机</button>\n');
  if (html === offlineHtml) throw Error("找不到需要替换的网页联机菜单。");
  fs.writeFileSync(path.join(web, "index.html"), offlineHtml);
  fs.writeFileSync(path.join(web, "hosted.html"), html);
  fs.writeFileSync(path.join(web, "host-engine.html"), `<!doctype html><meta charset="utf-8">
<script src="engine.js"></script><script src="room-service.js"></script>
<script>
  const xiantuHost = createRoomService(Xiantu, {
    randomHex: (size) => Array.from(crypto.getRandomValues(new Uint8Array(size)),
      (byte) => byte.toString(16).padStart(2, "0")).join(""),
  });
</script>`);
  for (const entry of fs.readdirSync(game, { withFileTypes: true })) {
    if (!entry.isFile() || ["lan-server.js", "lan-discovery.js"].includes(entry.name) ||
        !/\.(?:js|css|png)$/.test(entry.name)) continue;
    fs.copyFileSync(path.join(game, entry.name), path.join(web, entry.name));
  }
  fs.cpSync(path.join(game, "assets"), path.join(web, "assets"), { recursive: true });
  fs.copyFileSync(path.join(game, "LICENSE.upstream.txt"), path.join(assets, "LICENSE.upstream.txt"));

  run(javaBin("javac"), ["--release", "8", "-encoding", "UTF-8", "-classpath", platformJar,
    "-d", classes, path.join(__dirname, "MainActivity.java"), path.join(__dirname, "LanDiscovery.java"),
    path.join(__dirname, "LanRoomServer.java")]);
  run(javaBin("jar"), ["cf", jar, "-C", classes, "."]);
  java("-cp", path.join(tools, "lib", "d8.jar"), "com.android.tools.r8.D8",
    "--min-api", "26", "--lib", platformJar, "--output", dex, jar);

  run(tool("aapt2"), ["compile", "--dir", path.join(__dirname, "res"), "-o", resources]);
  run(tool("aapt2"), ["link", "--manifest", path.join(__dirname, "AndroidManifest.xml"),
    "-I", platformJar, "-o", unsigned, resources]);
  // jar writes ZIP entry names with forward slashes on Windows.
  run(javaBin("jar"), ["uf", unsigned, "-C", stage, "assets", "-C", dex, "classes.dex"]);
  const entries = execFileSync(javaBin("jar"), ["tf", unsigned], { encoding: "utf8", windowsHide: true })
    .split(/\r?\n/);
  if (entries.some((name) => name.includes("\\")) ||
      !entries.includes("assets/game/index.html") || !entries.includes("assets/game/game.js") ||
      !entries.includes("assets/game/assets/mobile/stations-1.webp") ||
      !entries.includes("assets/game/hosted.html") || !entries.includes("assets/game/host-engine.html") ||
      !entries.includes("assets/game/room-service.js")) {
    throw Error("APK 内的游戏资源路径有误。");
  }
  run(tool("zipalign"), ["-f", "4", unsigned, aligned]);
  const signer = path.join(tools, "lib", "apksigner.jar");
  const verified = path.join(stage, "verified.apk");
  java("-jar", signer, "sign", "--ks", keystore, "--ks-key-alias", "xiantu",
    "--ks-pass", "env:XIANTU_KEYSTORE_PASSWORD", "--out", verified, aligned);
  java("-jar", signer, "verify", "--verbose", verified);
  fs.copyFileSync(verified, destination);
} finally {
  fs.rmSync(stage, { recursive: true, force: true });
}
