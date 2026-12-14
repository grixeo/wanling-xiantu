"use strict";

const XiantuLandmarks = (() => {
  const stone = "#c4d1e4";
  const slate = "#67758f";
  const timber = "#b46e4f";
  const gold = "#ffce77";
  const jade = "#65d9ba";
  const teal = "#39a6a4";
  const navy = "#454a79";
  const coral = "#f0817d";
  const lavender = "#ad97e3";
  const water = "#58cfe3";
  const moss = "#8cbd6c";
  const projects = ([x, y, z]) => [(x - y) * .82, (x + y) * .42 - z];
  const circle = Array.from({ length: 8 }, (_, index) => {
    const angle = (index + .5) * Math.PI / 4;
    return [Math.cos(angle), Math.sin(angle)];
  });
  const square = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

  function meshBuilder(tone = [0, 0, 0], roofStyle = 0) {
    const polygons = [];

    function surface(points, color, depthBias = 0) {
      const pixels = points.map(projects);
      const area = pixels.reduce((sum, [x, y], index) => {
        const [nextX, nextY] = pixels[(index + 1) % pixels.length];
        return sum + x * nextY - y * nextX;
      }, 0);
      if (area < .02) return;
      const [a, b, c] = points;
      const u = b.map((value, index) => value - a[index]);
      const v = c.map((value, index) => value - a[index]);
      const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const light = (normal[0] * .47 - normal[1] * .21 + normal[2] * .84) / Math.hypot(...normal);
      const brightness = .76 + .29 * light;
      const tint = color.match(/[\da-f]{2}/gi).map((part, index) =>
        Math.max(0, Math.min(255, Math.round((parseInt(part, 16) + tone[index]) * brightness))));
      const depth = points.reduce((sum, [x, y, z]) => sum + x + y + z * .84, 0) / points.length + depthBias;
      polygons.push({ pixels, color: "rgb(" + tint.join(",") + ")", depth });
    }

    function prism(ring, x, y, z, width, depth, height, color, taper = 1, lean = 0) {
      const bottom = ring.map(([u, v]) => [x + u * width / 2, y + v * depth / 2, z]);
      const top = ring.map(([u, v]) => [x + lean + u * width * taper / 2, y + v * depth * taper / 2, z + height]);
      for (let index = 0; index < ring.length; index++) {
        const next = (index + 1) % ring.length;
        surface([bottom[index], bottom[next], top[next], top[index]], color);
      }
      surface(top, color);
    }

    return {
      polygons,
      surface,
      roof: (color) => {
        const shift = [[0, 0, 0], [40, -18, 3], [-21, 7, 41], [24, 4, -22], [2, -14, 23]][roofStyle];
        return "#" + color.slice(1).match(/../g).map((channel, i) => Math.min(255, Math.max(0,
          parseInt(channel, 16) + shift[i])).toString(16).padStart(2, "0")).join("");
      },
      box: (...args) => prism(square, ...args),
      round: (x, y, z, radius, height, color, taper = 1, lean = 0) =>
        prism(circle, x, y, z, radius * 2, radius * 2, height, color, taper, lean),
    };
  }

  function pool(m, color = water) {
    m.box(0, 0, 0, 29, 21, 3, slate);
    m.box(0, 0, 3, 24, 15, .6, color);
    for (const edge of [-1, 1]) {
      m.box(edge * 13.5, 0, 3, 2.9, 21, 3, stone);
      m.box(0, edge * 9.1, 3, 24, 2.8, 3, stone);
    }
    m.box(2, 4, 3.62, 8, .85, .12, "#d1faff");
    m.box(-7, -4, 3.62, 5, .65, .12, "#ccf6ff");
    for (const [x, y] of [[-10, 5], [7, -5]]) {
      m.round(x, y, 3.63, 2, .24, "#6cae8e");
      m.round(x + .5, y, 3.87, .7, .43, "#f7c6b2", .53);
    }
  }

  function sword(m, x, y, z, height) {
    m.box(x, y, z, 3.1, 1.6, height, "#d4eaf7");
    m.box(x, y, z + height, 8, 2.3, 1.9, gold);
    m.box(x, y, z + height + 2, 1.9, 1.7, 4.1, navy);
    m.round(x, y, z + height + 6, 1.5, 1.8, gold, .75);
  }

  function gate(m, x = 0, y = 0, roof = teal) {
    m.box(x, y, 0, 26, 9, 3, stone);
    for (const side of [-1, 1]) {
      m.box(x + side * 8, y, 3, 3.4, 3.6, 17, timber);
      m.round(x + side * 7, y + 3, 11, 2.4, 4.3, gold);
    }
    m.box(x, y, 19, 25, 6, 3.5, coral);
    m.box(x, y, 22.5, 29, 12, 5.8, roof, .53);
    m.box(x, y, 15, 8, 7, 3.5, navy);
  }

  function hall(m, x, y, size, roof, floors = 1) {
    m.box(x, y, 0, size + 6, size + 4, 2.5, stone);
    for (let floor = 0; floor < floors; floor++) {
      const width = size - floor * 4;
      const z = floor * 13 + 2.5;
      m.box(x, y, z, width, width - 3, 8, timber);
      m.box(x + width / 2, y, z + 1, .6, width * .31, 5.5, gold);
      m.box(x, y + (width - 3) / 2, z + 1, width * .3, .6, 5.5, gold);
      m.box(x, y, z + 8, width + 7, width + 3, 1.6, navy);
      m.box(x, y, z + 9.6, width + 7, width + 3, 5.6, m.roof(roof), .42);
      m.box(x, y, z + 15.2, width * .5, 1.3, .95, gold, .65);
      for (const side of [-1, 1]) {
        m.box(x + side * width * .38, y + (width - 3) / 2, z, 1.4, 1.7, 8.6, "#9c5345");
        m.round(x + side * (width / 2 + 1), y + (width - 3) / 2, z + 4.5, 1.2, 2.5, "#ffc286", .7);
      }
    }
  }

  function mountainGate(m, _, site) {
    const celestial = site === "太虚门";
    const limestone = celestial ? "#cbd9df" : "#d9d2b6";
    const masonry = celestial ? "#8399b4" : "#9a9b91";
    const charcoal = "#4a5353";
    const vermilion = celestial ? "#795e9e" : "#9e423d";
    const bronze = celestial ? "#bcd8f1" : "#d6ad69";
    const frontFace = (y, profile, color) => m.surface(profile.map(([x, z]) => [x, y, z]), color);

    // Successive treads lead from the near arch to the hall's higher terrace.
    for (let step = 0; step < 13; step++) {
      const y = 20 - step * 2.4;
      const top = 1.3 + step * 1.14;
      const width = 24 - step * .42;
      m.box(0, y, 0, width, 2.55, top, step % 3 ? limestone : masonry);
      if (step > 4) for (const side of [-1, 1]) {
        m.box(side * (width / 2 + .75), y, top - 1, 2.25, 2.45, 2.1, masonry);
      }
    }
    m.box(0, -16, 0, 29, 17, 15.4, masonry, .92);
    m.box(0, -16, 15.1, 32, 19, 1.6, limestone);
    for (const [x, y, height] of [[-16, -12, 14], [14, -12, 16], [-17, -19, 19], [16, -18, 17]]) {
      rocks(m, x, y, height, "#727e76");
    }

    m.box(0, -17, 16.7, 23, 13.5, 11.4, "#e5ceb3");
    for (const x of [-10, -6, 6, 10]) m.box(x, -10.2, 16.7, 1.4, 1.8, 12, vermilion);
    m.box(0, -10, 16.7, 9.6, 1.2, 10.7, charcoal);
    m.box(0, -9.2, 24.3, 5, 1, 2.3, bronze);
    m.box(0, -16.4, 27.9, 28, 16, 1.7, charcoal);

    // Widen and lift the outer corners of the eaves while keeping a narrow ridge.
    const roofTone = celestial ? ["#61598d", "#786ba9", "#6b6097", "#8979ae"] : ["#456767", "#537772", "#496d68", "#5b7f76"];
    for (let strip = 0; strip < 12; strip++) {
      const a = -1 + strip / 6;
      const b = a + 1 / 6;
      const ridge = (u) => [u * 13, -17, 39 + Math.abs(u) ** 4 * 2];
      const edge = (u, side) => [u * 18, -17 + side * 9.2, 30 + Math.abs(u) ** 4 * 3.7];
      const [ra, rb] = [ridge(a), ridge(b)];
      const [fa, fb] = [edge(a, 1), edge(b, 1)];
      m.surface([edge(a, -1), edge(b, -1), rb, ra], "#384f58");
      m.surface([ra, rb, fb, fa], roofTone[strip % roofTone.length]);
      m.surface([[fa[0], fa[1], fa[2] - .8], fa, fb, [fb[0], fb[1], fb[2] - .8]], bronze);
    }
    m.box(0, -17, 39.1, 26, 1.5, 1.3, bronze);
    for (const side of [-1, 1]) {
      m.round(side * 12.5, -17, 40, 1.25, 2.7, bronze, .24, side * .85);
      m.box(side * 11, 9, 1, 5.1, 6, 3, masonry);
      m.box(side * 11, 9, 3.8, 3.8, 4.4, 19.6, limestone);
      m.box(side * 11, 9, 21.9, 5.3, 6, 2.6, masonry);
      m.round(side * 11, 9, 25, 2.2, 4.2, charcoal, .15);
      m.round(side * 11, 9, 28.9, 1.05, 1.6, bronze, .4);
      const a = side * 12.4 - 1.1;
      const b = side * 12.4 + 1.1;
      frontFace(11.6, [[a, 7], [a, 21], [b, 21], [b, 6], [side * 12.4, 8]], vermilion);
      m.box(side * 14, 17.5, 0, 3.5, 4.2, 1.8, masonry);
      m.round(side * 14, 17.5, 1.8, .95, 5.3, charcoal);
      m.box(side * 14, 17.5, 7, 3, 3, 3, bronze);
      m.box(side * 14, 17.5, 10, 4.9, 4.9, 1.75, "#686958", .34);
    }
    m.box(0, 9, 20.1, 25, 5.1, 4, limestone);
    m.box(0, 9, 24.1, 28.5, 6.7, 1.4, charcoal);
    m.box(0, 11.7, 20.8, 8.2, .8, 2.9, charcoal);
    frontFace(12.15, [[-1.7, 22], [0, 23.2], [1.7, 22], [0, 21]], bronze);
    frontFace(11.7, [[-9.3, 15.8], [-9.3, 20.2], [9.3, 20.2], [9.3, 15.8], [6.4, 17.2],
      [4.3, 19.1], [0, 18.3], [-4.3, 19.1], [-6.4, 17.2]], vermilion);

    for (const [x, y, tilt] of [[-19, 5, -1], [18, -1, 1]]) {
      if (celestial) {
        crystal(m, x, y, 13.5, "#a6b3ed");
        crystal(m, x - tilt * 5, y + 2, 7, "#cbcef4");
        continue;
      }
      m.round(x, y, 0, 1.5, 15, "#695143", .48, tilt * 2.9);
      for (const [dx, dy, z, radius, color] of [[-3, 1, 8, 3.5, "#486c5b"], [3, -1, 11, 4.8, "#557d63"],
        [0, -1, 14, 4.7, "#3c685e"], [3, 0, 17, 3.5, "#70916b"]]) {
        m.box(x + tilt * dx / 2, y + dy, z, Math.abs(dx) + 2, 1.4, 1.1, "#695143", .8);
        m.round(x + tilt * dx, y + dy, z, radius, 2.8, color, .65);
      }
    }
  }

  function bamboo(m, x, y, height) {
    m.round(x, y, 0, 1.55, height, "#5fa05b", .82);
    m.round(x, y, height * .45, 2, 1, jade);
    m.box(x + 2.8, y, height * .67, 7, 1.8, 1.6, moss, .51);
    m.box(x - 2.4, y + 2, height * .87, 6, 2, 1.6, jade, .58);
  }

  function rocks(m, x, y, height, color = slate) {
    m.round(x, y, 0, 8, height, color, .35, -2);
    m.round(x + 8, y + 4, 0, 4.8, height * .55, stone, .57);
    m.round(x - 5, y + 4, 0, 3.4, height * .28, "#a7aa95", .61);
  }

  function crystal(m, x, y, size, color) {
    m.round(x, y, 0, size * .3, size * .7, color, .71, -1);
    m.round(x - 1, y, size * .7, size * .213, size * .38, color, .04, -1);
  }

  function chest(m, x = 0, y = 0, z = 0, color = timber) {
    m.box(x, y, z, 17, 11, 7, color);
    m.box(x, y, z + 7, 18, 12, 3.6, color, .77);
    for (const side of [-1, 1]) m.box(x + side * 5.7, y, z + 6.2, 1.6, 12.5, 2, gold);
    m.box(x, y + 5.6, z + 3.6, 3.2, 1.1, 3.7, gold);
  }

  function trace(m, [ax, ay], [bx, by], z, width, color, depthBias = 0) {
    const length = Math.hypot(bx - ax, by - ay);
    const dx = (ay - by) * width / (2 * length);
    const dy = (bx - ax) * width / (2 * length);
    m.surface([[ax - dx, ay - dy, z], [bx - dx, by - dy, z], [bx + dx, by + dy, z], [ax + dx, ay + dy, z]], color, depthBias);
  }

  const portalStyles = {
    "沧海遁阵": ["#79e5ed", "#507e8d", 3, 12], "银河传阵": ["#cac4ff", "#655e9c", 4, 16],
    "竹林遁阵": ["#aff6c1", "#4e8978", 3, 10], "太虚传阵": ["#a5f2ec", "#577aa8", 4, 18],
    "星门传阵": ["#e3baf8", "#625186", 5, 17], "归云传阵": ["#d8f2ff", "#7f9aaf", 3, 14],
    "还真传阵": ["#ffd795", "#a07668", 4, 11],
  };

  function portal(m, baseName, siteName) {
    const [glow, base, pillars, height] = portalStyles[siteName] ?? portalStyles[baseName];
    m.round(0, 0, 0, 16, 2.7, base);
    m.round(0, 0, 2.7, 14.4, 1.2, stone);
    m.round(0, 0, 3.9, 12.8, .45, base);
    for (const [radius, width] of [[11, .47], [8.3, .8], [3, .72]]) {
      for (let step = 0; step < circle.length; step++) {
        const point = circle[step].map((value) => value * radius);
        const next = circle[(step + 1) % circle.length].map((value) => value * radius);
        trace(m, point, next, 4.4, width, glow, 17);
        if (radius === 8.3) trace(m, point, circle[step].map((value) => value * 3), 4.43, .38, glow, 17);
      }
    }
    m.box(0, 13.8, .6, 8, 5, 1.8, stone);
    m.box(0, 11.9, 2.3, 7, 3.5, 1.6, stone);
    for (let i = 0; i < pillars; i++) {
      const angle = Math.PI * (1.04 + i / (pillars - 1) * .92);
      const x = Math.cos(angle) * 12.1;
      const y = Math.sin(angle) * 11;
      const top = 6 + height - (i % 2) * 3;
      m.round(x, y, 4, 2.8, 2.1, base);
      m.box(x, y, 6, 3.1, 3.1, top - 6, stone, .66);
      m.box(x, y + 1.4, 8, 1.1, .56, (top - 8) * .6, glow, .78);
      crystal(m, x, y, 4.5 + (i % 2), glow);
      m.round(x, y, top, 1.85, 3.1, glow, .18);
    }
    m.round(0, 0, 9.5, 2.6, 4.7, glow, .25, -.35);
    if (baseName === "竹林遁阵") { bamboo(m, -14, -3, 17); bamboo(m, 14, 3, 14); }
  }

  function market(m, courtyard, style) {
    m.box(0, 0, 0, 35, 28, 1.25, courtyard ? "#a1bcbc" : "#bc9c76");
    for (const x of [-12, -7, -2, 3, 8, 13]) m.box(x, 11, 1.27, 3.8, 4.9, .35, "#ded0aa");
    const awnings = courtyard ? ["#886aae", "#57b3ae", "#d99091"] : ["#ce6465", "#559cb1", "#e6ac60"];
    const stalls = [[-10, -6], [8, -7], [courtyard ? 9 : -9, 6]];
    stalls.forEach(([x, y], index) => {
      const dye = awnings[(index + style % awnings.length) % awnings.length];
      const roof = 11.7 + (index % 2) * 1.15;
      m.box(x, y, 1.3, 10.7, 7.8, 2, "#926747");
      m.box(x, y + .5, 4.7, 10.4, 5.6, 1.15, "#d49f68");
      for (const side of [-1, 1]) for (const end of [-1, 1]) {
        m.box(x + side * 4.7, y + end * 3.3, 3, .88, .9, roof - 3, "#825742");
      }
      for (let strip = 0; strip < 5; strip++) {
        const left = x - 6.5 + strip * 2.6;
        const right = left + 2.6;
        const color = strip % 2 ? "#f3d9aa" : dye;
        m.surface([[left, y - 5.2, roof + .6], [right, y - 5.2, roof + .6],
          [right, y + 5.1, roof - 1], [left, y + 5.1, roof - 1]], color);
        m.box((left + right) / 2, y + 5.1, roof - 1.6, 2.6, .65, .7, color);
      }
      for (let goods = 0; goods < 3; goods++) {
        const gx = x - 3.4 + goods * 3.35;
        if (index === 1) m.box(gx, y + 2, 5.86, 2.5, 2.1, 1.1, ["#9f6e9d", "#d68372", "#81a9ae"][goods]);
        else m.round(gx, y + 2, 5.86, .9 + goods * .13, 1.8, ["#f7ae75", "#8fbc83", "#ead6a6"][goods], .61);
      }
    });
    for (const [x, y, dye] of [[courtyard ? -12 : 12, 8, "#ae7e55"], [3, 11, "#c58f62"]]) {
      m.box(x, y, 1.3, 4.6, 3.5, 2.9, dye);
      m.box(x, y, 4.2, 4.9, 3.7, .55, "#dac197");
      m.box(x, y + 1.8, 1.7, .7, .45, 2.45, "#efd1a1");
    }
    m.round(0, -12, 1.3, .7, 13, timber);
    m.box(0, -12, 12.6, 4.5, 1.7, .7, timber);
    m.round(2, -12, 9.7, 1.4, 2.8, "#f7a763", .58);
  }

  function cavern(m, color, dark, highlight, ridge = 23) {
    m.round(0, 1.5, 0, 15.4, 2, dark, .94);
    m.box(0, -5.6, 1.9, 19, 1.8, ridge * .64, "#392f42", .8);
    for (const side of [-1, 1]) {
      m.round(side * 9.2, -1, 1.6, 7.1, ridge * (side === 1 ? .81 : .96), color, .57, side * -2.5);
      m.round(side * 13, 5, 1, 4.4, 8 + side * 1.2, highlight, .4);
    }
    m.box(0, -1.9, ridge * .55, 22, 10, 7, color, .57);
    m.round(-2, -1, ridge * .72, 6.1, ridge * .29, highlight, .23, -1.3);
    m.surface([[-7.2, 4.4, 2.2], [-6.9, 4.4, 9.7], [-3.5, 4.4, 13.6], [0, 4.4, 14.7],
      [3.7, 4.4, 13], [6.8, 4.4, 8.5], [7.2, 4.4, 2.2]], "#302a36");
    m.box(0, 7.1, 1.4, 9, 10, .65, "#74636b");
  }

  function lair(m, name) {
    if (name === "诛邪阵") {
      cavern(m, "#65798c", "#52596c", "#b5c9d4", 27);
      m.box(-10, 7, 2, 2.8, 3.1, 11, "#bcc6ce", .73);
      m.box(10, 5, 2, 2.6, 3.1, 6, "#c1c4cf", .62, 1);
      for (let i = 0; i < 3; i++) trace(m, [-5 + i * 2.6, 11], [-2 + i * 2.6, 7], 2.12, .7, "#e5beac");
    } else if (name === "云桥机缘") {
      m.round(0, 0, 0, 16, 2, "#93a6b2");
      for (const [x, y, h] of [[-10, 0, 10], [9, .2, 16], [-3, -7, 18], [7, -6, 13]]) {
        m.box(x, y, 2, 6, 6.5, h, "#a8bbba", .8, h % 2 ? -1.4 : 1.5);
        m.box(x, y + 2.8, 3, 2.2, 1, 4, "#75c2bf", .65);
      }
      m.box(0, 0, 2, 10, 8.5, 3.2, "#646f7f");
      m.round(0, 0, 5.2, 4.2, 9.7, "#758c8e", .69);
      m.box(0, 4, 10, 4.5, 1, 1.4, "#baf4df");
      crystal(m, -8, 8, 7, jade);
    } else if (name === "青藤窟") {
      cavern(m, "#638473", "#566c63", "#92a97d", 25);
      for (const side of [-1, 1]) {
        bamboo(m, side * 14, 5, 15 + side * 4);
        for (let i = 0; i < 3; i++) {
          m.box(side * (10 - i * 2.3), 3.6 + i * 1.3, 14 - i * 4, 2.2, 1.7, 5, "#477b58", .74, side * -1.9);
          m.box(side * (11 - i * 2.5), 4.9 + i * 1.3, 13 - i * 4, 3, 2.3, .8, moss, .4);
        }
      }
    } else if (name === "寒蛟潭") {
      m.round(0, 2, 0, 16, 2.4, "#5f91a5");
      m.round(0, 4, 2.4, 13, .5, "#5fb8d4");
      for (const [x, y, h] of [[-10, -2, 18], [6, -7, 25], [13, 1, 16]]) rocks(m, x, y, h, "#79a8b5");
      trace(m, [-10, 7], [-4, 8], 2.97, .65, "#b5e8ee");
      trace(m, [2, 10], [9, 10], 2.97, .53, "#b5e8ee");
      m.round(-3, 4, 2.9, 4.2, 8, "#4b919a", .52, 2.2);
      m.box(-1, 3.6, 10.5, 4, 2.5, 4.7, "#85c4c0", .4, -2.4);
      crystal(m, 7, 7, 7, "#aadaeb");
    } else {
      cavern(m, "#9a6970", "#6d515f", "#d89480", 23);
      crystal(m, -13, 4, 9, "#ffb275"); crystal(m, 11, 4, 12, "#e78e7d");
      m.round(6, 7, 2, 2.2, 1.5, "#ad7969");
      m.round(6.5, 7, 3.5, 1, 3.4, "#ffe4a5", .12, -.5);
    }
  }

  function bird(m, x, y, z, color) {
    m.round(x, y, z, 3.7, 5.5, color, .63, 1.1);
    m.round(x + 2, y - 1, z + 4, 1.35, 7.1, color, .9, 2.1);
    m.round(x + 4.1, y - 1, z + 10.6, 2.4, 3.1, color, .66);
    m.box(x + 6.5, y - 1, z + 11.6, 3.4, 1.4, 1.1, gold, .19, 1.3);
    m.box(x - 3, y + 1, z + 2.6, 7, 4, 3, color, .38, -3);
  }

  const models = {
    "山门": mountainGate,
    "青竹坞": (m) => { hall(m, 3, 0, 12, moss); bamboo(m, -8, -4, 24); bamboo(m, -8, 4, 20); },
    "野渡机缘": (m) => {
      m.box(0, 0, 0, 30, 19, 2.5, water);
      m.box(1, 3, 2.5, 21, 8, 3, timber, .83);
      m.box(1, 3, 5.4, 15, 4.3, 1, gold);
      m.box(-6, -6, 2.5, 17, 4, 3, timber);
      m.box(9, 3, 5.4, 2, 3, 9, timber);
    },
    "碧泉谷": (m) => {
      pool(m); rocks(m, -8, -5, 21, moss);
      m.box(-4, -1, 4, 4.4, 3.5, 14, water);
      m.box(-7, -2, 18, 5.5, 5.2, 1, "#bdf9f4");
    },
    "竹影驿": (m) => { hall(m, 0, 0, 16, coral); bamboo(m, -10, 8, 20); m.box(8, 5, 0, 6, 5, 5, gold); },
    "藏经阁": (m) => { hall(m, 0, -2, 17, navy, 2); m.box(9, 7, 0, 11, 6, 3.6, gold); m.round(8, 8, 3.6, 2.4, 3, coral); },
    "丹霞洞": (m) => {
      m.round(-6, 0, 0, 9, 22, "#d78175", .64);
      m.round(6, 0, 0, 9, 22, "#e89c79", .63);
      m.box(0, 0, 16, 16, 9, 8, "#edab87", .69);
      m.round(0, 7, 1, 3.9, 4.8, gold, .72);
    },
    "坊市": (m, style) => market(m, false, style),
    "玄铁岭": (m) => { rocks(m, -6, 0, 18, navy); crystal(m, 4, 3, 15, "#7196bf"); crystal(m, 10, -3, 12, slate); },
    "云海机缘": (m) => {
      m.round(-8, 0, 0, 10, 4, "#e7e8fb", .84);
      m.round(7, 3, 0, 9, 5, "#f6f1ff", .82);
      m.round(1, -4, 0, 10, 8, "#d3e1f9", .76);
      chest(m, 1, 0, 7, lavender);
    },
    "听雪台": (m) => {
      m.round(0, 0, 0, 14, 5.5, slate); m.round(0, 0, 5.5, 13.1, 1.4, "#f2f5ff");
      gate(m, 0, -3, "#bcdcf1");
    },
    "落霞石": (m) => lair(m, "落霞石"),
    "诛邪阵": (m) => lair(m, "诛邪阵"),
    "镜月湖": (m) => {
      pool(m, "#7b9cdb"); m.round(-7, -4, 4, 5.7, 13, "#f6dfa8", .97);
      m.round(-4, -2, 7, 4, 10, "#7b9cdb", .93);
    },
    "闭关谷": (m) => {
      rocks(m, -7, 0, 25, slate);
      m.box(7, 2, 0, 10, 10, 5, stone);
      m.round(7, 2, 5, 4.7, 2.1, lavender, .84);
      bamboo(m, 7, -5, 19);
    },
    "灵犀涧": (m) => {
      m.box(0, 0, 0, 28, 18, 2.6, water);
      rocks(m, -8, 1, 19, moss); rocks(m, 9, -3, 15, teal);
      m.box(0, -2, 4, 16, 4.5, 3, timber);
    },
    "浮岛机缘": (m) => {
      m.round(0, 0, 0, 5.9, 10, slate, 1.8);
      m.round(0, 0, 10, 10.5, 2.2, moss);
      chest(m, 0, 0, 12.2, navy);
    },
    "栖凰峰": (m) => { rocks(m, -3, 0, 18, "#b6808c"); bird(m, -3, 0, 17, "#f59a58"); },
    "白鹭洲": (m) => {
      m.round(0, 0, 0, 15, 2.2, water); m.round(0, 4, 2.2, 8.9, 1.1, "#b6d18b");
      bird(m, -4, 2, 3.4, "#f8f6e7"); bird(m, 7, -4, 2.2, "#fff6e4");
    },
    "悟道碑": (m) => {
      m.box(0, 0, 0, 23, 13, 4.5, slate);
      m.box(0, -1, 4.5, 12, 5.5, 23, stone, .81);
      m.box(0, 1.8, 13, 7, .3, 8, lavender);
      m.box(0, 2, 20, 4.3, .4, 1.7, gold);
    },
    "紫霄观": (m) => { hall(m, 0, -2, 18, lavender, 2); m.box(8, 8, 0, 6, 5, 5, gold); },
    "渡劫台": (m) => {
      m.round(0, 0, 0, 15, 4.1, slate); m.round(0, 0, 4.1, 11.2, .9, lavender);
      m.box(2, 0, 5, 4, 2.8, 10, gold, .55, 3);
      m.box(2, 0, 15, 9, 3, 3.3, gold);
      m.box(0, 0, 18.3, 4.2, 3, 11, "#ffec9b", .42, -4);
    },
    "无尘岛": (m) => { m.round(0, 0, 0, 13.5, 4, "#a8d7ba"); hall(m, 0, -2, 12, jade); bamboo(m, 10, 3, 16); },
    "沧海遁阵": (m, _, site) => portal(m, "沧海遁阵", site),
    "星河洞天": (m) => {
      rocks(m, -7, 1, 24, navy); rocks(m, 8, 0, 20, lavender);
      m.box(0, -3, 15, 16, 8, 9, navy, .78);
      crystal(m, 1, 4, 13, "#9fd6fc");
    },
    "银河传阵": (m, _, site) => portal(m, "银河传阵", site),
    "天河灵池": (m) => { pool(m); m.round(-5, -3, 4, 5, 6, jade, .68); crystal(m, -5, -3, 15, water); m.round(7, 4, 4, 4, 1, coral); },
    "昆仑秘境": (m) => { rocks(m, -9, -3, 30, stone); rocks(m, 9, -5, 24, "#a9c3dd"); gate(m, 0, 2, "#a4bee9"); },
    "洗剑池": (m) => { pool(m); sword(m, -7, 1, 3.6, 12); sword(m, 4, -4, 3.6, 17); },
    "鹤鸣台": (m) => { m.round(0, 0, 0, 13, 5.6, stone); m.round(0, 0, 5.6, 9, .8, teal); bird(m, 0, 0, 6.4, "#fff7e9"); },
    "竹林遁阵": (m, _, site) => portal(m, "竹林遁阵", site),
    "云桥机缘": (m) => lair(m, "云桥机缘"),
    "灵药圃": (m) => {
      m.box(0, 0, 0, 28, 18, 3, timber);
      for (const y of [-4, 4]) {
        m.box(0, y, 3, 25, 5.5, 2, moss);
        for (const x of [-8, 0, 8]) {
          m.round(x, y, 5, 2, 5, teal, .7);
          m.round(x, y, 10, 3, 2.6, y > 0 ? coral : gold, .6);
        }
      }
    },
    "观星崖": (m) => {
      rocks(m, -3, 0, 13, navy);
      m.round(-3, 0, 13, 2, 8, gold, .63);
      m.box(-3, 0, 20, 13, 4, 3.8, lavender, .66, 2);
      m.round(5, -3, 24, 2.7, 2.5, gold, .74);
    },
    "伏龙坪": (m) => {
      m.round(0, 0, 0, 13, 3, slate);
      m.box(-2, 1, 3, 17, 5, 3, teal, .85);
      m.box(6, -1, 6, 8, 6, 5, jade, .76);
      m.round(9, -2, 10, 1.5, 4, gold, .2);
      m.round(6, 0, 10, 1.5, 4, gold, .2);
    },
    "浮云栈": (m) => {
      m.round(-5, 1, 0, 10, 4, "#e6eeff");
      m.round(7, 3, 0, 8, 4, "#f8f1ff");
      hall(m, 2, -4, 12, "#83b7e5");
    },
    "洗髓台": (m) => {
      m.round(0, 0, 0, 14, 3, slate);
      m.round(0, 0, 3, 11, 2, stone);
      m.round(0, 0, 5, 6, 2, jade);
      crystal(m, 0, 0, 18, "#9ceee6");
    },
    "霜林秘宝": (m) => {
      m.box(0, 0, 0, 28, 19, 2, "#deedff");
      crystal(m, -9, 4, 21, water);
      crystal(m, 8, -6, 17, "#abc5ee");
      chest(m, 0, 2, 2, navy);
    },
    "青藤窟": (m) => lair(m, "青藤窟"),
    "星罗阁": (m) => {
      hall(m, 0, -2, 16, "#526ab4", 2);
      m.round(0, -2, 30, 2.8, 3.4, gold, .63);
      m.box(9, 5, 0, 6, 6, 4, lavender);
    },
    "流霞渡": (m) => {
      m.box(0, 0, 0, 29, 18, 2, "#77b6e6");
      m.box(-4, 2, 2, 18, 6, 3, timber, .77);
      m.box(-4, 2, 5, 2, 2, 14, timber);
      m.box(0, 2, 9, 9, 1.4, 10, coral, .45, -3);
      m.box(8, 2, 2, 8, 4, 4, stone);
    },
    "返照泉": (m) => {
      pool(m, "#82bfcf");
      m.round(0, -3, 4, 4, 10, gold, .57);
      m.round(0, -3, 14, 2.9, 4, "#ffc198", .73);
    },
    "茶马栈": (m) => {
      hall(m, -2, -2, 14, "#b37d53");
      m.box(8, 6, 0, 7, 8, 6, slate);
      m.round(8, 6, 6, 2.7, 2, gold, .75);
    },
    "云外坊市": (m, style) => market(m, true, style),
    "玉露泉": (m) => {
      pool(m, "#63dbbc");
      rocks(m, -7, -4, 14, jade);
      m.round(5, 1, 4, 5, 5, stone, .57);
      m.round(5, 1, 9, 2, 3, water, .75);
    },
    "寒蛟潭": (m) => lair(m, "寒蛟潭"),
    "月影矿": (m) => {
      rocks(m, -7, 0, 22, navy);
      m.box(0, -4, 0, 19, 7, 4, slate);
      crystal(m, 7, 0, 20, "#a6acef");
      crystal(m, 10, 6, 11, "#b4e7ed");
    },
    "灵火祭台": (m) => {
      m.round(0, 0, 0, 13, 4, navy);
      m.round(0, 0, 4, 9, 4, stone, .8);
      m.round(0, 0, 8, 5, 9, "#fa9262", .74);
      m.round(1, 0, 17, 3.7, 7, gold, .09, -2);
    },
  };

  const geometry = new Map();
  const miniatures = new Map();
  const buildings = new Set(["山门", "青竹坞", "竹影驿", "藏经阁", "坊市", "听雪台", "紫霄观", "无尘岛",
    "昆仑秘境", "浮云栈", "星罗阁", "茶马栈", "云外坊市"]);
  const waterside = new Set(["野渡机缘", "碧泉谷", "镜月湖", "灵犀涧", "白鹭洲", "天河灵池", "洗剑池", "流霞渡", "玉露泉", "返照泉"]);

  function siteDetails(m, name, type, style) {
    if (name === "山门") return;
    const side = style & 1 ? 1 : -1;
    const x = side * (9 + (style >>> 3) % 5);
    const y = 7.5 + (style >>> 9) % 4;
    const accent = ["#dd9a79", "#91b7b3", "#cab08b", "#a9a0bf"][(style >>> 6) % 4];
    if (waterside.has(name)) {
      for (let step = 0; step < 3; step++) {
        m.round(x - side * step * 3.6, y + step * 1.5, .3, 1.7 + step * .2, 1.2, "#b7c6bd", .72);
      }
      for (const dx of [-1.8, .3, 2.25]) m.round(-x + dx, y - 1, 1, .4, 4.5 + Math.abs(dx), "#8da372", .47, dx * .5);
    } else if (type === "portal") {
      m.round(x, y, .2, 2.1, 1.6, slate);
      m.box(x, y, 1.8, 2, 1.8, 3.8, accent, .63);
      m.round(x, y, 5.6, 1.15, 1.5, "#e2e8cd", .29);
    } else if (type === "market") {
      m.box(x, y + 3, 1.3, 5.4, 2.8, 1.5, accent);
      m.round(x - 1.4, y + 3, 2.8, .65, 1.1, "#edc897", .72);
      m.round(x + 1.2, y + 3, 2.8, .75, 1.5, "#a8c4a2", .57);
    } else if (type === "battle" || type === "risk") {
      crystal(m, x + side * 2, y, 3.6 + (style % 4), accent);
      m.round(-x, y, 0, 1.75, 1.6, "#b6aa9f", .52);
    } else if (buildings.has(name) || type === "study") {
      for (let step = 0; step < 3; step++) m.box(0, 11 - step * 1.5, 0, 7 - step * .35, 1.7, 1.15 + step * .55, "#bbbcad");
      m.round(x, y, 0, 1.35, 5.35, accent, .57);
      m.box(x, y, 5, 2.2, 2.2, 1.5, gold, .71);
    } else if (type === "chance") {
      m.round(x, y, 0, 1.55, 4.3, accent, .61);
      m.box(-x, y - 2, 0, 3, 2.2, 1.55, "#f1ce95", .65);
    } else {
      m.round(x, y, 0, 2.9, 1.8, "#789677", .69);
      m.round(x + side * 1.2, y - .6, 1.8, 1.8, 2, accent, .55);
      m.box(-x, y - 1, 0, 3.7, 2.4, 2, "#b8aa95", .8);
    }
  }

  function remember(cache, key, value) {
    if (cache.size >= 160) cache.delete(cache.keys().next().value);
    cache.set(key, value);
    return value;
  }

  function siteArt(name, tile) {
    const site = tile?.originalName || tile?.name || name;
    const key = name + "/" + (tile?.type ?? "") + "/" + site;
    if (geometry.has(key)) return geometry.get(key);
    let style = 2166136261;
    for (const char of key) style = Math.imul(style ^ char.codePointAt(0), 16777619) >>> 0;
    const tone = name === "山门" ? undefined : [style % 19 - 9, (style >>> 8) % 17 - 8, (style >>> 16) % 19 - 9];
    const mesh = meshBuilder(tone, (style >>> 14) % 5);
    models[name](mesh, style, site);
    siteDetails(mesh, name, tile?.type, style);
    mesh.polygons.sort((a, b) => a.depth - b.depth);
    const bounds = mesh.polygons.reduce(([left, top, right, bottom], { pixels }) => {
      for (const [x, y] of pixels) {
        left = Math.min(left, x); top = Math.min(top, y);
        right = Math.max(right, x); bottom = Math.max(bottom, y);
      }
      return [left, top, right, bottom];
    }, [Infinity, Infinity, -Infinity, -Infinity]);
    return remember(geometry, key, { key, polygons: mesh.polygons, bounds });
  }

  function drawArt(ctx, art, x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    for (const { pixels, color } of art.polygons) {
      ctx.beginPath();
      pixels.forEach(([px, py], index) => index ? ctx.lineTo(px, py) : ctx.moveTo(px, py));
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.strokeStyle = color;
      ctx.lineWidth = .46;
      ctx.stroke();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawTile(ctx, name, x, y, scale = 1, tile) {
    if (XiantuStationArt.draw(ctx, tile, x, y + 4 * scale, 43 * scale)) return;
    const art = siteArt(name, tile);
    let miniature = miniatures.get(art.key);
    if (!miniature) {
      const cache = document.createElement("canvas");
      const [left, top, right, bottom] = art.bounds;
      const offsetX = Math.floor(left) - 1;
      const offsetY = Math.floor(top) - 1;
      cache.width = (Math.ceil(right) - offsetX + 1) * 6;
      cache.height = (Math.ceil(bottom) - offsetY + 1) * 6;
      drawArt(cache.getContext("2d"), art, -offsetX * 6, -offsetY * 6, 6);
      miniature = remember(miniatures, art.key, { cache, offsetX, offsetY });
    }
    const { cache, offsetX, offsetY } = miniature;
    ctx.drawImage(cache, x + offsetX * scale, y + offsetY * scale, cache.width * scale / 6, cache.height * scale / 6);
  }

  function drawPreview(ctx, tile) {
    const { width, height } = ctx.canvas;
    if (XiantuStationArt.draw(ctx, tile, width / 2, height - 8, height - 16)) return;
    const art = siteArt(tile.model ?? tile.name, tile);
    const [left, top, right, bottom] = art.bounds;
    const scale = Math.min((width - 64) / (right - left), (height - 30) / (bottom - top), 5.7);
    drawArt(ctx, art, (width - (left + right) * scale) / 2, (height - (top + bottom) * scale) / 2, scale);
  }

  function portalGlow(tile) {
    return (portalStyles[tile.originalName || tile.name] ?? portalStyles[tile.model ?? tile.name])[0];
  }

  return { drawPreview, drawTile, portalGlow, isBuilding: (name) => buildings.has(name) };
})();
