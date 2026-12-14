"use strict";

const XiantuCharacters = (() => {
  const width = 45;
  const height = 60;
  const hands = {
    sword: [.63, .51],
    body: [.74, .28],
    talisman: [.74, .33],
    alchemy: [.80, .34],
  };
  const sprites = new Map();
  let loading = false;
  const xAt = (u) => (u - .5) * width;
  const yAt = (v) => (v - 1) * height;

  function load(onLoad) {
    if (loading) return;
    loading = true;
    for (const key of Object.keys(hands)) {
      const portrait = new Image();
      portrait.addEventListener("load", () => {
        const sprite = document.createElement("canvas");
        sprite.width = width * 3;
        sprite.height = height * 3;
        sprite.getContext("2d").drawImage(portrait, 0, 0, sprite.width, sprite.height);
        sprites.set(key, sprite);
        onLoad();
      }, { once: true });
      portrait.src = `assets/portraits/${key}-cultivator.webp`;
    }
  }

  function throwHand(player, x, y) {
    const [u, v] = hands[Xiantu.profession(player).key];
    return [xAt(u) + (x - 8) * .58, yAt(v) + (y + 15) * .62];
  }

  // Each triangle follows the motion of its three vertices while retaining its part of the portrait.
  function drawTriangle(ctx, sprite, origin, right, down) {
    const [x, y, tx, ty] = origin;
    const a = (right[2] - tx) / (right[0] - x);
    const b = (right[3] - ty) / (right[0] - x);
    const c = (down[2] - tx) / (down[1] - y);
    const d = (down[3] - ty) / (down[1] - y);
    const centerX = (tx + right[2] + down[2]) / 3;
    const centerY = (ty + right[3] + down[3]) / 3;

    ctx.save();
    ctx.beginPath();
    // Overlap neighboring clips slightly to cover antialiasing seams.
    for (const [, , px, py] of [origin, right, down]) {
      ctx.lineTo(px + (px - centerX) * .045, py + (py - centerY) * .045);
    }
    ctx.closePath();
    ctx.clip();
    ctx.transform(a, b, c, d, tx - a * x - c * y, ty - b * x - d * y);
    ctx.drawImage(sprite, -width / 2, -height, width, height);
    ctx.restore();
  }

  function draw(ctx, player, swing = 0, pose = null) {
    const { key } = Xiantu.profession(player);
    const sprite = sprites.get(key);
    if (!sprite) return;
    if (!swing && !pose) {
      ctx.drawImage(sprite, -width / 2, -height, width, height);
      return;
    }

    const [uHand, vHand] = hands[key];
    const handX = xAt(uHand);
    const handY = yAt(vHand);
    const columns = [0, .25, .5, uHand, 1];
    const rows = [0, .18, vHand, .6, .78, 1];
    const points = rows.map((v) => columns.map((u) => {
      const x = xAt(u);
      const y = yAt(v);
      if (pose) {
        const reach = Math.max(0, 1 - Math.hypot(x - handX, y - handY) / 27);
        const lean = pose.lean * (1 - v) * (1 - reach);
        return [x, y, x + lean + (pose.handX - handX) * reach, y + (pose.handY - handY) * reach];
      }
      const leg = Math.max(0, (v - .65) / .35) * Math.sign(u - .5);
      const step = swing * leg;
      return [x, y, x + 4 * step + 1.5 * swing * (1 - v), y - Math.max(0, step) * 3];
    }));
    for (let row = 0; row < rows.length - 1; row++) {
      for (let column = 0; column < columns.length - 1; column++) {
        const top = points[row];
        const bottom = points[row + 1];
        drawTriangle(ctx, sprite, top[column], top[column + 1], bottom[column]);
        drawTriangle(ctx, sprite, bottom[column + 1], bottom[column], top[column + 1]);
      }
    }
  }

  return { draw, load, throwHand };
})();

