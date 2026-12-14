"use strict";

const XiantuScene = (() => {
  const width = 3000;
  const height = 1972;
  const center = width / 2;
  const nameColors = {
    land: "#adffe3", chance: "#ffdf8c", study: "#e7d3ff", risk: "#ffaaa9",
    start: "#fff0b7", market: "#c5edff", battle: "#ffc09f", portal: "#89f8ff",
  };
  const spacingX = 178;
  const spacingY = 110;
  const project = (u, v, z = 0) => [center + (u - v) * spacingX, 112 + (u + v) * spacingY - z];
  const pawnScale = .68;
  const standingOffsets = [null, [[0, -2]], [[-13, -2], [13, -2]], [[-13, -22], [13, -22], [0, 3]],
    [[-13, -22], [13, -22], [-15, 3], [15, 3]], [[-22, -22], [0, -22], [22, -22], [-13, 3], [13, 3]],
    [[-22, -22], [0, -22], [22, -22], [-26, 3], [0, 3], [26, 3]]];
  const lake = [[1.3, 4.8], [1.9, 4.2], [2.45, 3.96], [2.85, 3.15], [3.55, 2.74], [4.4, 3.22], [4.8, 3.85],
    [5.38, 4.45], [4.9, 5.18], [3.8, 5.37], [3.35, 4.92], [2.5, 4.85], [1.8, 5.34]];
  const decorTypes = {
    tree: { name: "松树", half: 21, top: 65, bottom: 10 },
    rock: { name: "山石", half: 34, top: 38, bottom: 14 },
    pavilion: { name: "亭子", half: 40, top: 56, bottom: 12 },
  };
  const keys = { "1,0": "ArrowRight", "-1,0": "ArrowLeft", "0,1": "ArrowDown", "0,-1": "ArrowUp" };

  const release = .32;
  const plazaClouds = [
    [-27, -24, 56, 30],
    [-38, -35, 21, 15], [20, -31, 21, 15],
    [-43, -26, 26, 18], [21, -22, 26, 18],
    [-39, -17, 30, 19], [-20, -12, 29, 19],
    [1, -10, 28, 14], [19, -13, 26, 13],
  ];
  const gesture = [
    [0, 8, -15, 0, 1],
    [.20, -7, -31, -5, 1.19],
    [release, 23, -23, 5, 1.26],
    [.48, 20, -13, 4, 1.23],
    [.72, 8, -15, 0, 1],
    [1, 8, -15, 0, 1],
  ];

  function create(canvas, map) {
    const ctx = canvas.getContext("2d");
    const serif = '"Microsoft YaHei","PingFang SC",sans-serif';
    const realm = map.id === "realm";
    const planar = map.planar;
    const groundX = .75;
    const groundY = groundX * spacingY / spacingX;
    const groundOffsetX = center - 160 * groundX;
    const groundOffsetY = 1035 - 2486 * groundY;
    const flatStation = (u, v) => [380 + u * 320, 290 + v * 210];
    const projectStation = planar ? (u, v) => projectGround(flatStation(u, v)) : project;
    const ringCenter = planar ? flatStation(...map.ring.center) : null;
    const ringRadii = planar ? [map.ring.radii[0] * 320, map.ring.radii[1] * 210] : null;
    const islandRim = planar ? [
      [190, 240], [270, 138], [900, 122], [1340, 122], [1535, 165], [1615, 255],
      [1630, 575], [1690, 675], [1990, 699], [2580, 681], [2750, 748], [2810, 888],
      [2795, 1245], [2725, 1400], [2420, 1430], [2310, 1515], [2290, 1740],
      [2180, 1845], [1700, 1875], [1000, 1890], [380, 1870], [205, 1815], [155, 1670], [145, 445],
    ].map(projectGround) : [];
    const cliffRim = islandRim.flatMap(([x, y], index) => {
      const [toX, toY] = islandRim[(index + 1) % islandRim.length];
      const count = Math.ceil(Math.hypot(toX - x, toY - y) / 130);
      return Array.from({ length: count }, (_, step) =>
        [x + (toX - x) * step / count, y + (toY - y) * step / count]);
    });
    const cliffDepth = [69, 96, 80, 112, 75, 102, 87];
    const taijiLake = planar ? makeTaijiLake() : null;
    const innerLoop = planar || map.exitForks.size > 0;
    const stationScale = (index) => realm ? .88 : index < map.outerSize ? .57 : innerLoop ? .7 : .88;
    const signs = map.routeSigns;
    const roads = map.board.flatMap((_, from) => map.nextTiles(from).map((to) => ({
      from, to, branch: from >= map.outerSize || to >= map.outerSize,
      fork: Boolean(signs) && map.nextTiles(from).length > 1,
    })));
    const segments = roads.map(({ from, to }) => segment(position(from), position(to)));
    if (!planar && map.branches.length && !innerLoop) segments.push(segment(project(2.35, 3.17, 4), project(3.7, 4.43, 4)));
    const stationBounds = map.board.map((_, index) => {
      const [x, y] = position(index);
      return [x - 47, y - 94, x + 47, y + 32];
    });
    const outline = (points) => points.map((point, index) => segment(point, points[(index + 1) % points.length]));
    const islandEdges = outline(islandRim);
    const shoreSegments = outline(taijiLake?.shore ?? lake.map(([u, v]) => project(u, v)));
    let compact = false;

    function projectGround([x, y]) {
      return [groundOffsetX + (x - y) * groundX, groundOffsetY + (x + y) * groundY];
    }

    function unprojectGround([x, y]) {
      const diff = (x - groundOffsetX) / groundX;
      const sum = (y - groundOffsetY) / groundY;
      return [(sum + diff) / 2, (sum - diff) / 2];
    }

    function position(index) { return projectStation(...map.coordinates[index]); }

    function toCoordinate({ x, y }) {
      if (planar) {
        const [u, v] = unprojectGround([x, y]);
        return [(u - 380) / 320, (v - 290) / 210];
      }
      const sum = (y - 112) / spacingY;
      const diff = (x - center) / spacingX;
      return [(sum + diff) / 2, (sum - diff) / 2];
    }

    function segment([x, y], [toX, toY]) {
      return { x, y, dx: toX - x, dy: toY - y };
    }

    function hitsBox(path, [left, top, right, bottom], margin = 0) {
      let start = 0;
      let end = 1;
      for (const [origin, delta, min, max] of [[path.x, path.dx, left - margin, right + margin],
        [path.y, path.dy, top - margin, bottom + margin]]) {
        if (!delta) {
          if (origin < min || origin > max) return false;
        } else {
          const a = (min - origin) / delta;
          const b = (max - origin) / delta;
          start = Math.max(start, Math.min(a, b));
          end = Math.min(end, Math.max(a, b));
        }
      }
      return start <= end;
    }

    function decorBounds({ kind, x, y }) {
      const { half, top, bottom } = decorTypes[kind];
      return [x - half, y - top, x + half, y + bottom];
    }

    function overlaps([left, top, right, bottom], [otherLeft, otherTop, otherRight, otherBottom]) {
      return left < otherRight && right > otherLeft && top < otherBottom && bottom > otherTop;
    }

    function insideShape(x, y, edges) {
      let inside = false;
      for (const edge of edges) {
        if ((edge.y > y) !== (edge.y + edge.dy > y) && x < edge.x + (y - edge.y) * edge.dx / edge.dy) inside = !inside;
      }
      return inside;
    }

    function tileAt({ x, y }) {
      let match = -1;
      let closest = Infinity;
      map.board.forEach((tile, index) => {
        const [tx, ty] = position(index);
        const plaza = XiantuStationArt.hasMarketPlaza(tile);
        if (Math.abs(x - tx) > 42 || y < ty - (plaza ? 52 : 32) || y > ty + 27) return;
        const distance = Math.hypot(x - tx, y - ty + (plaza ? 20 : 11));
        if (distance < closest) { match = index; closest = distance; }
      });
      return match;
    }

    function tileEditFits(nextMap, edit, items) {
      if (edit.action === "properties") return true;
      const points = nextMap.coordinates.map((at) => projectStation(...at));
      if (edit.action !== "delete") {
        const index = edit.action === "move" ? edit.index : nextMap.outerSize > map.outerSize ? map.outerSize : map.board.length;
        const [x, y] = points[index];
        const placement = [x - 43, y - 40, x + 43, y + 28];
        if (edit.at.some((axis) => axis < -.2 || axis > 7.2) || (planar && !insideShape(x, y, islandEdges)) || insideShape(x, y, shoreSegments) ||
            shoreSegments.some((edge) => hitsBox(edge, placement)) ||
            points.some(([tx, ty], i) => i !== index && Math.abs(tx - x) < 86 && Math.abs(ty - y) < 48) ||
            props.some(({ bounds }) => overlaps(placement, bounds)) ||
            items.some((item) => overlaps([x - 47, y - 94, x + 47, y + 32], decorBounds(item)))) return false;
      }
      const segmentKey = ({ x, y, dx, dy }) => [x, y, dx, dy].join(",");
      const existing = new Set(segments.map(segmentKey));
      return points.every((point, from) => nextMap.nextTiles(from).every((to) => {
        const path = segment(point, points[to]);
        return existing.has(segmentKey(path)) || (!items.some((item) => hitsBox(path, decorBounds(item), 18)) &&
          !points.some(([x, y], index) => index !== from && index !== to && hitsBox(path, [x - 23, y - 23, x + 23, y + 4])));
      }));
    }

    function decorFits(item, items, moving = -1, checkBuiltIn = true) {
      const [left, top, right, bottom] = decorBounds(item);
      const box = [left - 4, top - 4, right + 4, bottom + 4];
      const corners = [[left, top], [right, top], [left, bottom], [right, bottom]];
      const onLand = corners.every(([x, y]) => (planar ? insideShape(x, y, islandEdges) :
        toCoordinate({ x, y }).every((axis) => axis >= -.47 && axis <= 7.47)) && !insideShape(x, y, shoreSegments));
      return onLand && !shoreSegments.some((edge) => hitsBox(edge, box)) &&
        !segments.some((edge) => hitsBox(edge, box, 17)) &&
        !stationBounds.some((bounds) => overlaps(box, bounds)) &&
        (!checkBuiltIn || !props.some(({ bounds }) => overlaps(box, bounds))) &&
        !items.some((other, index) => index !== moving && overlaps(box, decorBounds(other)));
    }

    function walkPoint(from, to, progress) {
      const start = position(from);
      const end = position(to);
      return start.map((value, axis) => value + (end[axis] - value) * progress);
    }

    function walkDistance(from, to) {
      const [x, y] = position(from);
      const [toX, toY] = position(to);
      // Preserve the walk duration at the original projection scale.
      return Math.hypot((toX - x) * 75 / spacingX, (toY - y) * 40 / spacingY);
    }

    function playerPosition(state, player, index = player.pos) {
      const [x, y] = position(index);
      const crowd = state.players.filter((item) => !item.out && item.map === player.map && (item === player || item.pos === index));
      const [dx, dy] = standingOffsets[crowd.length][crowd.indexOf(player)];
      return [x + dx, y + dy];
    }

    function movingPlayerPosition(state, player, motion) {
      const start = playerPosition(state, player);
      if (motion?.id !== player.id) return start;
      const end = playerPosition(state, player, motion.to);
      const from = position(player.pos), to = position(motion.to);
      const arc = ringArc(from, to);
      if (arc) return arcPoint(arc, motion.progress).map((value, axis) => value +
        (start[axis] - from[axis]) * (1 - motion.progress) + (end[axis] - to[axis]) * motion.progress);
      return start.map((value, axis) => value + (end[axis] - value) * motion.progress);
    }

    function focusPoint(state, motion) {
      const player = state.players[state.turn];
      const [x, y] = movingPlayerPosition(state, player, motion);
      return [x / width, (y - 22) / height];
    }

    function throwLayout(state) {
      const player = state.players[state.turn];
      const [x, y] = playerPosition(state, player);
      const facing = x < center - 10 || (x <= center + 10 && y > height * .5) ? 1 : -1;
      const landing = [0, 1].map((index) =>
        [x + facing * (57 + index * 34), y + (y > height * .46 ? -15 : 22) + index * 8])
        .sort(([first], [second]) => first - second);
      function pose(progress) {
        const upper = gesture.findIndex(([time]) => time >= progress);
        const start = gesture[Math.max(0, upper - 1)];
        const end = gesture[upper];
        const amount = upper === 0 ? 0 : (progress - start[0]) / (end[0] - start[0]);
        const [reachX, reachY, lean, scale] = start.slice(1).map((value, index) =>
          value + (end[index + 1] - value) * amount);
        const [handX, handY] = XiantuCharacters.throwHand(player, reachX, reachY);
        return { playerId: player.id, facing, handX, handY, lean, scale,
          hand: [x + facing * handX * scale * pawnScale, y + handY * scale * pawnScale] };
      }
      return { release, landing, pose, width, height };
    }

    function polygon(points, fill, stroke, lineWidth = 1) {
      ctx.beginPath();
      points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
      }
    }

    function ellipse(x, y, rx, ry, fill) {
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = fill;
      ctx.fill();
    }

    function shade(top, bottom, light, dark) {
      const gradient = ctx.createLinearGradient(0, top, 0, bottom);
      gradient.addColorStop(0, light);
      gradient.addColorStop(1, dark);
      return gradient;
    }

    function line(x, y, x2, y2, color, thickness = 1) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x2, y2);
      ctx.strokeStyle = color;
      ctx.lineWidth = thickness;
      ctx.lineCap = "round";
      ctx.stroke();
    }

    function text(label, x, y, size, color, weight = 600, outline = false) {
      ctx.font = weight + " " + size + "px " + serif;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (outline) {
        ctx.lineJoin = "round";
        ctx.strokeStyle = "#211f43";
        ctx.lineWidth = 3.5;
        ctx.strokeText(label, x, y);
      }
      ctx.fillStyle = color;
      ctx.fillText(label, x, y);
    }

    function block(u, v, radius, elevation, depth, top, left, right, stroke) {
      const a = project(u - radius, v - radius, elevation);
      const b = project(u + radius, v - radius, elevation);
      const c = project(u + radius, v + radius, elevation);
      const d = project(u - radius, v + radius, elevation);
      const lower = ([x, y]) => [x, y + depth];
      polygon([d, c, lower(c), lower(d)], left);
      polygon([c, b, lower(b), lower(c)], right);
      polygon([a, b, c, d], top, stroke);
    }

    function mountain(x, y, size) {
      const point = (dx, dy) => [x + dx * size, y + dy * size];
      ellipse(x, y, 51 * size, 11 * size, "#304c673e");
      polygon([point(-56, 0), point(-34, -31), point(-25, -59), point(-9, -76), point(12, -52), point(28, -39), point(53, 0)], "#a2a8d6");
      polygon([point(-9, -76), point(12, -52), point(28, -39), point(53, 0), point(7, 7), point(-3, -20), point(4, -51)], "#69649c");
      polygon([point(-56, 0), point(-34, -31), point(-25, -59), point(-9, -76), point(-21, -39), point(-19, -16), point(7, 7)], "#ccd2e9");
      polygon([point(-25, -59), point(-9, -76), point(12, -52), point(-1, -57), point(-5, -50), point(-16, -58), point(-24, -49)], "#f8e9de");
      polygon([point(-27, 0), point(-19, -16), point(-21, -39), point(-8, -57), point(-10, -29), point(7, 7)], "#fff0db4a");
    }

    function pine(x, y, scale = 1, shade = 0) {
      ellipse(x, y, 10 * scale, 4 * scale, "#0b24222c");
      line(x, y, x, y - 24 * scale, "#a38761", 2.4 * scale);
      for (let tier = 0; tier < 3; tier++) {
        const h = y - (9 + tier * 7) * scale;
        const r = (11 - tier * 2) * scale;
        polygon([[x - r, h], [x, h - 15 * scale], [x + r, h], [x, h + 4 * scale]], shade ? "#278d81" : "#197575");
        polygon([[x - r, h], [x, h - 15 * scale], [x, h + 4 * scale]], shade ? "#a4cf69" : "#62c49c");
      }
    }

    function blossoms(x, y, scale) {
      ellipse(x, y, 22 * scale, 6 * scale, "#3a4a653e");
      line(x - 3 * scale, y, x + 1 * scale, y - 33 * scale, "#82635d", 5 * scale);
      for (const [dx, dy, size] of [[-12, -25, 13], [11, -30, 12], [-1, -39, 16]]) {
        const cy = y + dy * scale;
        ellipse(x + dx * scale, cy, size * scale, size * .76 * scale,
          shade(cy - size, cy + size, "#ffe7b4", "#ef819f"));
      }
    }

    function pineGrove(x, y, scale) {
      ellipse(x, y, 40 * scale, 15 * scale, "#397d634c");
      pine(x + 2 * scale, y - 12 * scale, 1.26 * scale);
      pine(x + 24 * scale, y - 2 * scale, .86 * scale, 1);
      pine(x - 25 * scale, y + 3 * scale, .94 * scale, 1);
      pine(x + 4 * scale, y + 9 * scale, .74 * scale);
    }

    function stoneGarden(x, y, scale) {
      ellipse(x, y, 29 * scale, 11 * scale, "#36766a43");
      mountain(x + 3 * scale, y - 4 * scale, .35 * scale);
      mountain(x - 15 * scale, y + 3 * scale, .22 * scale);
      for (const [dx, dy] of [[-20, 8], [-8, 9], [8, 5], [14, 7], [22, 2]]) {
        ellipse(x + dx * scale, y + dy * scale, 3.2 * scale, 1.7 * scale, "#eac98b");
      }
    }

    function lotusBed(x, y, scale) {
      for (const [dx, dy] of [[-12, 4], [0, -4], [13, 1], [5, 8]]) {
        const cx = x + dx * scale;
        const cy = y + dy * scale;
        ellipse(cx, cy, 6.5 * scale, 3.3 * scale, "#3e9a8b");
        line(cx - 3 * scale, cy, cx, cy - scale, .8 * scale, "#96d6a4");
      }
      const petal = (dx, dy) => [x + dx * scale, y + dy * scale];
      polygon([petal(-6, -7), petal(-2, -9), petal(0, -14), petal(2, -9), petal(6, -7), petal(0, -4)], "#ffbcb4", "#f8e1bd", scale);
    }

    function pavilion(x, y, scale = 1, floors = 2) {
      const point = (dx, dy) => [x + dx * scale, y + dy * scale];
      ellipse(x, y + 1, 32 * scale, 8 * scale, "#11272295");
      polygon([point(-25, -3), point(0, -14), point(25, -3), point(0, 8)], "#f0cead");
      for (let floor = 0; floor < floors; floor++) {
        const h = -floor * 24;
        const r = 17 - floor * 3;
        polygon([point(-r, h - 22), point(0, h - 29), point(r, h - 22), point(r, h - 4), point(0, h + 4), point(-r, h - 4)], "#e68b53");
        polygon([point(0, h - 25), point(r, h - 22), point(r, h - 4), point(0, h + 4)], "#a65055");
        polygon([point(-8, h - 16), point(-2, h - 14), point(-2, h - 2), point(-8, h - 5)], "#f8d486");
        polygon([point(3, h - 13), point(9, h - 16), point(9, h - 5), point(3, h - 2)], "#d6a264");
        const roof = [point(-r - 12, h - 20), point(-r + 3, h - 29), point(0, h - 42), point(r - 3, h - 29), point(r + 12, h - 20), point(0, h - 11)];
        polygon(roof, "#42b2a5", "#ffe6a6", 2);
        polygon([roof[2], roof[3], roof[4], roof[5]], "#287686");
        line(...roof[2], ...roof[5], "#d5eff0", 1.6);
      }
    }

    const courtyardHall = { name: "紫霄观", type: "study" };

    function cultivationCourt(x, y, scale) {
      const point = (dx, dy) => [x + dx * scale, y + dy * scale];
      const terrace = (u, v, depth = 0) => point(-132 + 168 * u + 110 * v, -8 - 66 * u + 54 * v + depth);
      const [a, b, c, d] = [terrace(0, 0), terrace(1, 0), terrace(1, 1), terrace(0, 1)];
      ellipse(x + 5 * scale, y + 12 * scale, 149 * scale, 44 * scale, "#2b64483b");
      polygon([b, c, terrace(1, 1, 12), terrace(1, 0, 12)], "#526e7d");
      polygon([d, c, terrace(1, 1, 12), terrace(0, 1, 12)], "#6c9291");
      polygon([a, b, c, d], shade(y - 74 * scale, y + 46 * scale, "#dce5d2", "#a3c5b9"), "#eef0d5", 2 * scale);
      for (const edge of [.2, .4, .6, .8]) {
        line(...terrace(edge, 0), ...terrace(edge, 1), "#75988f70", scale);
        line(...terrace(0, edge), ...terrace(1, edge), "#75988f70", scale);
      }
      for (let i = 0; i < 5; i++) {
        const step = 1 + i * .043;
        polygon([terrace(.27, step, i * 2), terrace(.58, step, i * 2),
          terrace(.58, step + .043, i * 2 + 4), terrace(.27, step + .043, i * 2 + 4)],
          i % 2 ? "#9ebbb2" : "#b8cfc2", "#637f83", scale);
      }
      pineGrove(...point(-108, -14), 1.02 * scale);
      blossoms(...point(111, -30), 1.08 * scale);
      XiantuLandmarks.drawTile(ctx, courtyardHall.name, ...point(4, -13), 3.5 * scale, courtyardHall);
      stoneGarden(...point(-92, 33), .85 * scale);
      for (const u of [.18, .7]) {
        const [lx, ly] = terrace(u, .91);
        ellipse(lx, ly, 10 * scale, 4 * scale, "#3d626169");
        line(lx, ly, lx, ly - 19 * scale, "#577580", 4 * scale);
        ellipse(lx, ly - 17 * scale, 16 * scale, 14 * scale, "#ffd97240");
        ellipse(lx, ly - 19 * scale, 5 * scale, 6 * scale, "#ffefae");
        polygon([[lx - 8 * scale, ly - 23 * scale], [lx, ly - 29 * scale], [lx + 8 * scale, ly - 23 * scale]],
          "#36787f", "#f4d492", scale);
      }
    }

    function forestShelter(x, y, scale) {
      ellipse(x, y + 8 * scale, 57 * scale, 23 * scale, "#518d69");
      pine(x - 41 * scale, y + 1 * scale, 1.25 * scale, 1);
      pine(x + 32 * scale, y - 8 * scale, 1.35 * scale);
      pavilion(x - 3 * scale, y - 5 * scale, 1.12 * scale, 1);
      for (const [dx, dy, size] of [[-1, 10, 11], [11, 17, 10], [26, 23, 8], [39, 25, 6]]) {
        ellipse(x + dx * scale, y + dy * scale, size * scale, 4 * scale, "#8da796");
        ellipse(x + dx * scale, y + (dy - 2) * scale, size * scale, 3 * scale, "#c4d4a9");
      }
      pine(x - 30 * scale, y + 14 * scale, .86 * scale);
    }

    function swordTerrace(x, y, scale) {
      ellipse(x, y + 12 * scale, 105 * scale, 42 * scale, "#38745b59");
      ellipse(x, y + 5 * scale, 92 * scale, 39 * scale, "#537581");
      ellipse(x, y, 92 * scale, 37 * scale, "#d1dbbf");
      ellipse(x, y, 84 * scale, 32 * scale, "#92aaa0");
      ellipse(x, y, 70 * scale, 26 * scale, "#bacdb4");
      for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4;
        const dx = Math.cos(angle), dy = Math.sin(angle);
        line(x + 73 * scale * dx, y + 27 * scale * dy, x + 83 * scale * dx, y + 31 * scale * dy, "#e3e3b9", 2 * scale);
      }
      stoneGarden(x - 69 * scale, y - 14 * scale, .8 * scale);
      stoneGarden(x + 69 * scale, y - 10 * scale, .8 * scale);
      ellipse(x, y, 30 * scale, 12 * scale, "#647a83");
      ellipse(x, y - 4 * scale, 28 * scale, 10 * scale, "#d0dfc7");
      const edge = (dx, dy) => [x + dx * scale, y + dy * scale];
      polygon([edge(-7, -66), edge(7, -66), edge(6, -28), edge(0, -8), edge(-6, -28)], "#d2f1ed", "#5c8797", 1.5 * scale);
      line(...edge(0, -66), ...edge(0, -13), "#83c6cb", 1.7 * scale);
      line(...edge(-14, -66), ...edge(14, -66), "#d7ac65", 4 * scale);
      line(...edge(0, -67), ...edge(0, -83), "#5c6475", 4 * scale);
      ellipse(...edge(0, -84), 4 * scale, 4 * scale, "#efce80");
    }

    function herbGarden(x, y, scale) {
      const ground = (u, v) => [x + (-100 + 130 * u + 70 * v) * scale, y + (-7 - 54 * u + 47 * v) * scale];
      ellipse(x, y + 4 * scale, 92 * scale, 40 * scale, "#42876358");
      polygon([ground(0, 0), ground(1, 0), ground(1, 1), ground(0, 1)], "#88a978", "#c7d3a0", 1.8 * scale);
      for (const [row, blossom] of [[.12, "#f4a5b7"], [.36, "#e6dc8e"], [.6, "#bcd89e"]]) {
        polygon([ground(row, .12), ground(row + .16, .12), ground(row + .16, .86), ground(row, .86)], "#697f59");
        for (let i = 0; i < 5; i++) {
          const [hx, hy] = ground(row + .08, .19 + i * .15);
          line(hx, hy, hx, hy - 13 * scale, "#417d64", 1.5 * scale);
          ellipse(hx - 3 * scale, hy - 5 * scale, 4.5 * scale, 2.2 * scale, "#8ed096");
          ellipse(hx + 3 * scale, hy - 7 * scale, 4.1 * scale, 2 * scale, "#65b389");
          ellipse(hx, hy - 13 * scale, 3.4 * scale, 2.5 * scale, blossom);
        }
      }
      stoneGarden(x + 69 * scale, y - 9 * scale, .85 * scale);
      pine(x - 50 * scale, y + 32 * scale, .93 * scale, 1);
    }

    function springGrotto(x, y, scale) {
      const at = (dx, dy) => [x + dx * scale, y + dy * scale];
      mountain(...at(-34, -6), .73 * scale);
      mountain(...at(27, -13), .83 * scale);
      ellipse(...at(7, 16), 68 * scale, 27 * scale, "#638f81");
      ellipse(...at(7, 12), 61 * scale, 22 * scale, "#95d5c2");
      ellipse(...at(7, 12), 50 * scale, 17 * scale, "#5cb9bd");
      polygon([at(-6, -48), at(12, -54), at(15, -26), at(29, 6), at(-14, 11), at(-5, -19)],
        shade(y - 54 * scale, y + 11 * scale, "#e1f1d7", "#61c9c9"));
      line(...at(3, -41), ...at(7, -20), "#ecf9dd", 3 * scale);
      line(...at(7, -20), ...at(17, 5), "#e0ffe2", 4 * scale);
      ellipse(...at(6, 11), 23 * scale, 5 * scale, "#d2f4d5b0");
      lotusBed(...at(-26, 15), .7 * scale);
      pine(...at(49, 10), .86 * scale, 1);
    }

    function scenery() {
      const sceneryPoints = planar ? [
        [.38, .62, pineGrove, 1.13], [.66, 2.43, blossoms, 1.2], [.55, 3.34, forestShelter, 1],
        [.48, 4.3, stoneGarden, 1.12], [.62, 5.88, pineGrove, 1.15],
        [2, 1.18, swordTerrace, 1], [2.54, .85, mountain, 1.1], [2.78, 1.05, mountain, .86],
        [1.68, 1.9, pineGrove, 1.12], [1.95, 2.78, blossoms, 1.28], [2.35, 2.8, cultivationCourt, 1.05],
        [1.98, 5.1, pineGrove, 1.12], [2.32, 5.63, herbGarden, 1], [2.55, 6.5, stoneGarden, 1.16],
        [4.04, 3.04, mountain, .84], [4.26, 3.58, pineGrove, 1.2], [4.1, 5.08, pavilion, 1.21, 1],
        [4.41, 6.08, blossoms, 1.27], [5.68, 3.18, blossoms, 1.22], [6.38, 3.56, springGrotto, 1],
      ] : [
        [.64, .68, stoneGarden, 1.1], [1.8, .58, pineGrove, .9], [3.36, .66, blossoms, 1.15], [5.48, .66, pineGrove, .94],
        [.61, 2.12, pineGrove, .9], [.65, 3.75, stoneGarden, 1.05], [.65, 5.08, blossoms, 1.2], [.63, 6.2, pineGrove, .81],
        [2.04, 6.41, stoneGarden, 1.1], [3.4, 6.38, pineGrove, .92], [5.35, 6.42, blossoms, 1.10], [6.38, 6.42, stoneGarden, .95],
        [6.42, 1.65, stoneGarden, 1.14], [6.4, 3.25, pineGrove, .88], [6.42, 4.65, blossoms, 1.16], [6.38, 5.7, pineGrove, .84],
        [6.78, 7.32, pineGrove, .72], [7.24, 7.28, stoneGarden, .76], [7.32, 6.78, blossoms, .88],
        [1.85, 2.44, mountain, .79], [2.14, 2.56, mountain, .54], [2.07, 3.3, pineGrove, 1.12],
        [2.88, 1.97, blossoms, 1.13], [3.98, 2, pineGrove, 1.14], [4.63, 2.21, stoneGarden, 1.16],
        [5.03, 2.96, blossoms, 1.24], [5.21, 3.46, pineGrove, .94], [5.25, 4.96, pineGrove, 1.05],
        [3.9, 3.45, pavilion, 1.65, 3], [4.6, 4.7, pavilion, 1.21, 1],
        [2.18, 4.53, lotusBed, 1.13], [2.96, 4.52, lotusBed, 1.21], [3.24, 3.69, lotusBed, 1.12],
        [3.89, 4.76, lotusBed, 1.22], [4.66, 4.24, lotusBed, 1.2],
        ...(!innerLoop ? [[1.25, 3.17, blossoms, 1.15], [5.86, 2.2, pineGrove, 1.12],
          [2.1, 5.93, stoneGarden, 1.2], [4.96, 5.73, blossoms, 1.13]] : []),
      ];
      const extents = new Map([[pineGrove, [42, 63, 16]], [blossoms, [26, 54, 8]], [stoneGarden, [32, 33, 13]],
        [mountain, [56, 77, 12]], [lotusBed, [21, 16, 13]]]);
      const compoundBounds = new Map([
        [cultivationCourt, [165, 174, 80]], [forestShelter, [70, 77, 32]], [swordTerrace, [111, 92, 55]],
        [herbGarden, [102, 70, 65]], [springGrotto, [83, 110, 50]],
      ]);
      return sceneryPoints.flatMap(([u, v, painter, scale, floors], index) => {
        const [x, y] = projectStation(u, v);
        const clearance = painter === lotusBed ? 24 : 47;
        if (segments.some((path) => {
          const t = Math.max(0, Math.min(1, ((x - path.x) * path.dx + (y - path.y) * path.dy) /
            (path.dx ** 2 + path.dy ** 2)));
          return Math.hypot(x - path.x - t * path.dx, y - path.y - t * path.dy) < clearance;
        })) return [];
        const compound = compoundBounds.get(painter);
        const [half, top, bottom] = compound ?? extents.get(painter) ?? [32, 42 + (floors - 1) * 24, 10];
        const bounds = [x - half * scale, y - top * scale, x + half * scale, y + bottom * scale];
        if (compound && segments.some((path) => hitsBox(path, bounds, 12))) return [];
        return [{ y, bounds, paint: () => painter(x, y, scale, floors ?? index % 2) }];
      }).sort((a, b) => a.y - b.y);
    }

    const props = scenery();

    function drawDecoration(item) {
      const { kind, x, y } = item;
      if (kind === "tree") pine(x, y, 1.6, 1);
      else if (kind === "rock") stoneGarden(x, y, 1.05);
      else pavilion(x, y, 1.23, 1);
    }

    function drawDecorOutline(item, ink, preview = false) {
      const [left, top, right, bottom] = decorBounds(item);
      ctx.save();
      if (preview) ctx.setLineDash([7, 4]);
      ctx.beginPath();
      ctx.roundRect(left, top, right - left, bottom - top, 6);
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }

    function drawCliff(rim, depths, dark) {
      for (let index = 1; index < rim.length; index++) {
        const [x, y] = rim[index - 1];
        const [toX, toY] = rim[index];
        const low = y + depths[index - 1];
        const toLow = toY + depths[index];
        const tip = (x + toX) / 2 + (dark ? -9 : 9);
        polygon([[x, y], [toX, toY], [toX, toLow], [tip, (low + toLow) / 2 + 9], [x, low]],
          shade(y, toLow, dark ? "#6576a7" : "#98a4c4", dark ? "#303758" : "#47537e"));
        polygon([[x, y + 9], [tip, (y + toY) / 2 + 14], [tip, (low + toLow) / 2 + 9], [x, low]],
          dark ? "#3c476939" : "#e4e1e52f");
        line(x, y + 11, toX, toY + 11, dark ? "#277d82" : "#64b294", 4);
      }
    }

    function drawIsland() {
      if (planar) {
        ellipse(center, 1760, 1040, 74, "#30245a45");
        cliffRim.forEach((point, index) => {
          const next = (index + 1) % cliffRim.length;
          const end = cliffRim[next];
          if (end[0] >= point[0]) return;
          drawCliff([point, end], [cliffDepth[index % cliffDepth.length], cliffDepth[next % cliffDepth.length]], end[1] > point[1]);
        });
        ctx.save();
        polygon(islandRim, shade(90, 1790, "#a6d77d", "#58b591"));
        ctx.clip();
        ctx.lineJoin = "round";
        ctx.lineWidth = 40;
        ctx.strokeStyle = shade(90, 1790, "#b3df83", "#4dbaa0");
        ctx.stroke();
        ctx.restore();
        ctx.strokeStyle = "#d6f3ac";
        ctx.lineWidth = 3;
        ctx.stroke();
        return;
      }

      ellipse(center, project(7, 7)[1] + 100, 1050, 70, "#30245a45");
      const middle = 3.5;
      const far = 7.52;
      const cliffDepths = [28, 47, 39, 65, 46, 59, 44, 69, 50];
      for (const axis of [0, 1]) {
        const rim = cliffDepths.map((_, index) => {
          const distance = -.52 + 8.04 * index / (cliffDepths.length - 1);
          return axis === 0 ? project(distance, far) : project(far, distance);
        });
        drawCliff(rim, cliffDepths, axis);
      }
      const [rimLight, rimDark, landLight, landDark] = realm ?
        ["#b5b6ec", "#727dc0", "#93aacd", "#6d8cb6"] : ["#b3df83", "#4dbaa0", "#a6d77d", "#58b591"];
      block(middle, middle, middle + .52, 0, 8, shade(project(-.52, -.52)[1], project(far, far)[1], rimLight, rimDark),
        "#59b58c", "#388c82", "#d6f3ac");
      block(middle, middle, middle - .46, 0, 4, shade(project(.46, .46)[1], project(6.54, 6.54)[1], landLight, landDark),
        "#77bd8e", "#53a68a", "#d6f0aa96");
    }

    function makeTaijiLake() {
      const [rx, ry] = ringRadii.map((radius) => radius * .72 * Math.SQRT1_2);
      const point = (u, v) => projectGround([ringCenter[0] + (u + v) * rx, ringCenter[1] + (v - u) * ry]);
      const arc = (u, v, radius, from = 0, to = Math.PI * 2) => {
        const steps = Math.ceil(Math.abs(to - from) * 10);
        return Array.from({ length: steps + 1 }, (_, i) => {
          const angle = from + (to - from) * i / steps;
          return point(u + radius * Math.cos(angle), v + radius * Math.sin(angle));
        });
      };
      const half = .46;
      const seam = [...arc(0, -half, half, -Math.PI / 2, -3 * Math.PI / 2),
        ...arc(0, half, half, -Math.PI / 2, Math.PI / 2).slice(1)];
      return {
        shore: arc(0, 0, 1).slice(0, -1),
        water: arc(0, 0, half * 2),
        lightWater: [...arc(0, 0, half * 2, -Math.PI / 2, Math.PI / 2), ...[...seam].reverse()],
        seam,
        ripples: [
          [-.57, -.30, .105], [-.54, -.245, .074], [.32, -.43, .15], [.36, -.37, .11],
          [-.37, .34, .14], [-.32, .41, .095], [.64, .16, .117], [.13, .67, .125],
        ].map(([u, v, w]) => [point(u - w, v), point(u, v - .033), point(u + w, v + .007)]),
        darkEye: arc(0, -half, .13),
        lightEye: arc(0, half, .13),
      };
    }

    function drawTaijiLake({ shore, water, lightWater, seam, ripples, darkEye, lightEye }) {
      const ys = shore.map(([, y]) => y);
      const top = Math.min(...ys);
      const bottom = Math.max(...ys);
      polygon(shore.map(([x, y]) => [x, y + 5]), "#336e66");
      polygon(shore, shade(top, bottom, "#d2e2bc", "#86b8a5"), "#c9ebcd", 2.5);
      polygon(water, shade(top, bottom, "#3697a2", "#225d7a"), "#568f87", 2.5);
      polygon(lightWater, shade(top, bottom, "#baf1dc", "#67c8c1"));
      ctx.beginPath();
      for (const [start, control, end] of ripples) {
        ctx.moveTo(...start);
        ctx.quadraticCurveTo(...control, ...end);
      }
      ctx.lineCap = "round";
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = "#defbf0a6";
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(...seam[0]);
      for (const point of seam.slice(1)) ctx.lineTo(...point);
      ctx.lineCap = "round";
      ctx.lineWidth = 15;
      ctx.strokeStyle = "#315e5d";
      ctx.stroke();
      ctx.lineWidth = 9;
      ctx.strokeStyle = "#f1edbd";
      ctx.stroke();
      polygon(darkEye, "#327d91", "#d0e3c0", 3.5);
      polygon(lightEye, "#a3e7d6", "#9dccb6", 3.5);
    }

    function drawPool() {
      if (taijiLake) {
        drawTaijiLake(taijiLake);
        return;
      }
      polygon(lake.map(([u, v]) => project(u, v, 3)), "#217d92", "#bbefd3", 3);
      polygon(lake.map(([u, v]) => project(u, v, .8)), shade(project(3.1, 3.1)[1], project(5.1, 5.1)[1], "#73e7d5", "#279cad"), "#68dedb", 1.5);
      for (let i = 0; i < 14; i++) {
        const [x, y] = project(2 + (i % 4) * .64, 3.9 + Math.floor(i / 4) * .29);
        line(x - 6, y, x + (i % 3 + 1) * 6, y, i % 2 ? "#6bb5a67a" : "#a4d7bf66", 1.2);
      }
      if (map.branches.length && !innerLoop) drawCloudSpan(project(2.35, 3.17, 4), project(3.7, 4.43, 4), true);
    }

    function cloudBrush(tip, base) {
      const brush = document.createElement("canvas");
      brush.width = 108;
      brush.height = 70;
      const paint = brush.getContext("2d");
      const gradient = paint.createLinearGradient(0, 12, 0, 60);
      gradient.addColorStop(0, tip);
      gradient.addColorStop(.65, tip);
      gradient.addColorStop(1, base);
      const lobes = [[26, 44, 24, 16], [53, 44, 31, 21], [79, 45, 26, 15],
        [32, 32, 18, 17], [56, 29, 23, 23], [77, 33, 17, 13]];
      paint.beginPath();
      for (const [x, y, rx, ry] of lobes) {
        paint.moveTo(x + rx, y);
        paint.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      }
      paint.fillStyle = gradient;
      paint.fill();
      paint.fillStyle = "#ffffff9e";
      for (const [x, y, rx, ry] of [[31, 31, 12, 6], [53, 23, 16, 9], [76, 33, 11, 5]]) {
        paint.beginPath();
        paint.ellipse(x, y, rx, ry, -.13, 0, Math.PI * 2);
        paint.fill();
      }
      return brush;
    }

    const mainCloud = cloudBrush("#fff6ed", "#a9abd9");
    const branchCloud = cloudBrush("#d8fff3", "#75bcba");

    function drawStationCloud(index) {
      if (XiantuStationArt.hasMarketPlaza(map.board[index])) return;
      const [x, y] = position(index);
      const brush = index >= map.outerSize ? branchCloud : mainCloud;
      ctx.drawImage(brush, x - 32, y - 23, 37, 17);
      ctx.drawImage(brush, x - 4, y - 22, 36, 16);
      ctx.drawImage(brush, x - 33, y - 10, 31, 14);
      ctx.drawImage(brush, x + 3, y - 9, 30, 13);
      ctx.drawImage(brush, x - 23, y - 13, 46, 20);
    }

    function ringArc(start, end) {
      if (!planar) return null;
      const normalized = [start, end].map((point) =>
        unprojectGround(point).map((axis, i) => (axis - ringCenter[i]) / ringRadii[i]));
      if (normalized.some((point) => Math.abs(Math.hypot(...point) - 1) > .0001)) return null;
      const [first, last] = normalized.map(([x, y]) => Math.atan2(y, x));
      const turn = Math.atan2(Math.sin(last - first), Math.cos(last - first));
      return Math.abs(turn) <= Math.PI / 5 + .0001 ? [first, turn] : null;
    }

    function arcPoint([first, turn], progress) {
      const angle = first + turn * progress;
      return projectGround([ringCenter[0] + Math.cos(angle) * ringRadii[0], ringCenter[1] + Math.sin(angle) * ringRadii[1]]);
    }

    function drawRoad(start, end, arc, ink, size) {
      if (!arc) {
        line(...start, ...end, ink, size);
        return;
      }
      const [first, turn] = arc;
      ctx.beginPath();
      ctx.save();
      ctx.transform(groundX, groundY, -groundX, groundY, groundOffsetX, groundOffsetY);
      ctx.ellipse(...ringCenter, ...ringRadii, 0, first, first + turn, turn < 0);
      ctx.restore();
      ctx.strokeStyle = ink;
      ctx.lineWidth = size;
      ctx.lineCap = "round";
      ctx.stroke();
    }

    function cloudRoad(from, to, plazaAt) {
      const start = position(from);
      const end = position(to);
      const arc = ringArc(start, end);
      const endsAtPlaza = XiantuStationArt.hasMarketPlaza(map.board[to]);
      const joinsPlaza = start[1] > end[1] && endsAtPlaza;
      if (XiantuStationArt.hasMarketPlaza(map.board[from])) start[1] -= plazaAt(from).cloudHeight;
      if (endsAtPlaza) end[1] -= plazaAt(to).cloudHeight;
      if (joinsPlaza) {
        // Bring the approach into the side of the plaza's front cloud bank.
        end[0] += (start[0] - end[0]) / 5;
        end[1] -= 5;
      }
      return { start, end, arc };
    }

    function drawCloudSpan([x, y], [toX, toY], branch, thin = false, arc = null) {
      const brush = branch ? branchCloud : mainCloud;
      ctx.save();
      ctx.translate(0, 3);
      drawRoad([x, y], [toX, toY], arc, branch ? "#548e8c75" : "#7186aa75", branch ? 11 : 8);
      ctx.restore();
      const count = Math.max(1, Math.ceil(Math.hypot(toX - x, toY - y) / (thin ? 13 : 17)));
      for (let i = 0; i < count; i++) {
        const t = (i + .5) / count;
        const offset = thin ? 0 : (i % 2 ? 2.5 : -1.5);
        const size = (branch ? 26 : 21) + (thin ? 2 : (i % 2 ? 3 : 0));
        const top = size * (thin ? .27 : .37);
        const height = size * (thin ? .47 : .65);
        const [px, py] = arc ? arcPoint(arc, t) : [x + (toX - x) * t, y + (toY - y) * t];
        ctx.drawImage(brush, px - size / 2, py - top + offset, size, height);
      }
    }

    function drawArrow(start, end, progress, ink, rim, size, arc = null) {
      const [startX, startY] = arc ? arcPoint(arc, progress - .1) : start;
      const [endX, endY] = arc ? arcPoint(arc, progress + .1) : end;
      const spanX = endX - startX;
      const spanY = endY - startY;
      const [x, y] = arc ? arcPoint(arc, progress) : [startX + spanX * progress, startY + spanY * progress];
      const length = Math.hypot(spanX, spanY);
      const dx = spanX / length * size;
      const dy = spanY / length * size;
      polygon([[x + dx, y + dy], [x - dx - dy * .66, y - dy + dx * .66],
        [x - dx * .57, y - dy * .57], [x - dx + dy * .66, y - dy - dx * .66]], ink, rim, 1);
    }

    function drawRouteSigns(view, pixels) {
      if (!signs) return;
      ctx.save();
      ctx.setTransform(pixels, 0, 0, pixels, 0, 0);
      const labels = {
        leave: ["出环", "#ffd19e", -21, 22],
      };
      for (const [index, type] of signs) {
        const style = labels[type];
        if (!style) continue;
        const [sx, sy] = position(index);
        const x = (sx / width * view.zoom + view.x) * canvas.clientWidth;
        const y = (sy / height * view.zoom + view.y) * canvas.clientHeight;
        const [label, ink, dx, dy] = style;
        const w = label.length * 12 + 14;
        const lx = x + dx;
        const ly = y + dy;
        line(x, y, lx, ly, "#23344c", 3.5);
        line(x, y, lx, ly, ink, 1.5);
        ellipse(x, y, 4.5, 4.5, "#23344c");
        ellipse(x, y, 2.6, 2.6, ink);
        ctx.beginPath();
        ctx.roundRect(lx - w / 2, ly - 9, w, 18, 6);
        ctx.fillStyle = "#26334e";
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = ink;
        ctx.stroke();
        text(label, lx, ly, 12, ink, 750);
      }
      ctx.restore();
    }

    function drawRoute(from, paths, plazaAt) {
      for (const path of paths) {
        let previous = from;
        for (const to of path) {
          const { start, end, arc } = cloudRoad(previous, to, plazaAt);
          drawRoad(start, end, arc, "#916848c5", 4);
          drawRoad(start, end, arc, "#ffe4a0", 2);
          drawArrow(start, end, .56, "#fff2a2", "#875629", 5.5, arc);
          previous = to;
        }
      }
    }

    function drawStation(index, state, active, estates, next, destinations, hovered) {
      const [x, y] = position(index);
      const scale = stationScale(index);
      const estate = estates[index];
      const current = active?.pos === index;
      const highlighted = next.has(index) || current || hovered;
      if (!XiantuStationArt.hasMarketPlaza(map.board[index]) && (highlighted || destinations.has(index))) {
        ctx.beginPath();
        ctx.ellipse(x, y - 4, 27, 11, 0, 0, Math.PI * 2);
        ctx.strokeStyle = highlighted ? "#fff1aabb" : "#ffca98aa";
        ctx.lineWidth = highlighted ? 1.8 : 1.15;
        ctx.stroke();
      }
      if (active && state.phase === "teleport" && (current || (!state.portalMap && state.portalTarget === index))) {
        ellipse(x, y - 1, 25 * scale, 11 * scale, "#6ff2f9a6");
        ellipse(x, y - 1, 19 * scale, 7.5 * scale, "#d2fcff");
        ellipse(x, y - 1, 15 * scale, 5.5 * scale, "#5eadd6");
      }
      if (estate) {
        const owner = state.players[estate.owner].color;
        ellipse(x - 32, y + 5, 5.5 * scale, 5.5 * scale, "#333a5c");
        ellipse(x - 32, y + 5, 4 * scale, 4 * scale, owner);
        for (let i = 0; i < estate.level; i++) ellipse(x - 27 + i * 4, y + 5, 2 * scale, 2 * scale, owner);
      }
      if (!map.gates.has(index) && map.nextTiles(index).length > 1) {
        const ink = map.exitForks.has(index) ? "#ffc78d" : "#b8ffe4";
        polygon([[x + 25, y - 10], [x + 31, y - 5], [x + 25, y], [x + 19, y - 5]], ink, "#387477");
      }
    }

    function drawNames(highlighted, detailed, sharedStations, commissionTargets) {
      const indices = detailed ? tileDepth : [...new Set([...keyStations, ...highlighted.filter((index) => index != null)])];
      for (const index of [...indices.filter((index) => !sharedStations.has(index)), ...sharedStations]) {
        const { name, type } = map.board[index];
        const [x, y] = position(index);
        const size = compact ? 12 : 11;
        const half = name.length * size / 2 + 3;
        const gate = map.gates.get(index);
        const badgeSpace = gate ? 15 : 0;
        const textX = x - badgeSpace / 2;
        const isCommission = commissionTargets.includes(index);
        const ink = isCommission ? "#fff0a1" : highlighted.includes(index) ? "#fff2b6" : nameColors[type];
        ctx.beginPath();
        ctx.roundRect(textX - half, y + 13, half * 2 + badgeSpace, 14, 4);
        ctx.fillStyle = sharedStations.has(index) ? "#262749" : "#262749ee";
        ctx.fill();
        if (isCommission) {
          ctx.strokeStyle = "#ffd882";
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
        text(name, textX, y + 20, size, ink, 750);
        if (gate) {
          const entry = gate.type === "entry";
          const badgeX = textX + half + 6.5;
          ellipse(badgeX, y + 20, 5.5, 5.5, entry ? "#a7ffdc" : "#ffc78d");
          text(entry ? "入" : "出", badgeX, y + 20, 8, "#283656", 900);
        }
      }
    }

    function drawPlayer(x, y, player, active, stride, facing, pose) {
      const swing = Math.sin(stride * Math.PI * 2);
      const bob = Math.abs(swing) * 3;
      if (active) ellipse(x, y - 1, 12, 5, "#fff2a9");
      ellipse(x, y - 1, active ? 9 : 10, 3.5, player.color);
      ctx.save();
      ctx.translate(x, y - bob);
      const scale = pawnScale * (pose?.scale ?? 1);
      ctx.scale((pose?.facing ?? facing) * scale, scale);
      XiantuCharacters.draw(ctx, player, swing, pose);
      ctx.restore();
      if (active) {
        const marker = y - 75 * scale - bob;
        polygon([[x - 7, marker], [x + 7, marker], [x, marker + 9]], "#ffe48f", "#614369", 1.5);
      }
    }

    function render(state, players, estates, view, motion = null, hovered = null, showRoute = true, throwPose = null, decor = {}, time = null,
      commissionGuide = null) {
      const pixels = Math.min(3, Math.max(1.5, window.devicePixelRatio || 1));
      const w = Math.round(canvas.clientWidth * pixels);
      const h = Math.round(canvas.clientHeight * pixels);
      if (!w || !h) return;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      compact = canvas.clientWidth < 500;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.setTransform(w / width * view.zoom, 0, 0, h / height * view.zoom, w * view.x, h * view.y);

      drawIsland();
      drawPool();
      const { items = [], selected = -1, preview, selectedTile = -1, link, plazaPreview } = decor;
      const plazaAt = (index) => (index === selectedTile ? plazaPreview : null) ?? map.board[index].plaza ?? Xiantu.plazaDefaults;
      const scenery = items.length ? [...props.filter(({ bounds }) => !items.some((item) => overlaps(bounds, decorBounds(item)))),
        ...items.map((item) => ({ y: item.y, paint: () => drawDecoration(item) }))]
        .sort((a, b) => a.y - b.y) : props;
      for (const { paint } of scenery) paint();
      const cloudRoads = roads.map((road) => ({ ...road, ...cloudRoad(road.from, road.to, plazaAt) }));
      for (const { start, end, arc, branch } of cloudRoads) drawCloudSpan(start, end, branch, true, arc);
      tileDepth.forEach(drawStationCloud);
      const guidePath = commissionGuide?.path ?? [];
      const guideEdges = new Map(guidePath.slice(0, -1).map((from, index) => [from, guidePath[index + 1]]));
      const guideWidth = Math.max(6, 2 * width / (canvas.clientWidth * view.zoom));
      for (const { from, to, start, end, arc, branch, fork } of cloudRoads) {
        if (guideEdges.get(from) === to) {
          drawRoad(start, end, arc, "#245062", guideWidth * 1.7);
          drawRoad(start, end, arc, "#50f5e5", guideWidth);
        }
        const sign = signs?.get(from);
        const entering = signs?.get(to) === "enter" && !arc;
        const ink = sign === "start" || sign === "leave" ? "#946019" :
          fork || entering ? "#196461" : branch ? "#2d7376" : "#4f5780";
        drawArrow(start, end, .53, ink, "#f0f7ff", branch ? 5.8 : 3.3, arc);
      }
      const turnPlayer = state.players[state.turn];
      const active = state.phase !== "gameover" && players.includes(turnPlayer) ? turnPlayer : null;
      const previews = active && showRoute && state.phase === "walk" ? map.previewRoutes(active.pos, state.remaining) : [];
      if (previews.length) drawRoute(active.pos, previews, plazaAt);
      if (link) drawRoute(link[0], [[link[1]]]);
      const next = new Set(previews.map((path) => path[0]));
      if (selectedTile >= 0) next.add(selectedTile);
      const destinations = new Set(previews.map((path) => path.at(-1)));
      tileDepth.forEach((index) => drawStation(index, state, active, estates, next, destinations, index === hovered));
      const commissionTargets = commissionGuide?.targets ?? [];
      for (const index of commissionTargets) {
        const [x, y] = position(index);
        const scale = stationScale(index);
        ctx.beginPath();
        ctx.ellipse(x, y - 4, 32 * scale, 14 * scale, 0, 0, Math.PI * 2);
        ctx.fillStyle = "#ffde804d";
        ctx.fill();
        ctx.strokeStyle = "#ffd882";
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }

      const objects = [];
      for (const index of tileDepth) {
        const [x, y] = position(index);
        const tile = map.board[index];
        if (XiantuStationArt.hasMarketPlaza(tile)) {
          const { size, height, cloudHeight } = plazaAt(index);
          const entranceY = y - 3 - height;
          objects.push({ y: entranceY, paint: () => {
            for (const [dx, dy, width, puffHeight] of plazaClouds) {
              ctx.drawImage(mainCloud, x + dx, y + dy - cloudHeight, width, puffHeight);
            }
            XiantuStationArt.draw(ctx, tile, x, entranceY + .15 * size, size);
          } });
          continue;
        }
        const landmark = tile.model ?? tile.name;
        const scale = XiantuLandmarks.isBuilding(landmark) ? (index < map.outerSize ? 1.27 : 1.35) : .93;
        const modelY = y - 5;
        objects.push({ y: modelY, paint: () => XiantuLandmarks.drawTile(ctx, landmark, x, modelY, scale, tile) });
      }
      const live = animatedStations.filter(({ x, y }) => {
        const sx = x / width * view.zoom + view.x;
        const sy = y / height * view.zoom + view.y;
        return sx > -.06 && sx < 1.06 && sy > -.08 && sy < 1.12;
      });
      const animate = time !== null && canvas.clientWidth * view.zoom >= 950 && live.length > 0;
      for (const { index, tile, x, y } of live) {
        const phase = index * .764 + (animate ? time / 1000 : 0);
        objects.push({ y: y - (tile.type === "portal" ? 23.5 : 3), paint: () => XiantuStationLife.draw(ctx, tile, x, y, phase) });
      }
      const occupiedStations = new Set();
      const sharedStations = new Set();
      for (const player of players) {
        if (occupiedStations.has(player.pos)) sharedStations.add(player.pos);
        occupiedStations.add(player.pos);
        const moving = motion?.id === player.id;
        const [x, y] = movingPlayerPosition(state, player, motion);
        const facing = moving && position(motion.to)[0] < position(player.pos)[0] ? -1 : 1;
        const pose = throwPose?.playerId === player.id ? throwPose : null;
        objects.push({ y: y + (pose ? 9 : .5), paint: () => drawPlayer(x, y, player, player === active,
          moving && !motion.still ? motion.progress * 1.35 : 0, facing, pose) });
      }
      objects.sort((a, b) => a.y - b.y).forEach(({ paint }) => paint());
      drawNames([hovered, active?.pos, ...next, ...commissionTargets], canvas.clientWidth >= 720 || view.zoom >= 2, sharedStations,
        commissionTargets);
      if (commissionTargets.length) {
        ctx.save();
        ctx.setTransform(pixels, 0, 0, pixels, 0, 0);
        for (const index of commissionTargets) {
          const [x, y] = position(index);
          const px = (x / width * view.zoom + view.x) * w / pixels;
          const py = (y / height * view.zoom + view.y) * h / pixels;
          polygon([[px - 5, py - 10], [px + 5, py - 10], [px, py - 2]], "#ffd882", "#65402e", 1.3);
          ellipse(px, py - 16, 10, 10, "#65402e");
          ellipse(px, py - 16, 8.7, 8.7, "#ffd882");
          text("委", px, py - 16, 11, "#422c3e", 900);
        }
        ctx.restore();
      }
      drawRouteSigns(view, pixels);
      if (items[selected]) drawDecorOutline(items[selected], "#ffdf91");
      if (preview) {
        if (preview.fits) {
          ctx.save();
          ctx.globalAlpha = .6;
          drawDecoration(preview.item);
          ctx.restore();
        }
        drawDecorOutline(preview.item, preview.fits ? "#a2ffce" : "#ff9085", true);
      }
      return animate;
    }

    const tileDepth = map.board.map((_, index) => index).sort((a, b) => position(a)[1] - position(b)[1]);
    const animatedStations = map.board.flatMap((tile, index) => {
      if (!["market", "battle", "portal"].includes(tile.type)) return [];
      if (Xiantu.isMarketPlaza(tile)) return [];
      const [x, y] = position(index);
      return [{ index, tile, x, y }];
    });
    const keyStations = [0, ...map.gates.keys(), ...map.exitForks,
      ...tileDepth.filter((index) => ["market", "portal"].includes(map.board[index].type))];
    return { render, position, throwLayout, walkDistance, focusPoint, decorBounds, decorFits, toCoordinate, tileAt, tileEditFits,
      projectGround, unprojectGround };
  }

  function direction(map, from, to) {
    const [u, v] = map.coordinates[from];
    const axes = (index) => {
      const [x, y] = map.coordinates[index];
      return [x - u, y - v];
    };
    const primary = ([dx, dy]) => keys[(Math.abs(dx) >= Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]).join(",")];
    const delta = axes(to);
    const arrow = primary(delta);
    const [first, second] = map.nextTiles(from);
    if (to !== second || arrow !== primary(axes(first))) return arrow;
    return Math.abs(delta[0]) >= Math.abs(delta[1]) ? keys[[0, Math.sign(delta[1]) || 1]] : keys[[Math.sign(delta[0]) || 1, 0]];
  }

  return { create, direction, width, height, decorTypes };
})();
