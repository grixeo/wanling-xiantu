"use strict";

const XiantuForecourts = (() => {
  const modelGroups = {
    gatefront: ["山门"],
    garden: ["青竹坞", "竹影驿", "灵药圃", "伏龙坪", "浮云栈", "茶马栈"],
    water: ["野渡机缘", "碧泉谷", "镜月湖", "灵犀涧", "白鹭洲", "天河灵池", "洗剑池", "流霞渡", "返照泉", "玉露泉", "寒蛟潭"],
    terrace: ["藏经阁", "听雪台", "悟道碑", "紫霄观", "鹤鸣台", "星罗阁", "观星崖"],
    mine: ["丹霞洞", "玄铁岭", "星河洞天", "昆仑秘境", "月影矿"],
    grove: ["闭关谷", "栖凰峰", "无尘岛", "青藤窟"],
  };
  const modelThemes = new Map(Object.entries(modelGroups).flatMap(([theme, names]) => names.map((name) => [name, theme])));
  const typeThemes = { start: "garden", land: "garden", study: "terrace", market: "market", battle: "den",
    portal: "array", chance: "treasure", risk: "cinders" };
  const textures = new Map();

  function themeFor(tile) {
    return modelThemes.get(tile.model ?? tile.name) ?? typeThemes[tile.type];
  }

  function makeTexture(theme, variation) {
    const tile = document.createElement("canvas");
    tile.width = 252;
    tile.height = 99;
    const ctx = tile.getContext("2d");
    ctx.scale(3, 3);
    ctx.translate(42, 24);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    function shape(points, fill) {
      ctx.beginPath();
      ctx.moveTo(...points[0]);
      for (const point of points.slice(1)) ctx.lineTo(...point);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }

    function oval(x, y, rx, ry, fill) {
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
    }

    function line(x, y, toX, toY, color, width = 1) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(toX, toY);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }

    function ground(light, dark) {
      ctx.save();
      ctx.translate(0, -8);
      ctx.scale(1, .42);
      const fill = ctx.createRadialGradient(-2, -2, 4, 0, 0, 44);
      fill.addColorStop(0, light + "ef");
      fill.addColorStop(.64, dark + "93");
      fill.addColorStop(1, dark + "00");
      ctx.fillStyle = fill;
      ctx.fillRect(-44, -30, 88, 65);
      ctx.restore();
    }

    function path(dark, light) {
      shape([[-5, -16], [3, -16], [6, 7], [-7, 7]], dark);
      for (let y = -13; y <= 6; y += 5) {
        const half = 3.2 + (y + 13) * .14;
        shape([[-half, y - 1], [half, y - 1.3], [half + .8, y + 1.5], [-half - .8, y + 1.7]], light);
      }
    }

    function crate(x, y, size, color) {
      shape([[x - size, y - 2], [x, y - 5], [x + size, y - 2], [x, y + 1]], color);
      shape([[x - size, y - 2], [x, y + 1], [x, y + 5], [x - size, y + 2]], "#a16641");
      shape([[x, y + 1], [x + size, y - 2], [x + size, y + 2], [x, y + 5]], "#764750");
    }

    function stone(x, y, size, light, dark) {
      oval(x, y + 1, size * 1.2, size * .3, "#27394b49");
      shape([[x - size, y], [x - size * .5, y - size * .93], [x + size * .21, y - size * 1.36],
        [x + size, y - size * .32], [x + size * .7, y + 1]], light);
      shape([[x + size * .21, y - size * 1.36], [x + size, y - size * .32], [x + size * .7, y + 1], [x - size * .1, y]], dark);
    }

    function reed(x, y, size) {
      line(x, y, x - 3 * size, y - 6 * size, "#4a865c", 1.3);
      line(x, y, x + size, y - 8 * size, "#629961", 1.3);
      line(x, y, x + 4 * size, y - 4 * size, "#a8be70", 1.2);
    }

    if (theme === "gatefront") {
      ground("#b3baa0", "#74877d");
      shape([[-7, -17], [7, -17], [16, 8], [-16, 8]], "#5e6a65");
      for (let y = -15; y < 8; y += 4) {
        const half = 7 + (y + 15) * .4;
        shape([[-half, y], [half, y], [half + 1, y + 2.1], [-half - 1, y + 2.1]], "#d6cbb1");
      }
      for (const side of [-1, 1]) {
        const x = 27 * side;
        oval(x, 5, 7, 2, "#526b59");
        stone(x, 3, 5, "#bdc3ae", "#7f8c7c");
        stone(x - side * 5, 5, 3.4, "#c2c7ad", "#899881");
        oval(x + side * 3, -1, 4.3, 2.2, "#709168");
      }
    } else if (theme === "garden") {
      ground("#c1d387", "#789958");
      path("#8c7456", "#e6d4a2");
      const leaf = ["#a9cd65", "#b8d779", "#8cd198"][variation];
      for (const side of [-1, 1]) {
        const x = side * 21;
        shape([[x - 10, -11], [x + 9, -12], [x + 12, 5], [x - 12, 5]], "#9d6a49");
        for (const row of [-8, -3, 2]) {
          line(x - 8, row + 2, x + 8, row + 2, "#684834", 1.2);
          for (const dx of [-6, 0, 6]) {
            oval(x + dx, row, 2.6, 1.5, "#428757");
            oval(x + dx - 1, row - .8, 1.5, 1.1, leaf);
          }
        }
      }
    } else if (theme === "water") {
      ground("#89d9bd", "#439c9e");
      shape([[-35, -10], [-20, -14], [-12, -11], [2, -13], [12, -10], [33, -13], [36, -3],
        [28, 5], [8, 4], [-6, 7], [-26, 6], [-36, 2]], "#478d9b");
      for (const [x, y] of [[-24, -6], [-14, 0], [9, -7], [20, -2], [24, 3]]) line(x, y, x + 7, y, "#9ae3d6", .9);
      shape([[-7, -15], [1, -15], [5, 5], [-5, 5]], "#bd8355");
      for (const y of [-12, -8, -4, 0, 4]) line(-6, y, 3, y - 1, "#efd1a2", 1.4);
      reed(-29, 3, .8); reed(28, 1, 1); reed(22, 4, .7);
    } else if (theme === "market" || theme === "treasure") {
      ground(theme === "market" ? "#ddc28c" : "#c7b383", "#976d57");
      for (const [x, y, half] of [[-30, 2, 3], [-20, 5, 3.5], [-15, -4, 3.7], [13, 2, 4], [22, 4, 3.2], [29, -1, 3.2]]) {
        shape([[x - half, y], [x - half + 2, y - 2], [x + half, y - 2], [x + half - 1, y + 1.5], [x - half, y + 1.6]], "#bea78baf");
      }
      path("#8e7b65", "#e0c5a1");
      crate(-22, -8, 6, "#e2a467"); crate(-24, 1, 5, "#eab987");
      crate(23, -4, 7, theme === "market" ? "#b3b579" : "#eac572");
      for (const [x, y] of [[-25, -9], [-20, -7], [19, -6], [24, -5], [25, 3]]) {
        oval(x, y, 1.7, 1.3, ["#ffcf84", "#fbc7a5", "#8dd7a7"][variation]);
      }
    } else if (theme === "terrace" || theme === "array") {
      const magic = theme === "array";
      ground(magic ? "#a0c8dc" : "#c4b6d8", magic ? "#596d9c" : "#817c9f");
      path("#676a8a", "#dfd7ee");
      for (const x of [-23, 23]) {
        oval(x, -6, 10, 4, magic ? "#4d688d" : "#6d6b89");
        oval(x, -7, 7, 2.7, magic ? "#86e4e8" : "#b6aaca");
        if (magic) {
          shape([[x - 2, -7], [x, -16], [x + 3, -8], [x, -5]], "#c5ffff");
          line(x - 7, 0, x + 6, 2, "#93dbe7", 1);
        } else {
          crate(x, -6, 5, "#ba8e75");
          line(x - 2, -8, x + 4, -7, "#fff2bc", 1.4);
        }
      }
    } else if (theme === "grove") {
      ground("#aacc88", "#5d9979");
      path("#617f6a", "#c7d4ad");
      for (const [x, y] of [[-28, 0], [-19, -5], [-14, 4], [14, 2], [22, -8], [29, 1]]) {
        oval(x, y, 5, 2.6, "#427e69");
        oval(x - 1, y - 1.8, 3.4, 2, "#8ab977");
        oval(x + 1, y - 2.3, 1.25, 1, ["#ffcc91", "#ffc3be", "#d6eaa9"][variation]);
      }
    } else {
      const hot = theme === "cinders";
      const mine = theme === "mine";
      ground(hot ? "#c88374" : mine ? "#99a9bf" : "#b49792", hot ? "#814759" : "#646379");
      path("#636171", hot ? "#cc998e" : "#b6aebd");
      const bright = hot ? "#ffb07d" : mine ? "#9ddfff" : "#c8abb2";
      const dark = hot ? "#a66063" : mine ? "#668fb7" : "#806b80";
      for (const [x, y, size] of [[-28, -5, 5], [-17, 3, 4], [20, -4, 6], [29, 2, 4]]) stone(x, y, size, bright, dark);
      if (hot) {
        line(-31, 3, -20, -1, "#ffca8c", 1.3);
        line(19, 4, 27, 0, "#ffca8c", 1.3);
      }
    }
    return tile;
  }

  function draw(ctx, tile, x, y) {
    const theme = themeFor(tile);
    const variation = [...tile.name].reduce((sum, char) => sum + char.codePointAt(0), 0) % 3;
    const key = theme + variation;
    if (!textures.has(key)) textures.set(key, makeTexture(theme, variation));
    ctx.drawImage(textures.get(key), x - 42, y - 24, 84, 33);
  }

  return { draw };
})();
