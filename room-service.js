"use strict";

function createRoomService(E, { publicOrigin, randomHex }) {
  const lobbyGraceMs = 90_000;
  const lobbySilenceMs = 5_000;
  const moves = {
    startRoll: [], step: ["number"], fight: ["string"], refine: [], next: [], decide: ["boolean"],
    choosePortal: ["boolean"], resolvePortal: [], resolveBreakthrough: ["boolean"],
    buyEquipment: ["string"], buyBreakthroughAid: [], leaveMarket: [],
    acceptCommission: ["number"], abandonCommission: [], prepareBreakthroughAid: ["optionalString"], equipFromBag: ["string"],
  };
  function reject(status, message) {
    throw Object.assign(new Error(message), { status });
  }

  function snapshot(room, seat, now) {
    const lobbySeats = room.game ? undefined : room.members.map((member) => {
      if (!member) return null;
      const remaining = member.expiresAt - now;
      return { reconnectSeconds: remaining <= lobbyGraceMs - lobbySilenceMs ? Math.ceil(remaining / 1000) : null };
    });
    const hostReconnectSeconds = seat === 0 ? null : lobbySeats?.[0]?.reconnectSeconds ?? null;
    return { code: room.code, seat, seats: occupiedSeats(room), limit: room.config.limit,
      version: room.version, game: room.game, event: room.event, trade: room.trade, invite: room.invite,
      hostReconnectSeconds, lobbySeats };
  }

  function applyAction(room, seat, action, args) {
    const state = room.game;
    if (!state) reject(409, "房间还未开局。");
    if (typeof action !== "string" || !Array.isArray(args)) reject(400, "操作参数不正确。");
    if (action === "answerTrade") {
      const trade = room.trade;
      if (!trade || args.length !== 1 || typeof args[0] !== "boolean" ||
          (seat !== trade.buyer && (seat !== trade.seller || args[0]))) reject(403, "不能确认这笔交易。");
      const accepted = args[0] && E.sellMarketItem(state, trade.itemId, trade.buyer, trade.price);
      room.trade = null;
      return { action, accepted };
    }
    if (state.turn !== seat || state.phase === "gameover") reject(403, "还没轮到你行动。");
    if (room.trade) reject(409, "请先处理当前报价。");
    if (action === "offerTrade") {
      const [id, buyerId, price] = args;
      const item = E.marketSaleOffers(state).find((entry) => entry.id === id);
      const buyer = E.marketSaleBuyers(state, id).find((player) => player.id === buyerId);
      if (args.length !== 3 || !item || !buyer || !Number.isSafeInteger(price) || price < 1 || buyer.money < price) {
        reject(400, "这笔报价无法成交，请检查买家和售价。");
      }
      room.trade = { seller: seat, buyer: buyerId, itemId: id, name: item.name, price };
      return { action };
    }
    if (action === "sellToMarket") {
      if (args.length !== 1 || typeof args[0] !== "string" || !E.sellMarketItem(state, args[0])) reject(400, "这件物品无法回收。");
      return { action };
    }
    if (!Object.hasOwn(moves, action)) reject(400, "未知操作。");
    const types = moves[action];
    if (args.length !== types.length || !types.every((type, index) => type === "optionalString" ?
      (args[index] === null || typeof args[index] === "string") : typeof args[index] === type &&
      (type !== "number" || Number.isSafeInteger(args[index])))) reject(400, "操作参数不正确。");
    let result;
    const ok = action === "fight" ? E.fight(state, args[0], undefined, (exchange) => { result = exchange; }) : E[action](state, ...args);
    if (!ok) reject(409, "当前无法执行这个操作。");
    return { action, args, result, completed: E.takeCommissionCompletion(state), breakthrough: E.takeBreakthroughNotice(state) };
  }

  const rooms = new Map();
  const lobbyExpired = (room, now) => !room.game && now >= room.members[0].expiresAt;
  const occupiedSeats = (room) => room.members.filter(Boolean).length;

  function expireGuestSeats(room, now) {
    if (room.game) return;
    for (let seat = 1; seat < room.members.length; seat++) {
      const member = room.members[seat];
      if (member && now >= member.expiresAt) {
        room.members[seat] = null;
        room.version++;
      }
    }
  }

  function addSeat(room, now) {
    const token = randomHex(24);
    const seat = room.members.indexOf(null);
    room.members[seat] = { token, expiresAt: now + lobbyGraceMs };
    room.version++;
    room.updated = now;
    return { ...snapshot(room, seat, now), token };
  }

  const reply = (status, body) => ({ status, body });
  return ({ mode, method, pathname, version, origin, authorization, contentType, localAuthority, localHost, addresses, body, bodyError }) => {
    function read() {
      if (bodyError) reject(413, "请求内容太大。");
      try { return JSON.parse(body); }
      catch { reject(400, "请求格式不正确。"); }
    }
    try {
      const online = mode === "net";
      const now = Date.now();
      if (method === "GET" && pathname === "/" + mode + "/info") {
        return reply(200, online ? { publicUrl: publicOrigin ?? null, localHost } : { addresses: addresses });
      }
      if (method === "GET" && pathname === "/lan/rooms") {
        if (publicOrigin) reject(403, "请从局域网游戏入口查找房间。");
        for (const [id, room] of rooms) {
          if (lobbyExpired(room, now)) rooms.delete(id);
          else expireGuestSeats(room, now);
        }
        const openRooms = [...rooms.values()].reverse()
          .filter((room) => room.mode === "lan" && !room.game && room.members.includes(null))
          .map((room) => ({ code: room.code, seats: occupiedSeats(room), limit: room.config.limit }));
        return reply(200, { rooms: openRooms });
      }
      if (online && !publicOrigin) reject(503, "这个服务器尚未配置 HTTPS 联网入口。");
      if (online && method === "POST" && origin && origin !== publicOrigin && !(localHost && origin === "http://" + localAuthority)) {
        reject(403, "请从配置好的 HTTPS 联网入口打开游戏。");
      }
      if (method === "POST" && !contentType?.startsWith("application/json")) reject(415, "需要 JSON 请求。");
      if (method === "POST" && pathname === "/" + mode + "/create") {
        const { limit, map, rounds, ascensionEndsMatch } = read() ?? {};
        if (!Number.isInteger(limit) || limit < 2 || limit > 6 || typeof map !== "string" || (map !== "auto" && !Object.hasOwn(E.maps, map)) ||
            !Number.isSafeInteger(rounds) || rounds < 1 || typeof ascensionEndsMatch !== "boolean") reject(400, "房间设置无效。");
        for (const [id, room] of rooms) {
          if (lobbyExpired(room, now) || now - room.updated > 24 * 60 * 60 * 1000) rooms.delete(id);
        }
        if (rooms.size >= 128) reject(503, "房间数量已满，请稍后再试。");
        let code;
        do { code = randomHex(online ? 4 : 3).toUpperCase(); } while (rooms.has(code));
        const room = { code, mode, members: Array(limit).fill(null), version: 0,
          config: { limit, map, rounds, ascensionEndsMatch }, game: null, trade: null,
          invite: online ? publicOrigin + "/?room=" + code : undefined };
        rooms.set(code, room);
        return reply(201, { ...addSeat(room, now), addresses: online ? undefined : addresses });
      }
      const roomPath = online ? /^\/net\/([0-9a-f]{8})(?:\/(join|leave|claim|start|action))?$/i : /^\/lan\/([0-9a-f]{6})(?:\/(join|leave|start|action))?$/i;
      const match = pathname.match(roomPath);
      const room = match && rooms.get(match[1].toUpperCase());
      if (!room || room.mode !== mode) reject(404, "找不到房间。");
      if (lobbyExpired(room, now)) {
        rooms.delete(room.code);
        reject(404, "房主离线超时，房间已解散。");
      }
      expireGuestSeats(room, now);
      const operation = match[2];
      if (operation === "join" && method === "POST") {
        if (room.game || !room.members.includes(null)) reject(409, "房间已满或已开局，请用原设备重连。");
        return reply(200, addSeat(room, now));
      }
      const token = authorization?.replace(/^Bearer /, "");
      const seat = room.members.findIndex((member) => member && member.token === token);
      if (seat < 0) reject(403, "座位凭证无效。");
      room.updated = now;
      if (!room.game) room.members[seat].expiresAt = now + lobbyGraceMs;
      if (!operation && method === "GET") {
        if (version === String(room.version) && room.game) {
          return reply(204);
        }
        return reply(200, snapshot(room, seat, now));
      }
      if (method !== "POST") reject(405, "不支持此操作。");
      if (operation === "leave") {
        if (room.game) reject(409, "对局已开始，可稍后重连原座位。");
        if (seat === 0) {
          rooms.delete(room.code);
        } else {
          room.members[seat] = null;
          room.version++;
        }
        return reply(200, {});
      }
      if (operation === "claim") {
        if (seat !== 0 || room.game) reject(403, "房主入口已失效。");
        const newToken = randomHex(24);
        room.members[seat].token = newToken;
        return reply(200, { ...snapshot(room, seat, now), token: newToken });
      }
      if (operation === "start") {
        if (seat !== 0) reject(403, "只有房主可以开局。");
        if (room.game || occupiedSeats(room) < 2) reject(409, "至少两位玩家到齐才能开局。");
        const occupied = room.members.flatMap((member, lobbySeat) => member ? [{ member, lobbySeat }] : []);
        const mode = String(occupied.length);
        const config = room.config;
        const map = config.map === "auto" ? E.recommendMap(mode) : config.map;
        room.game = E.create(mode, map, undefined, config.rounds, config.ascensionEndsMatch);
        occupied.forEach(({ lobbySeat }, id) => {
          if (lobbySeat !== id) Object.assign(room.game.players[id], E.playerIdentity(lobbySeat), { lobbySeat });
        });
        room.members = occupied.map(({ member }) => member);
      } else if (operation === "action") {
        const { action, args, version: expectedVersion } = read() ?? {};
        if (room.version !== expectedVersion) reject(409, "对局已更新，请重试。");
        room.event = applyAction(room, seat, action, args);
      } else reject(404, "找不到该操作。");
      room.version++;
      return reply(200, snapshot(room, seat, now));
    } catch (error) {
      if (!error.status) throw error;
      return reply(error.status, { message: error.message });
    }
  };
}

if (typeof module !== "undefined") module.exports = createRoomService;
