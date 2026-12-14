"use strict";

const XiantuBattleView = (() => {
  const left = 94;
  const right = 324;
  const floor = 134;
  const clamp = (n) => Math.max(0, Math.min(1, n));
  const pulse = (n) => Math.sin(Math.PI * clamp(n));
  const colors = {
    sword: "#c8f9ff", spell: "#b8a5ff", guard: "#90dfff", break: "#ffa47e",
    recover: "#bbf9bd", rainbow: "#ffe297", body: "#ffc36c", talisman: "#ebc3ff", alchemy: "#91f5bf",
  };
  const names = { sword: "御剑", spell: "法诀", guard: "护体", break: "破势", recover: "调息" };

  function oval(ctx, x, y, rx, ry, color, fill = true) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    if (fill) {
      ctx.fillStyle = color;
      ctx.fill();
    } else {
      ctx.strokeStyle = color;
      ctx.stroke();
    }
  }

  function backdrop(ctx) {
    const sky = ctx.createLinearGradient(0, 0, 0, 182);
    sky.addColorStop(0, "#221c44");
    sky.addColorStop(.72, "#53547d");
    sky.addColorStop(1, "#242942");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 420, 182);
    oval(ctx, 211, 51, 26, 26, "#ddd7ff26");
    oval(ctx, 211, 51, 18, 18, "#e2d9fc85");
    ctx.fillStyle = "#363452";
    ctx.beginPath();
    ctx.moveTo(0, 41);
    ctx.lineTo(32, 62);
    ctx.lineTo(52, 103);
    ctx.lineTo(136, 77);
    ctx.lineTo(167, 110);
    ctx.lineTo(258, 97);
    ctx.lineTo(287, 65);
    ctx.lineTo(317, 100);
    ctx.lineTo(372, 67);
    ctx.lineTo(420, 35);
    ctx.lineTo(420, 182);
    ctx.lineTo(0, 182);
    ctx.fill();
    oval(ctx, 210, 122, 200, 21, "#9894bc25");
    oval(ctx, 210, 139, 194, 22, "#29263e");
    ctx.lineWidth = 1;
    oval(ctx, 210, 137, 184, 18, "#d0bdf048", false);
  }

  function slash(ctx, x, y, size, angle, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-size, 3);
    ctx.quadraticCurveTo(0, -size * .66, size, 0);
    ctx.quadraticCurveTo(0, -size * .31, -size, 3);
    ctx.fill();
    ctx.restore();
  }

  function motes(ctx, x, y, progress, color) {
    for (let i = 0; i < 7; i++) {
      const angle = i * 2.4 + progress * 2;
      const radius = 12 + progress * (20 + i * 4);
      oval(ctx, x + Math.cos(angle) * radius, y + Math.sin(angle) * radius * .65, 2.6, 2.6, color);
    }
  }

  function playerEffect(ctx, kind, p, enemyTurn, q) {
    const color = colors[kind];
    const progress = clamp((p - .12) / .75);
    const travel = clamp((p - .2) / .42);
    const x = left + (right - left) * travel;
    const y = 93 - 28 * pulse(travel);
    ctx.save();
    const shield = kind === "body" || kind === "guard";
    ctx.globalAlpha = Math.max(pulse(progress), shield && enemyTurn ? .8 * pulse(q) : 0);
    ctx.shadowColor = color;
    ctx.shadowBlur = 11;
    ctx.lineWidth = 2.5;
    if (kind === "sword" || kind === "rainbow" || kind === "break") {
      const gold = kind === "rainbow";
      slash(ctx, x, y, gold ? 101 : 57, -.34, color);
      if (gold || kind === "break") slash(ctx, x - 8, y + 5, gold ? 73 : 37, .51, "#fff4d1");
      motes(ctx, x + 10, y, progress, color);
    } else if (kind === "spell") {
      oval(ctx, left + 24, 83, 19, 23, color, false);
      oval(ctx, x, y, 17, 10, color);
      oval(ctx, x + 4, y, 8, 6, "#fbf5ff");
      motes(ctx, x, y, progress, color);
    } else if (kind === "talisman") {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-.65 + travel * .9);
      ctx.fillStyle = "#fff2a3";
      ctx.fillRect(-8, -15, 16, 30);
      ctx.fillStyle = "#a54470";
      ctx.font = "bold 14px serif";
      ctx.textAlign = "center";
      ctx.fillText("封", 0, 5);
      ctx.restore();
      if (travel > .7) {
        oval(ctx, right, 101, 38, 29, color, false);
        oval(ctx, right, 101, 29, 22, color, false);
        motes(ctx, right, 101, progress, color);
      }
    } else if (shield) {
      oval(ctx, left + 11, 90, 32, 41, color, false);
      if (kind === "body") {
        oval(ctx, left + 11, 90, 39, 45, color, false);
        const rebound = enemyTurn ? pulse(q) : progress;
        oval(ctx, left + 32 + rebound * 50, 101, 12 + rebound * 36, 13 + rebound * 23, color, false);
      }
    } else {
      oval(ctx, left, 120, 24 + progress * 13, 8, color, false);
      if (kind === "alchemy") {
        oval(ctx, left + 25, 91 - progress * 60, 7, 7, "#f9ef9b");
        oval(ctx, left + 25, 91 - progress * 60, 3.5, 3.5, "#fff9d9");
      }
      motes(ctx, left, 110 - progress * 40, progress, color);
    }
    ctx.restore();
  }

  function enemyEffect(ctx, { skill, result }, q) {
    const color = skill.heal ? "#a6f6b7" : skill.drain ? "#e3a3ff" : skill.interruptible ? "#ff9c77" : "#ffd2b0";
    const progress = clamp((q - .16) / .62);
    ctx.save();
    ctx.globalAlpha = pulse(progress);
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.lineWidth = 2.5;
    if (skill.heal) {
      oval(ctx, right, 121, 27 + progress * 20, 10, color, false);
      motes(ctx, right, 114 - 46 * progress, progress, color);
    } else if (skill.drain) {
      const x = result.drained ? left + (right - left) * progress : right - (right - left) * progress;
      motes(ctx, x, 94, progress, color);
      oval(ctx, x, 94, 11, 6, color);
    } else {
      const x = right - (right - left) * progress;
      slash(ctx, x, 102, skill.interruptible ? 75 : 39, .32, color);
      slash(ctx, x - 12, 92, skill.interruptible ? 58 : 29, .58, color);
    }
    ctx.restore();
  }

  function draw(ctx, player, enemy, exchange, elapsed = 0) {
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    backdrop(ctx);
    const p = exchange ? clamp(elapsed / 460) : 0;
    const q = clamp((elapsed - 460) / 480);
    const enemyTurn = exchange && q > 0 && !exchange.result.enemyDefeated && !exchange.result.interrupted;
    const kind = exchange?.kind;
    const rush = kind === "sword" || kind === "rainbow" || kind === "break";
    const impact = exchange?.result.damage ? pulse((p - .48) / .42) : 0;
    const replyImpact = enemyTurn && exchange.result.received ? pulse((q - .48) / .42) : 0;
    const px = left + (rush ? pulse(p) * 62 : 0) - replyImpact * 15;
    const leap = enemyTurn && !exchange.skill.heal && !exchange.skill.drain ? pulse(q) : 0;
    const ex = right - leap * (exchange?.skill.interruptible ? 101 : 72) + impact * 16;
    oval(ctx, px, floor, 26, 5, "#191829aa");
    oval(ctx, ex, floor, 36, 6, "#191829aa");
    ctx.save();
    ctx.translate(px, floor - (rush ? pulse(p) * 13 : 0));
    ctx.rotate(pulse(p) * (rush ? .20 : .08) - replyImpact * .22);
    ctx.scale(1.48, 1.48);
    const reach = pulse(p);
    const [handX, handY] = XiantuCharacters.throwHand(player, 8 + reach * (rush ? 27 : 17), -15 - reach * 22);
    XiantuCharacters.draw(ctx, player, 0, reach > .001 ? { handX, handY, lean: 5 * reach } : null);
    ctx.restore();
    ctx.save();
    ctx.translate(ex, floor - leap * 22 - (enemyTurn && exchange.skill.heal ? pulse(q) * 11 : 0));
    ctx.globalAlpha = exchange?.result.enemyDefeated ? 1 - clamp((p - .53) / .47) : 1;
    ctx.rotate(-leap * .20 + impact * .13);
    ctx.scale(-4.15, 4.15);
    XiantuStationLife.drawEnemy(ctx, enemy, elapsed / 145);
    ctx.restore();
    if (exchange && (q === 0 || kind === "body" || kind === "guard")) {
      playerEffect(ctx, kind, p, enemyTurn, q);
    }
    if (enemyTurn) enemyEffect(ctx, exchange, q);
  }

  function kindFor(player, action) {
    if (action !== "technique") return action;
    const profession = Xiantu.profession(player).key;
    return profession === "sword" ? "rainbow" : profession;
  }

  return { draw, kindFor, names };
})();
