"use strict";

const XiantuLan = (() => {
  async function request(route, body, token, mode = "lan") {
    const headers = {};
    if (token) headers.Authorization = "Bearer " + token;
    if (body !== undefined) headers["Content-Type"] = "application/json";
    const response = await fetch("/" + mode + "/" + route, {
      method: body === undefined ? "GET" : "POST",
      headers, body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(mode === "net" ? 30000 : 5000),
    });
    if (response.status === 204) return null;
    const answer = await response.json().catch(() => null);
    if (!response.ok || !answer) {
      const message = answer?.message ?? "请用局域网服务器提供的地址打开游戏。";
      throw Object.assign(new Error(message), { status: response.status });
    }
    return answer;
  }

  return { request };
})();
