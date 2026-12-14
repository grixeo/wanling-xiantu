"use strict";

const XiantuStationLife = (() => {
  const fullTurn = Math.PI * 2;

  function shape(ctx, points, fill) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function oval(ctx, x, y, rx, ry, fill) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, fullTurn);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function stroke(ctx, points, color, width) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
  }

  function villager(ctx, x, y, t, coat, hat) {
    const step = Math.sin(t * 12);
    oval(ctx, x, y + .7, 2.9, 1.05, "#3d4a4180");
    ctx.save();
    ctx.translate(x, y - Math.abs(step) * .55);
    stroke(ctx, [[-1.3, -2.7], [-1.5 - step, 0]], "#3f424a", 1.25);
    stroke(ctx, [[1.4, -2.7], [1.5 + step, 0]], "#3f424a", 1.25);
    shape(ctx, [[-1.7, -7.4], [1.9, -7.4], [3, -2], [0, -1], [-3, -2]], coat);
    stroke(ctx, [[-1.9, -4.3], [2, -4.1]], "#ffe2ae", .65);
    oval(ctx, .2, -8.6, 1.9, 2.15, "#edbc93");
    shape(ctx, [[-3.1, -9.75], [-.55, -12.1], [2.85, -10.15], [1.5, -9.35], [-1.75, -9.35]], hat);
    ctx.restore();
  }

  function market(ctx, x, y, t) {
    const route = t * 1.25;
    villager(ctx, x - 13 + Math.sin(route) * 10, y + Math.cos(route) * 3, t, "#ad5a60", "#caa477");
    villager(ctx, x + 14 + Math.sin(route + 2) * 7, y - 5 + Math.cos(route + 2) * 2, t + .75, "#508d81", "#ecd3a0");
  }

  function serpent(ctx, t) {
    const body = Array.from({ length: 9 }, (_, i) => [i * 2.4 - 13, Math.sin(t * 2.6 + i * .64) * 2.1]);
    stroke(ctx, body, "#335969", 4.9);
    stroke(ctx, body, "#79c2cc", 3.25);
    const [x, y] = body.at(-1);
    shape(ctx, [[x - 2, y], [x - .2, y - 5.1], [x + 3.6, y - 4], [x + 5.1, y - 1.2], [x + 2.5, y + .8]], "#a5ddd2");
    oval(ctx, x + 2.35, y - 2.9, .72, .63, "#2d5069");
  }

  function vine(ctx, t) {
    for (const side of [-1, 1]) {
      const wave = Math.sin(t * 2.3 + side) * 3.7;
      stroke(ctx, [[0, -.5], [side * 4, -4], [side * 7, -6 + wave], [side * 10, -5 + wave]], "#487e67", 2.7);
      oval(ctx, side * 9, -5.4 + wave, 2.7, 1.1, "#99c077");
    }
    oval(ctx, 0, -3.4, 4.3, 3.8, "#608858");
    oval(ctx, .3, -4.15, 1.1, .8, "#f2d499");
  }

  function stoneSpirit(ctx, t) {
    const bob = Math.sin(t * 3.1) * 1.6;
    shape(ctx, [[-6, -1], [-5, -8 + bob], [-2, -12 + bob], [4, -10 + bob], [5, -3], [3, 0]], "#6a848d");
    shape(ctx, [[-3, -8 + bob], [-1, -11 + bob], [4, -10 + bob], [2, -5 + bob]], "#a4b8b8");
    shape(ctx, [[-7, -5 + bob], [-4, -7 + bob], [-4, -3 + bob], [-7.5, -2 + bob]], "#8ca5a2");
    stroke(ctx, [[-.6, -7.5 + bob], [2.1, -7.6 + bob]], "#b8f7df", .95);
  }

  function beast(ctx, t, wolf) {
    const step = Math.sin(t * 10) * 1.5;
    const fur = wolf ? "#748391" : "#d88769";
    const shadow = wolf ? "#4b596d" : "#a85554";
    stroke(ctx, [[-4.4, -3.7], [-4.6 - step, .3]], shadow, 1.55);
    stroke(ctx, [[3.1, -3.5], [3.6 + step, .3]], shadow, 1.55);
    shape(ctx, [[-4.7, -4.2], [-10, -5.3], [-14, -10.5 + step], [-9.4, -9.4 + step], [-4.5, -6]], fur);
    oval(ctx, -.85, -5.25, 6.2, 3.45, fur);
    shape(ctx, [[2, -7], [4, -10], [5, -8.5], [7.4, -11], [7.2, -7.2], [10.2, -5.6], [7.7, -4], [4, -4.5]], fur);
    oval(ctx, 7.5, -6.5, .75, .6, "#ffde9e");
  }

  function den(ctx, x, y, t, site) {
    const route = t * 1.22;
    const dx = Math.sin(route) * (site === "寒蛟潭" ? 7 : 10);
    const dy = Math.cos(route) * 2;
    oval(ctx, x + dx, y + dy, 9.1, 1.6, "#35445670");
    ctx.save();
    ctx.translate(x + dx, y + dy);
    if (site === "寒蛟潭") serpent(ctx, t);
    else if (site === "青藤窟") vine(ctx, t);
    else if (site === "云桥机缘") stoneSpirit(ctx, t);
    else {
      ctx.scale(Math.cos(route) < 0 ? -1 : 1, 1);
      beast(ctx, t, site === "诛邪阵");
    }
    ctx.restore();
  }

  function drawEnemy(ctx, enemy, time) {
    if (enemy.name === "寒潭蛟") serpent(ctx, time);
    else if (enemy.name === "缠云藤妖") vine(ctx, time);
    else if (enemy.name === "云桥石灵") stoneSpirit(ctx, time);
    else beast(ctx, time, enemy.name === "噬阵妖狼");
  }

  function portal(ctx, x, y, t, glow) {
    const pulse = .64 + Math.sin(t * 2.45) * .21;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, .52);
    ctx.rotate(t * .76);
    ctx.globalAlpha = pulse;
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.arc(0, 0, 8.1, -.56, .48);
      ctx.strokeStyle = glow;
      ctx.lineWidth = 1.1;
      ctx.stroke();
      shape(ctx, [[10, 0], [11.7, -1.1], [13.1, 0], [11.7, 1.1]], glow);
    }
    oval(ctx, 0, 0, 3.7 + pulse, 3.7 + pulse, glow + "55");
    ctx.restore();
  }

  function draw(ctx, tile, x, y, time) {
    if (tile.type === "market") market(ctx, x, y, time);
    else if (tile.type === "battle") den(ctx, x, y - 7, time, tile.model ?? tile.name);
    else if (tile.type === "portal") portal(ctx, x, y - 28, time, XiantuLandmarks.portalGlow(tile));
  }

  return { draw, drawEnemy };
})();
