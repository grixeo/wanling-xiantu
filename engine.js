"use strict";

const Xiantu = (() => {
  const legacyBoard = [
    { name: "山门", icon: "門", type: "start", note: "+180 灵石", text: "抵达或经过山门可获得 180 灵石，基础修为奖励为 6。" },
    { name: "青竹坞", icon: "竹", type: "land", price: 120, rent: 35 },
    { name: "野渡机缘", icon: "緣", type: "chance", note: "抽取机缘" },
    { name: "碧泉谷", icon: "泉", type: "land", price: 160, rent: 45 },
    { name: "藏经阁", icon: "經", type: "study", gain: 12 },
    { name: "丹霞洞", icon: "丹", type: "land", price: 190, rent: 55 },
    { name: "坊市", icon: "市", type: "market", note: "领取 120 灵石 · 买装备", text: "从坊市领取宗门份例 120 灵石，还可用灵石购买武器和护甲。" },
    { name: "玄铁岭", icon: "鐵", type: "land", price: 220, rent: 65 },
    { name: "云海机缘", icon: "緣", type: "chance", note: "抽取机缘" },
    { name: "听雪台", icon: "雪", type: "land", price: 240, rent: 70 },
    { name: "诛邪阵", icon: "陣", type: "battle", enemy: {
      name: "噬阵妖狼", hp: 51, strength: 3, stones: 140, xp: 17, penalty: 110, drop: "fangSword", dropRate: .45,
      skills: [{ name: "疾风爪", power: 7 }, { name: "噬阵冲锋", power: 18, interruptible: true },
        { name: "裂甲撕咬", power: 9, guardReduction: 8 }, { name: "伏身反咬", power: 4 }],
    } },
    { name: "镜月湖", icon: "月", type: "land", price: 260, rent: 75 },
    { name: "闭关谷", icon: "靜", type: "study", gain: 18 },
    { name: "灵犀涧", icon: "犀", type: "land", price: 280, rent: 85 },
    { name: "浮岛机缘", icon: "緣", type: "chance", note: "抽取机缘" },
    { name: "栖凰峰", icon: "凰", type: "land", price: 310, rent: 90 },
    { name: "悟道碑", icon: "悟", type: "study", gain: 15 },
    { name: "紫霄观", icon: "霄", type: "land", price: 330, rent: 100 },
    { name: "渡劫台", icon: "雷", type: "risk", note: "迎接雷劫", text: "扛过此地雷劫的基础修为奖励为 22，失败损失 110 灵石。抵抗此地雷劫与突破境界分别判定。" },
    { name: "无尘岛", icon: "島", type: "land", price: 350, rent: 105 },
    { name: "沧海遁阵", type: "portal", note: "随机传送", text: "随机传送到一个普通站点，并结算落点效果。" },
    { name: "星河洞天", icon: "星", type: "land", price: 380, rent: 115 },
    { name: "天河灵池", icon: "池", type: "study", gain: 16 },
    { name: "昆仑秘境", icon: "崑", type: "land", price: 420, rent: 125 },
  ];
  const extensions = new Map([
    [3, { name: "竹影驿", icon: "驿", type: "land", price: 175, rent: 50 }],
    [9, { name: "落霞石", icon: "霞", type: "battle", enemy: {
      name: "霞火灵狐", hp: 35, strength: 0, stones: 85, xp: 12, penalty: 70, drop: "foxVest", dropRate: .55,
      skills: [{ name: "掠火爪", power: 6 }, { name: "迷魂狐火", power: 5, drain: 1 },
        { name: "焚尾扑", power: 17, interruptible: true }],
    } }],
    [15, { name: "白鹭洲", icon: "鹭", type: "land", price: 320, rent: 95 }],
    [21, { name: "银河传阵", type: "portal", destination: "镜月湖", note: "固定传送 · 镜月湖", text: "固定传送到镜月湖，并结算灵地效果。" }],
  ]);
  const legacyPositions = [];
  const compactOuter = [];
  legacyBoard.forEach((tile, index) => {
    legacyPositions.push(compactOuter.length);
    compactOuter.push(tile);
    if (extensions.has(index)) compactOuter.push(extensions.get(index));
  });
  const compactBranches = [
    {
      name: "洗剑秘径", from: 2, to: 4, coordinates: [[5, 6], [4, 6], [3, 6]],
      tiles: [
        { name: "洗剑池", icon: "剑", type: "study", gain: 16 },
        { name: "鹤鸣台", icon: "鹤", type: "land", price: 205, rent: 60 },
        { name: "竹林遁阵", type: "portal", destinationType: "study", note: "随机传送 · 修行站点", text: "随机传送到一处修行站点，并结算该站的修为奖励。" },
      ],
    },
    {
      name: "云桥秘径", from: 16, to: 18, coordinates: [[2, 1], [3, 1], [4, 1]],
      tiles: [
        { name: "云桥机缘", icon: "缘", type: "battle", enemy: {
          name: "云桥石灵", hp: 43, strength: 1, stones: 110, xp: 14, penalty: 90, drop: "stoneArmor", dropRate: .45,
          skills: [{ name: "碎石拳", power: 8 }, { name: "地脉回流", power: 0, heal: 7 },
            { name: "崩岩重击", power: 18, interruptible: true }],
        } },
        { name: "灵药圃", icon: "药", type: "land", price: 295, rent: 85 },
        { name: "观星崖", icon: "星", type: "study", gain: 19 },
      ],
    },
  ];
  const expanseAdditions = new Map([
    [2, { name: "伏龙坪", type: "land", price: 145, rent: 40 }],
    [5, { name: "浮云栈", type: "land", price: 200, rent: 60 }],
    [9, { name: "洗髓台", type: "study", gain: 14 }],
    [12, { name: "霜林秘宝", type: "chance", note: "抽取机缘" }],
    [16, { name: "青藤窟", type: "battle", enemy: {
      name: "缠云藤妖", hp: 42, strength: 1, stones: 110, xp: 14, penalty: 85, drop: "foxVest", dropRate: .55,
      skills: [{ name: "吸元藤", power: 5, heal: 4 }, { name: "缠云鞭", power: 9 },
        { name: "藤牢绞杀", power: 17, interruptible: true }],
    } }],
    [19, { name: "星罗阁", type: "land", price: 350, rent: 105 }],
    [23, { name: "流霞渡", type: "chance", note: "抽取机缘" }],
    [26, { name: "返照泉", type: "study", gain: 17 }],
  ]);
  const expanseOuter = compactOuter.flatMap((tile, index) =>
    expanseAdditions.has(index) ? [tile, expanseAdditions.get(index)] : [tile]);
  const expanseBranches = [
    {
      name: "洗剑秘径", from: 3, to: 13, exitFrom: "茶马栈",
      coordinates: [[6.2, 7.8], [4.8, 6.35], [3.4, 6], [1.65, 6], [2.5, 4.5], [2.5, 3.6]],
      tiles: [
        ...compactBranches[0].tiles.slice(0, 2),
        { ...compactBranches[0].tiles[2], destinationInside: true, text: "随机传送到一处秘径内的修行站点，并结算修为奖励。" },
        { name: "茶马栈", type: "land", price: 220, rent: 65 },
        { name: "云外坊市", type: "market", note: "领取 120 灵石 · 买装备", text: "秘径里的坊市，可领取 120 灵石并购买装备。" },
        { name: "玉露泉", type: "study", gain: 15 },
      ],
    },
    {
      name: "云桥秘径", from: 21, to: 31, exitFrom: "寒蛟潭",
      coordinates: [[3.65, 2.65], [5.2, 3.5], [6.35, 2.4], [8, 3.5], [6.75, 5.15], [7.4, 6.7]],
      tiles: [
        ...compactBranches[1].tiles,
        { name: "寒蛟潭", type: "battle", enemy: {
          name: "寒潭蛟", hp: 56, strength: 4, stones: 155, xp: 19, penalty: 120, drop: "fangSword", dropRate: .55,
          skills: [{ name: "寒潭扫尾", power: 7 }, { name: "冰魄吐息", power: 5, drain: 1 },
            { name: "裂潭冲撞", power: 18, interruptible: true }, { name: "潜鳞回刺", power: 5 }],
        } },
        { name: "月影矿", type: "land", price: 365, rent: 110 },
        { name: "灵火祭台", type: "study", gain: 20 },
      ],
    },
  ];

  const newSites = [
    ["栖霞谷", "青竹坞"], ["听松台", "藏经阁"], ["青岚集", "坊市"], ["霜羽巢", "落霞石"],
    ["白石窟", "野渡机缘"], ["杏花坞", "青竹坞"], ["玉简阁", "悟道碑"], ["龙涎草圃", "丹霞洞"],
    ["隐鹤峰", "紫霄观"], ["落星沙洲", "镜月湖"], ["回音涧", "天河灵池"], ["寻风渡", "云海机缘"],
    ["霁云台", "渡劫台"], ["净尘泉", "天河灵池"], ["玄霜谷", "青藤窟"], ["雾隐坡", "野渡机缘"],
    ["千灯坊", "坊市"], ["紫藤洞", "丹霞洞"], ["清音观", "紫霄观"], ["归鹭泽", "镜月湖"],
    ["碧玉矿", "昆仑秘境"], ["伏雷峰", "渡劫台"], ["夜雨栈", "青竹坞"], ["沉星渊", "青藤窟"],
    ["竹露台", "藏经阁"], ["石莲坞", "镜月湖"], ["金鳞潭", "落霞石"], ["丹凤集", "坊市"],
    ["长霞台", "野渡机缘"], ["云根崖", "昆仑秘境"], ["玄光碑", "悟道碑"], ["渡月滩", "云海机缘"],
    ["流萤谷", "青竹坞"], ["闻潮礁", "镜月湖"], ["清霜泉", "天河灵池"], ["栖雷崖", "渡劫台"],
    ["抱云坞", "青竹坞"], ["龙脊洞", "丹霞洞"], ["栖星阁", "紫霄观"], ["寻月渡", "云海机缘"],
    ["墨玉岭", "昆仑秘境"], ["桂影台", "藏经阁"], ["赤石寨", "落霞石"], ["镜雪潭", "镜月湖"],
    ["寒钟寺", "紫霄观"], ["碧霄峰", "昆仑秘境"], ["问天台", "悟道碑"], ["归鸿驿", "青竹坞"],
  ];

  function extendOuter(outer, paths, size, additions) {
    const positions = outer.map((_, index) => Math.round(index * size / outer.length));
    const expanded = Array(size);
    positions.forEach((position, index) => { expanded[position] = outer[index]; });
    let added = 0;
    const extra = size - outer.length;
    for (let index = 0; index < size; index++) {
      if (expanded[index]) continue;
      const tile = { ...additions[Math.floor(added * additions.length / extra)] };
      added++;
      if (tile.type === "land") {
        tile.price = 140 + Math.round(index / size * 27) * 10;
        tile.rent = Math.round(tile.price * .06) * 5;
      }
      expanded[index] = tile;
    }
    const branches = paths.map((branch) => ({ ...branch, from: positions[branch.from], to: positions[branch.to] }));
    const previousPositions = [...positions, ...branches.flatMap(({ tiles }) => tiles).map((_, index) => size + index)];
    return { expanded, branches, previousPositions };
  }

  function directedMap(map, links) {
    function previewRoutes(position, steps) {
      if (steps === 0) return [[]];
      return links[position].flatMap((tile) => previewRoutes(tile, steps - 1).map((route) => [tile, ...route]));
    }
    return { ...map, nextTiles: (position) => links[position], previewRoutes };
  }

  function buildMap(id, name, outer, paths, connections = []) {
    const board = [...outer];
    const outerSize = outer.length;
    const links = outer.map((_, index) => [(index + 1) % outerSize]);
    const gates = new Map();
    const exitForks = new Set();
    const branches = paths.map((branch) => {
      const first = board.length;
      const inside = branch.tiles.map((_, index) => first + index);
      const exit = branch.exitFrom ? branch.tiles.findIndex(({ name }) => name === branch.exitFrom) : inside.length - 1;
      const path = [branch.from, ...inside.slice(0, exit + 1), branch.to];
      links[branch.from].push(first);
      board.push(...branch.tiles);
      inside.forEach((id, index) => {
        const options = index === exit ? [branch.to] : [];
        if (index + 1 < inside.length) options.push(id + 1);
        links.push(options);
      });
      if (branch.exitFrom) exitForks.add(inside[exit]);
      gates.set(branch.from, { type: "entry", name: branch.name });
      gates.set(branch.to, { type: "exit", name: branch.name });
      return { ...branch, path };
    });
    for (const [from, to] of connections) {
      const start = board.findIndex((tile) => tile.name === from);
      const destination = board.findIndex((tile) => tile.name === to);
      links[start].push(destination);
    }
    const side = outerSize / 4;
    const spacing = 7 / side;
    const coordinates = outer.map((_, index) => {
      if (index < side) return [(side - index) * spacing, 7];
      if (index < side * 2) return [0, (side * 2 - index) * spacing];
      if (index < side * 3) return [(index - side * 2) * spacing, 0];
      return [7, (index - side * 3) * spacing];
    }).concat(branches.flatMap((branch) => branch.coordinates));
    return directedMap({ id, name, board, outerSize, coordinates, branches, gates, exitForks }, links);
  }

  function themedSites(sites) {
    return sites.map(([name, model]) => ({ ...expanseOuter.find((tile) => tile.name === model), name, model }));
  }

  function mapPortal(name, model, destinationMap, destination, mapName, portalFee = 0) {
    return { name, model, type: "portal", destinationMap, destination, portalFee,
      note: portalFee ? "可选传送 · " + portalFee + " 灵石" : "可选传送 · 免费返回",
      text: portalFee ? "停在此阵可选择支付 " + portalFee + " 灵石前往" + mapName + "的" + destination + "，也可以留在原地。" :
        "停在此阵可免费返回" + mapName + "的" + destination + "，也可以留下，下回合继续走。" };
  }

  const realmMapName = "太虚洞天";
  const expanseName = "九州云海";
  const realmEntry = "照虚台";
  const realmChance = .10;
  const realmPortalFee = 100;
  const extraExpanse = themedSites([
    ["晓风岭", "青竹坞"], ["霞光台", "悟道碑"], ["鸣玉涧", "镜月湖"],
    ["云鲸峡", "青藤窟"], ["飞虹渡", "云海机缘"],
    ["青莲泽", "镜月湖"], ["凝霞阁", "藏经阁"], ["飞雪峰", "渡劫台"],
    ["瑶花谷", "野渡机缘"], ["石火窟", "落霞石"],
  ]);
  extraExpanse.splice(1, 0, mapPortal("太虚传阵", "银河传阵", "realm", realmEntry, realmMapName, realmPortalFee));
  extraExpanse.splice(7, 0, mapPortal("星门传阵", "沧海遁阵", "realm", realmEntry, realmMapName, realmPortalFee));

  const realmSites = themedSites([
    ["太虚门", "山门"], [realmEntry, "悟道碑"], ["玉烟岭", "青竹坞"], ["白虹机缘", "云海机缘"],
    ["玄晶滩", "镜月湖"], ["藏星阁", "藏经阁"], ["紫烟洞", "丹霞洞"], ["灵霄坊", "坊市"],
    ["无相峰", "昆仑秘境"], ["玄狐岭", "落霞石"], ["清辉泉", "天河灵池"], ["浮星观", "紫霄观"],
    ["雾海寻珍", "野渡机缘"], ["琉璃窟", "丹霞洞"], ["雷音台", "渡劫台"], ["青霭泽", "镜月湖"],
    ["丹华阁", "藏经阁"], ["碧霞坪", "青竹坞"], ["月魄潭", "青藤窟"], ["问月碑", "悟道碑"],
    ["松月坞", "青竹坞"], ["群星机缘", "云海机缘"], ["碎星崖", "昆仑秘境"], ["流光池", "天河灵池"],
    ["归鹤观", "紫霄观"], ["听潮坊", "坊市"], ["赤霞巢", "落霞石"], ["青莲驿", "青竹坞"],
    ["落星渡", "云海机缘"], ["观澜泽", "镜月湖"], ["凝真台", "悟道碑"], ["留云观", "紫霄观"],
    ["银松谷", "青竹坞"], ["照月泉", "天河灵池"],
  ]);
  realmSites[0] = { ...realmSites[0], text: "抵达或经过太虚门可获得 180 灵石，基础修为奖励为 6。" };
  realmSites.splice(11, 0, mapPortal("归云传阵", "银河传阵", "expanse", "镜月湖", expanseName));
  realmSites.splice(28, 0, mapPortal("还真传阵", "沧海遁阵", "expanse", "白鹭洲", expanseName));

  const additions = themedSites(newSites);
  const compact = extendOuter(compactOuter, compactBranches, 72, additions);
  const previousExpanse = extendOuter(expanseOuter, expanseBranches, 84, additions);
  const previousLargeBoard = extendOuter(previousExpanse.expanded, previousExpanse.branches, 96, extraExpanse);
  const outerSites = previousLargeBoard.expanded.filter((_, index) => index % 4 !== 1);
  const movedSites = previousLargeBoard.expanded.filter((_, index) => index % 4 === 1);

  function innerCoordinate(index) {
    const step = index % 9;
    const near = 1.22;
    const far = 5.78;
    const distance = (far - near) * step / 9;
    const curve = .18 * Math.sin(Math.PI * step / 9);
    if (index < 9) return [far - distance, far - curve];
    if (index < 18) return [near + curve, far - distance];
    if (index < 27) return [near + distance, near + curve];
    return [far - curve, near + distance];
  }

  const innerBranches = previousLargeBoard.branches.map((branch, branchIndex) => {
    let nextSite = branchIndex * 12;
    const insertAfter = [3, 2, 2, 3, 2, 0];
    const tiles = branch.tiles.flatMap((tile, index) => {
      const additions = movedSites.slice(nextSite, nextSite + insertAfter[index]);
      nextSite += additions.length;
      return [tile, ...additions];
    });
    return {
      ...branch, tiles,
      from: outerSites.indexOf(previousLargeBoard.expanded[branch.from]),
      to: outerSites.indexOf(previousLargeBoard.expanded[branch.to]),
      coordinates: tiles.map((_, index) => innerCoordinate((3 + branchIndex * 18 + index) % 36)),
    };
  });
  const legacyExpanse = buildMap("expanse", expanseName, outerSites, innerBranches, [
    ["玉露泉", "云桥机缘"], ["灵火祭台", "洗剑池"],
  ]);

  function referenceExpanse(map, balanced = false) {
    const start = [267, 75], eastFork = [267, 160], westFork = [267, 220], eastExit = [267, 313];
    const westExit = [164, 313], outerFoot = [112, 313], outerTop = [112, 75], upperExit = [164, 75];
    const westJunction = [164, 220], ringFork = [354, 160], eastTop = [438, 160], eastFoot = [438, 238];
    const ringTop = [354, 200], ringRight = [392, 238], ringBottom = [354, 276], ringFoot = [354, 313];
    const boardPoint = ([x, y]) => [(x - 112) * 7 / 326, (y - 75) * 7 / 238];
    const stations = new Map();
    const coordinates = [];
    const links = [];
    const branches = [];
    function station(point) {
      if (!stations.has(point)) {
        stations.set(point, coordinates.length);
        coordinates.push(boardPoint(point));
        links.push([]);
      }
      return stations.get(point);
    }
    function connect(path, name) {
      for (let i = 1; i < path.length; i++) links[path[i - 1]].push(path[i]);
      if (name) branches.push({ name, from: path[0], to: path.at(-1), path });
    }
    function route(points, steps, name, arc) {
      const path = [station(points[0])];
      steps.forEach((count, index) => {
        const from = points[index], to = points[index + 1];
        for (let step = 1; step < count; step++) {
          const t = step / count;
          path.push(station(arc ? arc(t) : from.map((axis, i) => axis + (to[i] - axis) * t)));
        }
        path.push(station(to));
      });
      connect(path, name);
    }
    function around(from, to, steps, firstAngle, lastAngle, name) {
      route([from, to], [steps], name, (t) => {
        const angle = firstAngle + (lastAngle - firstAngle) * t;
        return [354 + 38 * Math.cos(angle), 238 + 38 * Math.sin(angle)];
      });
    }

    route([start, eastFork, westFork, eastExit, westExit, outerFoot, outerTop, upperExit, start],
      balanced ? [5, 4, 5, 6, 3, 15, 3, 6] : [8, 5, 9, 9, 5, 22, 5, 9]);
    const outerSize = coordinates.length;
    route([westFork, westJunction, upperExit], balanced ? [6, 9] : [4, 5], "左侧秘径");
    route([westJunction, westExit], balanced ? [6] : [3], "下行捷径");
    route([eastFork, ringFork, eastTop, eastFoot, ringRight], balanced ? [5, 5, 5, 3] : [4, 3, 3, 2], "右侧秘径");
    route([ringFork, ringTop], balanced ? [3] : [2], "提前入环");
    around(ringTop, ringRight, balanced ? 4 : 3, -Math.PI / 2, 0);
    around(ringRight, ringBottom, balanced ? 4 : 3, 0, Math.PI / 2);
    around(ringTop, ringBottom, balanced ? 8 : 5, -Math.PI / 2, -3 * Math.PI / 2, "圆环左侧");
    route([ringBottom, ringFoot, eastExit], balanced ? [2, 6] : [2, 2]);

    const gates = new Map([
      [station(westFork), { type: "entry", name: "左侧秘径" }], [station(eastFork), { type: "entry", name: "右侧秘径" }],
      [station(upperExit), { type: "exit", name: "左上" }], [station(westExit), { type: "exit", name: "左下" }],
      [station(eastExit), { type: "exit", name: "右侧秘径" }],
    ]);
    const ring = { center: boardPoint([354, 238]), radii: [38 * 7 / 326, 38 * 7 / 238] };
    const routeSigns = new Map([[0, "start"], [station(ringTop), "enter"], [station(ringRight), "enter"], [station(ringBottom), "leave"]]);
    const board = balanced ? placeSites(map, coordinates, outerSize) : map.board;
    return directedMap({ ...map, planar: true, ring, routeSigns, board, outerSize, coordinates, branches, gates, exitForks: new Set() }, links);
  }

  function placeSites(previous, coordinates, outerSize) {
    const board = Array(coordinates.length).fill(null);
    const remaining = new Set(previous.board.keys());
    function place(index, old) {
      board[index] = previous.board[old];
      remaining.delete(old);
    }
    function nearest(options, [x, y], positions) {
      let best, distance = Infinity;
      for (const index of options) {
        const [px, py] = positions[index];
        const next = ((px - x) * 320) ** 2 + ((py - y) * 210) ** 2;
        if (next < distance) [best, distance] = [index, next];
      }
      return best;
    }

    // Keep shared junctions and any stations already at the new spacing in place.
    coordinates.forEach(([x, y], index) => {
      const old = previous.coordinates.findIndex(([px, py]) => px === x && py === y);
      if (remaining.has(old)) place(index, old);
    });
    const open = (inside) => board.flatMap((tile, index) => !tile && (index >= outerSize) === inside ? [index] : []);
    for (const old of remaining) {
      const tile = previous.board[old];
      if (old < previous.outerSize && (tile.type === "market" || tile.type === "portal" || ["镜月湖", "白鹭洲"].includes(tile.name))) {
        place(nearest(open(false), previous.coordinates[old], coordinates), old);
      }
    }
    for (const index of open(false)) {
      const mainSites = [...remaining].filter((old) => old < previous.outerSize);
      place(index, nearest(mainSites, coordinates[index], previous.coordinates));
    }
    for (const old of remaining) {
      if (old >= previous.outerSize) place(nearest(open(true), previous.coordinates[old], coordinates), old);
    }
    for (const index of open(true)) place(index, nearest(remaining, coordinates[index], previous.coordinates));
    return board;
  }

  const denseExpanse = referenceExpanse(legacyExpanse);
  const maps = {
    compact: buildMap("compact", "浮岛小局", compact.expanded, compact.branches),
    expanse: referenceExpanse(denseExpanse, true),
  };
  const layoutChanges = [...previousLargeBoard.expanded, ...expanseBranches.flatMap(({ tiles }) => tiles)]
    .map((tile) => denseExpanse.board.indexOf(tile));
  const spacedPositions = denseExpanse.board.map((tile) => maps.expanse.board.indexOf(tile));
  const realmMap = buildMap("realm", realmMapName, realmSites, []);
  const recommendMap = (mode) => mode === "2" ? "compact" : "expanse";
  const mapIdFor = (state, player = current(state)) => player.map ?? state.map;
  const boardFor = (id) => id === "realm" ? realmMap : maps[id];
  const mapCache = new WeakMap();
  function mapById(state, id) {
    const base = id === "expanse" && state.legacyLayout ? legacyExpanse :
      id === "expanse" && (state.denseLayout || (state.version && state.version < 7)) ? denseExpanse : boardFor(id);
    const edits = state.mapEdits?.[id];
    if (edits === undefined) return base;
    if (!base?.board || !Array.isArray(edits)) return null;
    if (!mapCache.has(edits)) {
      let map = base;
      for (const edit of edits) {
        map = applyMapEdit(map, edit)?.map;
        if (!map) break;
      }
      mapCache.set(edits, map ?? null);
    }
    return mapCache.get(edits);
  }
  const mapFor = (state, player) => mapById(state, mapIdFor(state, player));
  const estatesFor = (state, id = mapIdFor(state)) => id === "realm" ? state.realmEstates : state.estates;

  const editableTypes = { land: "灵地", market: "坊市", battle: "妖兽格", portal: "传送阵", chance: "机缘", study: "修行", risk: "险地" };
  const editableTemplates = {
    land: legacyBoard[1], market: legacyBoard[6], battle: extensions.get(9), portal: legacyBoard[20],
    chance: legacyBoard[2], study: legacyBoard[4], risk: legacyBoard[18],
  };
  const fixedTargets = { compact: ["镜月湖"], expanse: ["镜月湖", "白鹭洲"], realm: [realmEntry] };
  const originalName = (tile) => tile.originalName ?? tile.name;
  const isMarketPlaza = (tile) => tile?.type === "market" && (tile.name === "坊市" || tile.originalName === "坊市");
  const plazaDefaults = Object.freeze({ size: 67, height: 0, cloudHeight: 0 });
  const plazaLimits = { size: [52, 84], height: [-12, 12], cloudHeight: [-6, 6] };
  const fixedIndex = (map, name) => map.board.findIndex((tile) => originalName(tile) === name);
  const portalTargets = (map, portal) => map.board.flatMap(({ type }, index) => type !== "portal" &&
    (!portal.destinationType || type === portal.destinationType) && (!portal.destinationInside || index >= map.outerSize) ? [index] : []);

  function applyMapEdit(map, edit) {
    if (!edit || !["add", "move", "delete", "properties"].includes(edit.action)) return null;
    const { action, index, to, at, type } = edit;
    const count = map.board.length;
    const indexValid = (id) => Number.isInteger(id) && id >= 0 && id < count;
    if (!indexValid(index)) return null;
    if ((action === "add" || action === "move") && (!Array.isArray(at) || at.length !== 2 ||
        !at.every((value) => Number.isFinite(value) && value >= -.52 && value <= 7.52))) return null;
    const board = [...map.board];
    const coordinates = [...map.coordinates];
    const links = board.map((_, i) => [...map.nextTiles(i)]);
    const tile = board[index];
    const fixed = fixedTargets[map.id].includes(originalName(tile));
    let branches = map.branches;
    let outerSize = map.outerSize;
    let remap = (i) => i;
    if (action === "properties") {
      const name = typeof edit.name === "string" ? edit.name.trim() : "";
      if (!name || name.length > 12 || board.some((item, i) => i !== index && item.name === name)) return null;
      if (type !== tile.type && (tile.type === "start" || tile.destinationMap || (fixed && type === "portal") ||
          !Object.hasOwn(editableTypes, type))) return null;
      const template = type === tile.type ? tile : editableTemplates[type];
      board[index] = { ...template, name, model: template.model ?? template.name, originalName: originalName(tile) };
      if (edit.plaza !== undefined) {
        if (!isMarketPlaza(board[index]) || !edit.plaza || !Object.entries(plazaLimits).every(([key, [min, max]]) => {
          const value = edit.plaza[key];
          return Number.isInteger(value) && value >= min && value <= max;
        })) return null;
        const { size, height, cloudHeight } = edit.plaza;
        board[index].plaza = { size, height, cloudHeight };
      }
    } else if (action === "move") {
      coordinates[index] = at;
    } else if (action === "add") {
      if (!indexValid(to) || !links[index].includes(to)) return null;
      const outer = index < outerSize && to < outerSize && links[index][0] === to;
      const added = outer ? outerSize++ : count;
      remap = (i) => i >= added ? i + 1 : i;
      let number = 1;
      while (board.some((item) => item.name === "新站点" + number)) number++;
      board.splice(added, 0, { ...editableTemplates.land, name: "新站点" + number, model: editableTemplates.land.name, originalName: "" });
      coordinates.splice(added, 0, at);
      const next = links.map((list, from) => list.map((target) => from === index && target === to ? added : remap(target)));
      next.splice(added, 0, [remap(to)]);
      links.splice(0, links.length, ...next);
      branches = branches.map((branch) => ({ ...branch, from: remap(branch.from), to: remap(branch.to),
        path: branch.path.flatMap((from, i) => from === index && branch.path[i + 1] === to ? [remap(from), added] : [remap(from)]) }));
    } else {
      const predecessors = links.flatMap((list, from) => list.includes(index) ? [from] : []);
      if (index === 0 || fixed || tile.destinationMap || map.gates.has(index) || map.exitForks.has(index) ||
          predecessors.length !== 1 || links[index].length !== 1 || predecessors[0] === links[index][0] ||
          branches.some((branch) => branch.path.length === 3 && branch.path[1] === index) ||
          (index < outerSize && outerSize <= 4)) return null;
      const successor = links[index][0];
      links[predecessors[0]] = links[predecessors[0]].map((target) => target === index ? successor : target);
      if (new Set(links[predecessors[0]]).size !== links[predecessors[0]].length) return null;
      remap = (i) => i > index ? i - 1 : i;
      board.splice(index, 1);
      coordinates.splice(index, 1);
      links.splice(index, 1);
      for (const list of links) for (let i = 0; i < list.length; i++) list[i] = remap(list[i]);
      if (index < outerSize) outerSize--;
      branches = branches.map((branch) => ({ ...branch, from: remap(branch.from), to: remap(branch.to),
        path: branch.path.filter((i) => i !== index).map(remap) }));
    }
    const gates = new Map([...map.gates].map(([key, info]) => [remap(key), info]));
    const exitForks = new Set([...map.exitForks].map(remap));
    const routeSigns = map.routeSigns && new Map([...map.routeSigns].map(([key, sign]) => [remap(key), sign]));
    const updated = directedMap({ ...map, board, coordinates, outerSize, branches, gates, exitForks, routeSigns }, links);
    if (board.some((item) => item.destinationType && !portalTargets(updated, item).length)) return null;
    return { map: updated, remap };
  }

  function editMap(state, id, edit, acceptGeometry) {
    if (!edit || ![state.map, ...(state.map === "expanse" ? ["realm"] : [])].includes(id) ||
        ["walk", "teleport", "breakthrough"].includes(state.phase)) return false;
    const before = mapById(state, id);
    const changingType = edit.action === "properties" && edit.type !== before.board[edit.index]?.type;
    if (edit.action === "delete" || changingType) {
      if (estatesFor(state, id)[edit.index] || state.players.some((p) => mapIdFor(state, p) === id && p.pos === edit.index)) return false;
      if (state.players.some(({ out, commission }) =>
        !out && commission?.map === id && commission.target === edit.index)) return false;
    }
    const change = applyMapEdit(before, edit);
    if (!change || (acceptGeometry && !acceptGeometry(change.map))) return false;
    const { map, remap } = change;
    const edits = [...(state.mapEdits?.[id] ?? []), edit];
    mapCache.set(edits, map);
    state.mapEdits = { ...state.mapEdits, [id]: edits };
    const estates = map.board.map(() => null);
    estatesFor(state, id).forEach((item, index) => {
      if (edit.action !== "delete" || index !== edit.index) estates[remap(index)] = item;
    });
    if (id === "realm") state.realmEstates = estates;
    else state.estates = estates;
    for (const player of state.players) {
      if (mapIdFor(state, player) === id) player.pos = remap(player.pos);
      if (player.commission?.map === id) player.commission.target = remap(player.commission.target);
    }
    return true;
  }

  function restorePrevious(saved) {
    if (!saved || !Array.isArray(saved.players) || saved.players.length < 2 ||
        saved.players.length > (saved.version >= 5 ? identities.length : 4) || !Array.isArray(saved.estates)) return null;
    if ([4, 5, 6, 7].includes(saved.version)) {
      if (saved.version < 6 && saved.mapEdits?.expanse?.length) saved = { ...saved, legacyLayout: true };
      const validPosition = (pos, id) => Number.isInteger(pos) && pos >= 0 && pos < mapById(saved, id)?.board?.length;
      const canUseMap = (id) => id === saved.map || (saved.map === "expanse" && id === "realm");
      if (!current(saved) || saved.estates.length !== mapById(saved, saved.map)?.board?.length ||
          (saved.map === "expanse" && (!Array.isArray(saved.realmEstates) || saved.realmEstates.length !== mapById(saved, "realm")?.board?.length)) ||
          !saved.players.every((player) => canUseMap(mapIdFor(saved, player)) && validPosition(player.pos, mapIdFor(saved, player)))) return null;
      const targetMap = saved.portalMap ?? mapIdFor(saved);
      if (saved.phase === "teleport" && (!canUseMap(targetMap) || !validPosition(saved.portalTarget, targetMap))) return null;
      if (saved.phase === "portal-choice" && mapFor(saved).board[current(saved).pos].portalFee === undefined) return null;
      if (saved.version >= 6) return saved;
      if (saved.version === 5 || saved.map !== "expanse") return { ...saved, version: 6 };
      const estates = maps.expanse.board.map(() => null);
      saved.estates.forEach((estate, index) => { estates[layoutChanges[index]] = estate; });
      return {
        ...saved, version: 6, estates,
        players: saved.players.map((player) => player.map === "realm" ? player : { ...player, pos: layoutChanges[player.pos] }),
        ...(saved.phase === "teleport" && targetMap === "expanse" && { portalTarget: layoutChanges[saved.portalTarget] }),
      };
    }
    const map = saved.version === 1 ? "compact" : saved.map ?? "compact";
    const expanseV3 = previousLargeBoard.previousPositions.map((index) => layoutChanges[index]);
    const expanseV2 = previousExpanse.previousPositions.map((index) => expanseV3[index]);
    const previousPositions = saved.version === 1 ? legacyPositions.map((index) => compact.previousPositions[index]) :
      saved.version === 2 ? { compact: compact.previousPositions, expanse: expanseV2 }[map] :
      saved.version === 3 ? { compact: maps.compact.board.map((_, index) => index), expanse: expanseV3 }[map] : undefined;
    if (!previousPositions || saved.estates.length !== previousPositions.length ||
        !saved.players.every(({ pos }) => Number.isInteger(pos) && previousPositions[pos] !== undefined) ||
        (saved.phase === "teleport" && !Number.isInteger(previousPositions[saved.portalTarget]))) return null;
    const estates = maps[map].board.map(() => null);
    saved.estates.forEach((estate, index) => { estates[previousPositions[index]] = estate; });
    return {
      ...saved, version: 6, map, estates,
      ...(map === "expanse" && { realmEstates: realmMap.board.map(() => null) }),
      players: saved.players.map((player) => ({ ...player, pos: previousPositions[player.pos] })),
      ...(saved.phase === "teleport" && { portalTarget: previousPositions[saved.portalTarget] }),
    };
  }
  function restore(saved) {
    const state = restorePrevious(saved);
    if (!state) return state;
    state.roundLimit = matchRoundLimit(state.roundLimit);
    state.xpScoreMultiplier ??= state.phase === "gameover" ? 8 : xpScoreMultiplier;
    state.ascensionEndsMatch = state.ascensionEndsMatch !== false;
    if (!Array.isArray(state.breakthroughs)) {
      state.breakthroughs = [];
      state.breakthroughLogStartRound = state.round;
    }
    if (!Array.isArray(state.ascensions)) {
      const ascensionWin = state.phase === "gameover" && state.players[state.winner] &&
        (state.winReason === "ascension" || (!state.winReason && state.ending?.includes("飞升")));
      state.ascensions = ascensionWin ? [{ playerId: state.winner, round: state.round }] : [];
    }
    for (const player of state.players) {
      player.ledger ??= { xp: {}, income: {}, expense: {}, openingXp: player.xp, openingBalance: player.money };
      player.bag ??= [];
      if (Number.isInteger(player.breakthroughAid)) {
        const cultivation = cultivationInfo(player.xp);
        if (cultivation?.threshold === player.breakthroughAid) {
          player.breakthroughAid = cultivation.material.id;
          player.bag.push(player.breakthroughAid);
        } else delete player.breakthroughAid;
      }
    }
    if (state.version === 7) return state;
    state.version = 7;
    if (state.legacyLayout) return state;
    if (state.mapEdits?.expanse?.length) {
      state.denseLayout = true;
      return state;
    }
    if (state.map !== "expanse") return state;
    const estates = state.estates;
    state.estates = spacedPositions.map(() => null);
    estates.forEach((estate, index) => { state.estates[spacedPositions[index]] = estate; });
    state.players = state.players.map((player) => {
      const commission = player.commission;
      return {
        ...player,
        ...(mapIdFor(state, player) === "expanse" && { pos: spacedPositions[player.pos] }),
        ...(commission?.map === "expanse" && { commission: { ...commission, target: spacedPositions[commission.target] } }),
      };
    });
    if (state.phase === "teleport" && (state.portalMap ?? mapIdFor(state)) === "expanse") {
      state.portalTarget = spacedPositions[state.portalTarget];
    }
    return state;
  }

  const cards = [
    { text: "灵鹤衔来乾坤袋", money: 150 },
    { text: "替坊市炼制护心丹", money: 100, xp: 4 },
    { text: "残卷显现上古心法", xp: 14 },
    { text: "误入迷雾，耗去传送符", money: -75 },
    { text: "山中遇仙，指点一式", xp: 17 },
    { text: "灵药成熟，采得玉髓", money: 65, xp: 8 },
    { text: "给受伤的灵兽买药", money: -70, xp: 12 },
    { text: "古剑认主，剑意灌顶", xp: 19 },
  ];
  const identities = [
    { name: "青岚", mark: "岚", color: "#8cceb0" },
    { name: "赤霄", mark: "霄", color: "#dfaa80" },
    { name: "玄月", mark: "月", color: "#b6a9dc" },
    { name: "星禾", mark: "禾", color: "#96bdd5" },
    { name: "白榆", mark: "榆", color: "#f1d783" },
    { name: "临渊", mark: "渊", color: "#efa9bf" },
  ];
  const professions = [
    { key: "sword", name: "剑修", technique: {
      name: "贯虹一剑", qiCost: 1, damage: ({ sword }) => sword + 12,
      description: "比御剑多打 12 点伤害",
    } },
    { key: "body", name: "体修", technique: {
      name: "金刚反震", blocksDamage: true, damage: ({ incoming }) => 6 + Math.floor(incoming / 2),
      description: "挡住本轮气血伤害，反击 6 点加预告伤害的一半（向下取整）。夺灵和妖兽回血仍会结算",
    } },
    { key: "talisman", name: "符修", technique: {
      name: "镇灵符", qiCost: 1, cancelsMove: true, damage: () => 6,
      description: "造成 6 点伤害，封住妖兽本轮招式，连附带效果也一起取消",
    } },
    { key: "alchemy", name: "丹修", technique: {
      name: "回元丹", maxHealing: 18, fillsQi: true,
      description: "最多恢复 18 点气血，灵力补满至 2 点。妖兽仍会出手",
    } },
  ];
  const playerIdentity = (id) => identities[id];
  const profession = (player) => professions[(player.lobbySeat ?? player.id) % professions.length];
  const realms = [
    ["炼气", 0], ["筑基", 20], ["金丹", 42], ["元婴", 65], ["化神", 90],
    ["炼虚", 115], ["合体", 140], ["大乘", 165], ["渡劫", 185], ["飞升", 210],
  ];
  const equipment = {
    pineSword: { name: "青竹剑", slot: "weapon", bonus: 3, price: 210 },
    thunderSword: { name: "引雷剑", slot: "weapon", bonus: 6, price: 410 },
    linenArmor: { name: "灵布甲", slot: "armor", bonus: 9, price: 180 },
    cloudArmor: { name: "云纹甲", slot: "armor", bonus: 17, price: 360 },
    fangSword: { name: "妖牙剑", slot: "weapon", bonus: 8, buyback: 240 },
    foxVest: { name: "霞狐衣", slot: "armor", bonus: 12, buyback: 130 },
    stoneArmor: { name: "云岩护甲", slot: "armor", bonus: 21, buyback: 220 },
  };
  const shopItems = ["pineSword", "thunderSword", "linenArmor", "cloudArmor"];
  const breakthroughMaterials = [
    { id: "ganoderma", name: "地脉灵芝", price: 120, bonus: 10, battleDrop: .30, chanceDrop: .20 },
    { id: "lotus", name: "紫府仙莲", price: 240, bonus: 15, battleDrop: .18, chanceDrop: .12 },
    { id: "heavenFruit", name: "九转天心果", price: 420, bonus: 20, battleDrop: .08, chanceDrop: .05, dropMap: "realm" },
  ];
  const breakthroughMaterial = (id) => breakthroughMaterials.find((item) => item.id === id);
  const startingStones = 780;
  const ascensionXp = realms.at(-1)[1];
  const roundLimit = 22;
  const matchRoundLimit = (rounds) => Number.isSafeInteger(rounds) && rounds >= 1 ? rounds : roundLimit;
  const refineCost = 85;
  const refineGain = 10;
  const maxLevel = 2;
  const current = (state) => state.players[state.turn];
  const realmIndex = (xp) => realms.findLastIndex(([, threshold]) => xp >= threshold);
  const realm = (xp) => realms[realmIndex(xp)][0];
  function cultivationInfo(xp) {
    const level = realmIndex(xp);
    const next = realms[level + 1];
    if (!next) return null;
    return { next: next[0], threshold: next[1], floor: realms[level][1],
      yieldPercent: 100 - level * 5, chance: 95 - level * 5, setback: 2 + level,
      material: breakthroughMaterials[Math.floor(level / 3)] };
  }

  function breakthroughChance(player, info = cultivationInfo(player.xp)) {
    if (!info) return 0;
    const prepared = player.breakthroughAid === info.material.id && player.bag.includes(info.material.id);
    return Math.min(100, info.chance + (prepared ? info.material.bonus : 0));
  }

  function breakthroughDropInfo(player, mapId, fromBattle) {
    const info = cultivationInfo(player.xp);
    if (player.out || !info) return null;
    const { material } = info;
    if (material.dropMap && material.dropMap !== mapId) return null;
    return { id: material.id, name: material.name, rate: fromBattle ? material.battleDrop : material.chanceDrop };
  }

  function cultivationGain(xp, amount) {
    const info = cultivationInfo(xp);
    if (!info || !amount) return 0;
    return Math.min(ascensionXp - xp, Math.max(1, Math.round(amount * info.yieldPercent / 100)));
  }

  function combatStats(xp) {
    const level = realmIndex(xp);
    return { hp: 35 + level * 5, attack: 10 + level * 2 };
  }
  const equipped = (player, slot) => equipment[player.equipment?.[slot]];
  function equipmentBonus(player) {
    return { hp: equipped(player, "armor")?.bonus ?? 0, attack: equipped(player, "weapon")?.bonus ?? 0 };
  }

  function equipmentUpgrade(player, id) {
    const item = equipment[id];
    return item.bonus > (equipped(player, item.slot)?.bonus ?? 0);
  }

  function equip(player, id) {
    const { slot } = equipment[id];
    const previous = player.equipment?.[slot];
    if (previous) player.bag.push(previous);
    (player.equipment ??= {})[slot] = id;
  }

  function bagItems(player) {
    const counts = new Map();
    for (const id of player.bag) counts.set(id, (counts.get(id) ?? 0) + 1);
    return [...counts].map(([id, count]) => ({ id, count }));
  }

  function canChangeEquipment(state) {
    return !current(state).out && !["walk", "battle", "teleport", "breakthrough", "gameover"].includes(state.phase);
  }

  function equipFromBag(state, id) {
    const player = current(state);
    const item = equipment[id];
    const index = player.bag.indexOf(id);
    if (!canChangeEquipment(state) || !item || index < 0 || player.equipment?.[item.slot] === id) return false;
    player.bag.splice(index, 1);
    equip(player, id);
    log(state, player.name + "换上了" + item.name + "。");
    return true;
  }

  function prepareBreakthroughAid(state, id = null) {
    if (!canChangeEquipment(state)) return false;
    const player = current(state);
    if (id === null) {
      if (!player.breakthroughAid) return false;
      delete player.breakthroughAid;
      return true;
    }
    const cultivation = cultivationInfo(player.xp);
    if (cultivation?.material.id !== id || !player.bag.includes(id) || player.breakthroughAid === id) return false;
    player.breakthroughAid = id;
    log(state, player.name + "选好了" + cultivation.material.name + "，留待下次突破" + cultivation.next + "。");
    return true;
  }

  const commissionRewards = {
    battle: { stones: 420 }, study: { stones: 120 }, return: { stones: 240, item: "linenArmor" },
  };
  const commissionCompletions = new WeakMap();
  const breakthroughNotices = new WeakMap();

  function commissionOffers(state) {
    const player = current(state);
    if (state.phase !== "market" || player.out || player.commission || player.commissionAbandoned) return [];
    const map = mapFor(state);
    const visit = (player.marketVisits ?? 1) - 1 + player.id;
    const sources = state.map === "expanse" ? [map, mapById(state, map.id === "realm" ? "expanse" : "realm")] : [map];
    const pool = [];
    for (const kind of ["battle", "study"]) {
      for (const source of sources) {
        const targets = source.board.flatMap((tile, index) => tile.type === kind ? [index] : []);
        if (!targets.length) continue;
        pool.push({ kind, map: source.id, target: targets[visit % targets.length] });
        break;
      }
    }
    if (state.map === "expanse") pool.push({ kind: "return" });
    const offset = pool.length ? visit % pool.length : 0;
    return [...pool.slice(offset), ...pool.slice(0, offset)].slice(0, 2);
  }

  function commissionInfo(state, commission) {
    const { kind, target } = commission;
    const { stones, item } = commissionRewards[kind];
    const reward = stones + " 灵石" + (item ? " + " + equipment[item].name : "");
    if (kind === "return") return { goal: "从太虚洞天返回九州云海", reward };
    const map = mapById(state, commission.map);
    const tile = map.board[target];
    const goal = kind === "battle" ? "击败" + tile.name + "的" + tile.enemy.name : "落在" + tile.name;
    return { goal: map.name + " · " + goal, reward };
  }

  function commissionWaypoints(state, map, commission = current(state).commission) {
    const player = current(state);
    if (!commission || player.out || state.phase === "gameover") return null;
    if (commission.map === map.id) return { targets: [commission.target], label: "委托目标" };
    const destination = commission.map ?? (map.id === "realm" ? "expanse" : "realm");
    const targets = map.board.flatMap((tile, index) => tile.destinationMap === destination ? [index] : []);
    if (!targets.length) return null;
    return { targets, label: destination === "realm" ? "委托入口" : "委托出口" };
  }

  function commissionPath(map, from, targets) {
    const previous = new Map([[from, null]]);
    const queue = [from];
    for (const index of queue) {
      if (targets.includes(index)) {
        const path = [];
        for (let tile = index; tile !== null; tile = previous.get(tile)) path.push(tile);
        return path.reverse();
      }
      for (const next of map.nextTiles(index)) {
        if (previous.has(next)) continue;
        previous.set(next, index);
        queue.push(next);
      }
    }
    return null;
  }

  function stepsToCommission(map, from, targets, initialSteps = 1) {
    const path = commissionPath(map, from, targets);
    return path ? path.length - 1 + initialSteps : Infinity;
  }

  function commissionTravel(state, commission) {
    let map = mapFor(state);
    const returning = commission.kind === "return";
    const destinations = returning ? (map.id === "realm" ? ["expanse"] : ["realm", "expanse"]) :
      commission.map === map.id ? [] : [commission.map];
    const transfers = [];
    let routes = [{ pos: current(state).pos, steps: 0, fee: 0, legs: [] }];
    for (const id of destinations) {
      const next = mapById(state, id);
      const portals = map.board.flatMap((tile, index) => tile.destinationMap === id ?
        [{ index, arrival: fixedIndex(next, tile.destination), fee: tile.portalFee }] : []);
      routes = routes.flatMap((route) => portals.flatMap(({ index, arrival, fee }) => {
        const path = commissionPath(map, route.pos, [index]);
        return path ? [{ pos: arrival, steps: route.steps + path.length - 1,
          fee: route.fee + fee, legs: [...route.legs, { map: map.id, path }] }] : [];
      }));
      transfers.push(next.name);
      map = next;
    }
    let shortest = { steps: Infinity, fee: 0, legs: [] };
    for (const route of routes) {
      const path = returning ? null : commissionPath(map, route.pos, [commission.target]);
      if (!returning && !path) continue;
      const steps = route.steps + (path ? path.length - 1 : 0);
      if (steps < shortest.steps || (steps === shortest.steps && route.fee < shortest.fee)) {
        const legs = path ? [...route.legs, { map: map.id, path }] : route.legs;
        shortest = { steps, fee: route.fee, legs };
      }
    }
    return { ...shortest, transfers };
  }

  function acceptCommission(state, index) {
    if (!Number.isInteger(index)) return false;
    const commission = commissionOffers(state)[index];
    if (!commission) return false;
    const player = current(state);
    player.commission = commission;
    log(state, player.name + "接下宗门委托 · " + commissionInfo(state, commission).goal + "。");
    return true;
  }

  function abandonCommission(state) {
    const player = current(state);
    if (!player.commission || player.out || state.phase === "gameover" || state.phase === "teleport") return false;
    delete player.commission;
    player.commissionAbandoned = true;
    log(state, player.name + "放弃了宗门委托，下次到坊市可接取新的委托。");
    return true;
  }

  function completeCommission(state, player, kind) {
    const commission = player.commission;
    if (commission?.kind !== kind || (kind !== "return" &&
        (commission.map !== mapIdFor(state, player) || commission.target !== player.pos))) return;
    const { goal } = commissionInfo(state, commission);
    delete player.commission;
    const { stones, item } = commissionRewards[kind];
    changeMoney(player, stones, "宗门委托");
    let gear = "";
    if (item) {
      const upgrade = equipmentUpgrade(player, item);
      if (upgrade) equip(player, item);
      else player.bag.push(item);
      gear = "，获得" + equipment[item].name + (upgrade ? "并装备" : "，已放入背包");
    }
    const reward = stones + " 灵石" + gear;
    commissionCompletions.set(state, { player: player.name, goal, reward });
    log(state, player.name + "完成宗门委托 · " + goal + "，领取 " + reward + "。");
  }

  function takeCommissionCompletion(state) {
    const completion = commissionCompletions.get(state);
    commissionCompletions.delete(state);
    return completion;
  }

  function takeBreakthroughNotice(state) {
    const notice = breakthroughNotices.get(state);
    breakthroughNotices.delete(state);
    return notice;
  }

  function buyEquipment(state, id) {
    if (state.phase !== "market" || !shopItems.includes(id)) return false;
    const player = current(state);
    const item = equipment[id];
    if (player.money < item.price || !equipmentUpgrade(player, id)) return false;
    equip(player, id);
    changeMoney(player, -item.price, "购置装备");
    log(state, player.name + "花费 " + item.price + " 灵石购入并装备了" + item.name + "。");
    return true;
  }

  function buyBreakthroughAid(state) {
    const player = current(state);
    const info = cultivationInfo(player.xp);
    if (state.phase !== "market" || player.out || !info || player.money < info.material.price) return false;
    const { id, name, price } = info.material;
    changeMoney(player, -price, "购买天材地宝");
    player.bag.push(id);
    log(state, player.name + "花费 " + price + " 灵石购入" + name + "，已放入背包。");
    return true;
  }

  function marketSaleItems(player) {
    return bagItems(player).flatMap(({ id, count }) => {
      const available = count - Number(player.breakthroughAid === id);
      const item = equipment[id] ?? breakthroughMaterial(id);
      return available > 0 ? [{ id, count: available, name: item.name, buyback: item.buyback ?? Math.floor(item.price / 2) }] : [];
    });
  }

  function marketSaleOffers(state) {
    const seller = current(state);
    const deeds = holdings(state, seller).map(({ estate, index, tile, map }) => ({
      id: "land:" + map + ":" + index, name: tile.name, mapName: mapById(state, map).name,
      estate, valuation: value(tile, estate), rent: rent(tile, estate),
    }));
    return [...deeds, ...marketSaleItems(seller)];
  }

  function marketSaleBuyers(state, id) {
    const seller = current(state);
    const item = marketSaleOffers(state).find((entry) => entry.id === id);
    if (state.phase !== "market" || seller.out || !item) return [];
    return state.players.filter((buyer) => {
      if (buyer === seller || buyer.out) return false;
      if (equipment[id]) return equipmentUpgrade(buyer, id);
      if (!buyer.cpu) return true;
      if (item.estate) return buyer.money > 100;
      return cultivationInfo(buyer.xp)?.material.id === id && !buyer.bag.includes(id);
    });
  }

  function sellMarketItem(state, id, buyerId = null, quote) {
    const seller = current(state);
    if (state.phase !== "market" || seller.out) return false;
    const item = marketSaleOffers(state).find((entry) => entry.id === id);
    if (!item || (item.estate && buyerId === null)) return false;
    const buyer = buyerId === null ? null : marketSaleBuyers(state, id).find((player) => player.id === buyerId);
    const price = buyerId === null ? item.buyback : quote;
    if (buyerId !== null && (!buyer || !Number.isSafeInteger(price) || price < 1 || buyer.money < price ||
        (buyer.cpu && (price > (item.valuation ?? item.buyback * 2) || buyer.money - price < 100)))) return false;
    if (buyer) {
      if (item.estate) item.estate.owner = buyer.id;
      else if (equipment[id]) equip(buyer, id);
      else buyer.bag.push(id);
      changeMoney(buyer, -price, item.estate ? "向玩家购地" : "玩家购入");
    }
    if (!item.estate) seller.bag.splice(seller.bag.indexOf(id), 1);
    changeMoney(seller, price, item.estate ? "出售灵地" : buyer ? "玩家售卖" : "坊市回收");
    log(state, seller.name + "以 " + price + " 灵石将" + item.name + "卖给" + (buyer?.name ?? "坊市") + "。");
    return true;
  }

  function awardBreakthroughAid(state, player, rng, fromBattle) {
    const drop = breakthroughDropInfo(player, mapIdFor(state, player), fromBattle);
    if (!drop || rng() >= drop.rate) return;
    player.bag.push(drop.id);
    const source = fromBattle ? "击败妖兽后找到" : "在机缘中发现";
    log(state, player.name + source + drop.name + "，已放入背包。");
  }

  function leaveMarket(state) {
    if (state.phase !== "market") return false;
    state.phase = "end";
    return true;
  }
  const upgradeCost = (tile) => Math.ceil(tile.price / 20) * 10;
  const rent = (tile, estate) => tile.rent * (1 + estate.level);
  const value = (tile, estate) => tile.price + upgradeCost(tile) * estate.level;
  const liquidation = (tile, estate) => Math.floor(value(tile, estate) * .6);
  const holdings = (state, player) => (state.realmEstates ? [state.map, "realm"] : [state.map]).flatMap((id) =>
    estatesFor(state, id).flatMap((estate, index) =>
      estate?.owner === player.id ? [{ estate, index, tile: mapById(state, id).board[index], map: id }] : []));
  const xpScoreMultiplier = 9;
  const beastBounty = (enemy) => enemy.stones + 110;
  function scoreBreakdown(state, player) {
    const stones = player.money;
    const land = holdings(state, player).reduce((sum, { tile, estate }) => sum + value(tile, estate), 0);
    const cultivation = player.xp * (state.xpScoreMultiplier ?? xpScoreMultiplier);
    return { stones, land, cultivation, total: stones + land + cultivation };
  }
  const score = (state, player) => scoreBreakdown(state, player).total;
  const rank = (state) => state.players.filter((player) => !player.out).sort((a, b) =>
    score(state, b) - score(state, a) || b.xp - a.xp || b.money - a.money || a.id - b.id);

  function create(mode = "solo", map = recommendMap(mode), mapEdits, rounds = roundLimit, ascensionEndsMatch = true) {
    const size = mode === "solo" ? 3 : Number(mode);
    const players = identities.slice(0, size).map((identity, id) => ({
      ...identity, id, cpu: mode === "solo" && id > 0, pos: 0, money: startingStones, xp: 0, out: false, equipment: {}, bag: [],
      ledger: { xp: {}, income: { "开局份例": startingStones }, expense: {} },
    }));
    return {
      version: 7, players, mode, map, round: 1, turn: 0, phase: "roll", refined: false, remaining: 0,
      roundLimit: matchRoundLimit(rounds),
      xpScoreMultiplier,
      ascensionEndsMatch: ascensionEndsMatch !== false,
      ascensions: [],
      breakthroughs: [],
      estates: mapById({ mapEdits }, map).board.map(() => null), dice: null,
      journal: ["九州山门已开，各位道友领到 " + startingStones + " 灵石。"],
      ...(map === "expanse" && { realmEstates: mapById({ mapEdits }, "realm").board.map(() => null) }),
      ...(mapEdits && { mapEdits }),
      detail: "", winner: null, ending: "",
    };
  }

  function log(state, message) {
    state.journal.unshift(message);
    state.journal.length = Math.min(state.journal.length, 28);
    state.detail = message;
  }

  function finish(state, player, reason) {
    state.winner = player.id;
    state.winReason = reason;
    state.ending = {
      ascension: "渡过最后一重雷劫，飞升成仙！",
      last: "成为最后留在九州的修士！",
      wealth: "凭总仙资问鼎九州！",
    }[reason];
    state.phase = "gameover";
    log(state, player.name + state.ending);
  }

  function addLedgerAmount(entries, source, amount) {
    if (amount) entries[source] = (entries[source] ?? 0) + amount;
  }

  function changeMoney(player, amount, source) {
    player.money += amount;
    addLedgerAmount(amount < 0 ? player.ledger.expense : player.ledger.income, source, Math.abs(amount));
  }

  function recordBreakthrough(state, record) {
    state.breakthroughs.push(record);
    const notice = { ...record, player: state.players[record.playerId].name };
    if (record.lost === undefined && record.realm === "飞升" && !state.ascensionEndsMatch) {
      notice.remaining = state.roundLimit - record.round;
    }
    breakthroughNotices.set(state, notice);
  }

  function gainXp(state, player, amount, source, rng, offerChoice = true) {
    const gained = cultivationGain(player.xp, amount);
    if (!gained) return;
    const info = cultivationInfo(player.xp);
    const breakthrough = player.xp + gained >= info.threshold;
    const material = info.material.id;
    const hasMaterial = player.bag.includes(material);
    const prepared = hasMaterial && player.breakthroughAid === material;
    if (breakthrough && offerChoice && !player.cpu && hasMaterial && !prepared) {
      state.pendingBreakthrough = { amount, source, resumePhase: state.phase };
      state.phase = "breakthrough";
      log(state, player.name + "即将突破" + info.next + "，请选择是否使用" + info.material.name + "。");
      return;
    }
    const chance = breakthroughChance(player, info);
    const record = breakthrough ? { playerId: player.id, round: state.round, realm: info.next,
      material: prepared ? info.material.name : null } : null;
    if (breakthrough && prepared) {
      player.bag.splice(player.bag.indexOf(material), 1);
      delete player.breakthroughAid;
      log(state, player.name + "使用了" + info.material.name + "，本次突破成功率 " + chance + "%。");
    }
    if (breakthrough && rng() >= chance / 100) {
      const lost = Math.min(info.setback, player.xp - info.floor);
      player.xp -= lost;
      addLedgerAmount(player.ledger.xp, "突破失败", -lost);
      recordBreakthrough(state, { ...record, lost });
      log(state, player.name + "冲击" + info.next + "失败，" + (lost ? "修为倒退 " + lost : "修为未增长") + "。");
      return;
    }
    player.xp += gained;
    addLedgerAmount(player.ledger.xp, source, gained);
    log(state, player.name + "获得 " + gained + " 修为（" + source + "）。");
    if (record) recordBreakthrough(state, record);
    if (player.xp === ascensionXp) {
      state.ascensions.push({ playerId: player.id, round: state.round });
      if (state.ascensionEndsMatch) finish(state, player, "ascension");
      else {
        log(state, player.name + "达到 " + ascensionXp + " 修为，飞升后继续对局。");
      }
    } else if (breakthrough) log(state, player.name + "突破至" + realm(player.xp) + "境。");
  }

  function resolveBreakthrough(state, useMaterial, rng = Math.random) {
    const pending = state.pendingBreakthrough;
    if (state.phase !== "breakthrough" || !pending || typeof useMaterial !== "boolean") return false;
    const player = current(state);
    const material = cultivationInfo(player.xp).material.id;
    if (useMaterial) {
      if (!player.bag.includes(material)) return false;
      player.breakthroughAid = material;
    }
    state.phase = pending.resumePhase;
    delete state.pendingBreakthrough;
    gainXp(state, player, pending.amount, pending.source, rng, false);
    if (state.phase === "gameover") state.remaining = 0;
    return true;
  }

  function pay(state, player, amount, source, recipient = null) {
    const assets = holdings(state, player).sort((a, b) =>
      liquidation(a.tile, a.estate) - liquidation(b.tile, b.estate));
    for (const { tile, estate, index, map } of assets) {
      if (player.money >= amount) break;
      const recovered = liquidation(tile, estate);
      estatesFor(state, map)[index] = null;
      changeMoney(player, recovered, "变卖灵地");
      log(state, player.name + "变卖" + tile.name + "，收回 " + recovered + " 灵石。");
    }
    const paid = Math.min(player.money, amount);
    changeMoney(player, -paid, source);
    if (recipient) changeMoney(recipient, paid, source);
    if (paid < amount) {
      player.out = true;
      log(state, player.name + "灵石耗尽，退出争夺。");
      const remaining = rank(state);
      if (remaining.length === 1) finish(state, remaining[0], "last");
    }
    return paid;
  }

  function beginPortal(state, player, target, message, destinationMap) {
    state.portalTarget = target;
    if (destinationMap) state.portalMap = destinationMap;
    state.phase = "teleport";
    const destination = destinationMap ? mapById(state, destinationMap) : mapFor(state, player);
    const place = (destinationMap ? destination.name + "的" : "") + destination.board[target].name;
    log(state, player.name + message + "，即将传送至" + place + "。");
  }

  function choosePortal(state, accept) {
    if (state.phase !== "portal-choice") return false;
    const player = current(state);
    const tile = mapFor(state).board[player.pos];
    if (accept && player.money < tile.portalFee) return false;
    if (!accept) {
      state.phase = "end";
      log(state, player.name + "留在" + tile.name + "。");
      return true;
    }
    const target = fixedIndex(mapById(state, tile.destinationMap), tile.destination);
    changeMoney(player, -tile.portalFee, "传送费用");
    const payment = tile.portalFee ? "支付 " + tile.portalFee + " 灵石" : "";
    beginPortal(state, player, target, payment + "启动" + tile.name, tile.destinationMap);
    return true;
  }

  function land(state, player, rng) {
    const map = mapFor(state);
    const { board } = map;
    const tile = board[player.pos];
    const estate = estatesFor(state)[player.pos];
    if (tile.type === "portal") {
      if (tile.portalFee !== undefined) {
        state.phase = "portal-choice";
        const option = tile.portalFee ? "支付 " + tile.portalFee + " 灵石前往" : "免费返回";
        log(state, player.name + "抵达" + tile.name + "，可" + option + mapById(state, tile.destinationMap).name + "，也可留在原地。");
        return;
      }
      let target;
      if (tile.destination) {
        target = fixedIndex(tile.destinationMap ? mapById(state, tile.destinationMap) : map, tile.destination);
      } else {
        const targets = portalTargets(map, tile);
        target = targets[Math.floor(rng() * targets.length)];
      }
      beginPortal(state, player, target, "启动" + tile.name, tile.destinationMap);
      return;
    }
    if (tile.type === "battle") {
      const maxHp = combatStats(player.xp).hp + equipmentBonus(player).hp;
      state.battle = { hp: maxHp, maxHp, enemyHp: tile.enemy.hp, qi: 1, turn: 0, recovered: false, techniqueUsed: false };
      state.phase = "battle";
      log(state, player.name + "在" + tile.name + "遇到了" + tile.enemy.name + "。");
      return;
    }
    if (tile.type === "land") {
      if (!estate) {
        state.phase = "buy";
        log(state, player.name + "抵达" + tile.name + "，此地尚无主人。");
      } else if (estate.owner === player.id) {
        state.phase = estate.level < maxLevel ? "upgrade" : "end";
        log(state, player.name + "回到自己的" + tile.name + "。");
      } else {
        const owner = state.players[estate.owner];
        const amount = rent(tile, estate);
        log(state, player.name + "在" + tile.name + "须向" + owner.name + "缴纳 " + amount + " 灵石。");
        pay(state, player, amount, "过路费", owner);
      }
      return;
    }
    if (tile.type === "study") {
      log(state, player.name + "在" + tile.name + "参悟。");
      completeCommission(state, player, "study");
      gainXp(state, player, tile.gain, "参悟", rng);
    } else if (tile.type === "chance") {
      if (mapIdFor(state) === "expanse" && rng() < realmChance) {
        const target = fixedIndex(mapById(state, "realm"), realmEntry);
        beginPortal(state, player, target, "遇见机缘 · 天隙忽开", "realm");
        return;
      }
      const { text, money = 0, xp = 0 } = cards[Math.floor(rng() * cards.length)];
      const effect = money ? "（灵石 " + (money > 0 ? "+" : "") + money + "）" : "";
      log(state, player.name + "遇见机缘 · " + text + effect);
      if (money < 0) pay(state, player, -money, "机缘");
      else changeMoney(player, money, "机缘");
      awardBreakthroughAid(state, player, rng, false);
      if (!player.out) gainXp(state, player, xp, "机缘", rng);
    } else if (tile.type === "market") {
      changeMoney(player, 120, "坊市份例");
      player.marketVisits = (player.marketVisits ?? 0) + 1;
      delete player.commissionAbandoned;
      state.phase = "market";
      log(state, player.name + "在坊市领到 120 灵石。");
    } else if (tile.type === "risk") {
      if (rng() < .57 + realmIndex(player.xp) * .045) {
        log(state, player.name + "扛过天雷。");
        gainXp(state, player, 22, "渡劫", rng);
      } else {
        log(state, player.name + "渡劫受挫，须耗费 110 灵石疗伤。");
        pay(state, player, 110, "渡劫疗伤");
      }
    }
  }

  function battleInfo(state) {
    const player = current(state);
    const enemy = mapFor(state).board[player.pos].enemy;
    const battle = state.battle;
    const skill = enemy.skills[battle.turn % enemy.skills.length];
    const incoming = skill.power ? skill.power + enemy.strength : 0;
    const guarded = incoming ? Math.max(1, incoming - (skill.guardReduction ?? 15)) : 0;
    const sword = combatStats(player.xp).attack + equipmentBonus(player).attack;
    const recovery = Math.min(12, battle.maxHp - battle.hp);
    const technique = profession(player).technique;
    const techniqueHealing = Math.min(technique.maxHealing ?? 0, battle.maxHp - battle.hp);
    const techniqueReady = !battle.techniqueUsed && battle.qi >= (technique.qiCost ?? 0) &&
      (!technique.fillsQi || techniqueHealing > 0 || battle.qi < 2);
    return {
      enemy, skill, incoming, guarded, sword, spell: sword + 8, breakDamage: sword + 2,
      canBreak: Boolean(skill.interruptible && battle.qi > 0),
      recovery, canRecover: !battle.recovered && recovery > 0,
      technique: { ...technique, damage: technique.damage?.({ sword, incoming }) ?? 0, healing: techniqueHealing, ready: techniqueReady },
    };
  }

  function fight(state, action, rng = Math.random, onExchange) {
    if (state.phase !== "battle" || !["sword", "spell", "guard", "break", "recover", "technique"].includes(action)) return false;
    const battle = state.battle;
    const player = current(state);
    const { enemy, skill, incoming, guarded, sword, spell, breakDamage, canBreak, recovery, canRecover, technique } = battleInfo(state);
    const usesTechnique = action === "technique";
    if ((action === "spell" && battle.qi === 0) || (action === "break" && !canBreak) ||
        (action === "recover" && !canRecover) || (usesTechnique && !technique.ready)) return false;
    const damage = { sword, spell, guard: 4, break: breakDamage, recover: 0, technique: technique.damage }[action];
    const label = { sword: "御剑", spell: "法诀", guard: "护体反击", break: "破势", technique: technique.name }[action];
    if (action === "spell" || action === "break") battle.qi--;
    if (action === "guard" || action === "recover") battle.qi = Math.min(2, battle.qi + 1);
    if (action === "recover") {
      battle.recovered = true;
      battle.hp += recovery;
    }
    if (usesTechnique) {
      battle.techniqueUsed = true;
      battle.qi -= technique.qiCost ?? 0;
      battle.hp += technique.healing;
      if (technique.fillsQi) battle.qi = 2;
    }
    const restored = action === "recover" ? recovery : usesTechnique ? technique.healing : 0;
    battle.enemyHp -= damage;
    if (battle.enemyHp <= 0) {
      state.battle = null;
      state.phase = "end";
      const bounty = beastBounty(enemy);
      changeMoney(player, bounty, "讨伐妖兽");
      log(state, player.name + "击败" + enemy.name + "，灵石 +" + bounty + "。");
      if (rng() < enemy.dropRate) {
        const item = equipment[enemy.drop];
        player.bag.push(enemy.drop);
        log(state, player.name + "获得" + item.name + "，已放入背包。");
      }
      completeCommission(state, player, "battle");
      awardBreakthroughAid(state, player, rng, true);
      gainXp(state, player, enemy.xp, "讨伐妖兽", rng);
      onExchange?.({ damage, restored, enemyDefeated: true });
      return true;
    }
    const interrupted = action === "break" || (usesTechnique && technique.cancelsMove);
    const blocked = usesTechnique && technique.blocksDamage;
    const received = interrupted || blocked ? 0 : action === "guard" ? guarded : incoming;
    const drained = interrupted ? 0 : Math.min(battle.qi, skill.drain ?? 0);
    const healed = interrupted ? 0 : Math.min(enemy.hp - battle.enemyHp, skill.heal ?? 0);
    battle.hp -= received;
    battle.qi -= drained;
    battle.enemyHp += healed;
    battle.turn++;
    if (battle.hp <= 0) {
      state.battle = null;
      state.phase = "end";
      log(state, player.name + "败于" + enemy.name + "，需支付 " + enemy.penalty + " 灵石疗伤。");
      pay(state, player, enemy.penalty, "战败疗伤");
    } else {
      const result = action === "recover" ? "调息恢复 " + recovery + " 点气血" :
        usesTechnique && technique.fillsQi ? "服下" + label + "，恢复 " + technique.healing + " 点气血，补满灵力" :
          "施展" + label + "，造成 " + damage + " 伤害";
      const effects = [received && "受到 " + received + " 点伤害", blocked && incoming > 0 && "挡住了气血伤害",
        drained && "失去 " + drained + " 点灵力",
        healed && "妖兽回复 " + healed + " 点气血"].filter(Boolean).join("，");
      const counter = interrupted ? "，打断了" + skill.name : "，妖兽施展" + skill.name + (effects ? "（" + effects + "）" : "");
      log(state, player.name + result + counter + "。");
    }
    onExchange?.({ damage, restored, interrupted, received, drained, healed, playerDefeated: battle.hp <= 0 });
    return true;
  }

  // Dice, wrap movement and the start reward are adapted from Thriam/monopoly (MIT).
  function startRoll(state, rng = Math.random) {
    if (state.phase !== "roll") return false;
    const player = current(state);
    const d1 = Math.floor(rng() * 6) + 1;
    const d2 = Math.floor(rng() * 6) + 1;
    state.dice = [d1, d2];
    state.remaining = d1 + d2;
    state.phase = "walk";
    log(state, player.name + "掷出 " + state.remaining + " 点。");
    return true;
  }

  function step(state, newPosition, rng = Math.random) {
    if (state.phase !== "walk" || state.remaining <= 0) return false;
    const player = current(state);
    const oldPosition = player.pos;
    const { board, branches, nextTiles } = mapFor(state);
    if (!nextTiles(oldPosition).includes(newPosition)) return false;
    const branch = branches.find(({ path }) => path[0] === oldPosition && path[1] === newPosition);
    if (branch) log(state, player.name + "踏入" + branch.name + "。");
    player.pos = newPosition;
    state.remaining--;
    if (state.remaining === 0) state.phase = "end";
    if (newPosition === 0) {
      rewardStart(state, player, state.remaining ? "途经" : "抵达", rng);
      if (state.phase === "gameover") state.remaining = 0;
    } else if (state.remaining === 0) {
      log(state, player.name + "行至" + board[newPosition].name + "。");
      land(state, player, rng);
    }
    return true;
  }

  function rewardStart(state, player, arrival, rng) {
    changeMoney(player, 180, "山门奖励");
    log(state, player.name + arrival + mapFor(state, player).board[0].name + "，灵石 +180。");
    gainXp(state, player, 6, "山门奖励", rng);
  }

  function resolvePortal(state, rng = Math.random) {
    if (state.phase !== "teleport") return false;
    const player = current(state);
    const returning = mapIdFor(state, player) === "realm" && state.portalMap === "expanse";
    const changedMap = state.portalMap;
    if (changedMap === "realm") player.map = changedMap;
    else if (changedMap) delete player.map;
    player.pos = state.portalTarget;
    delete state.portalTarget;
    delete state.portalMap;
    state.phase = "end";
    const map = mapFor(state);
    log(state, player.name + "传送至" + (changedMap ? map.name + "的" : "") + map.board[player.pos].name + "。");
    if (returning) completeCommission(state, player, "return");
    if (player.pos === 0) rewardStart(state, player, "抵达", rng);
    else land(state, player, rng);
    return true;
  }

  function decide(state, accept) {
    if (state.phase !== "buy" && state.phase !== "upgrade") return false;
    const player = current(state);
    const tile = mapFor(state).board[player.pos];
    const buying = state.phase === "buy";
    const cost = buying ? tile.price : upgradeCost(tile);
    if (accept && player.money < cost) return false;
    if (accept) {
      changeMoney(player, -cost, buying ? "开辟灵地" : "升级灵地");
      const estates = estatesFor(state);
      if (buying) estates[player.pos] = { owner: player.id, level: 0 };
      else estates[player.pos].level++;
      log(state, player.name + (buying ? "开辟了" : "升级了") + tile.name + "，花费 " + cost + " 灵石。");
    }
    state.phase = "end";
    return true;
  }

  function canRefine(state) {
    const player = current(state);
    return (state.phase === "roll" || state.phase === "end") && !state.refined &&
      !player.out && player.xp < ascensionXp && player.money >= refineCost;
  }

  function refine(state, rng = Math.random) {
    if (!canRefine(state)) return false;
    const player = current(state);
    state.refined = true;
    changeMoney(player, -refineCost, "炼气");
    log(state, player.name + "消耗 " + refineCost + " 灵石炼气。");
    gainXp(state, player, refineGain, "炼气", rng);
    return true;
  }

  function next(state) {
    if (state.phase !== "end") return false;
    do {
      state.turn = (state.turn + 1) % state.players.length;
      if (state.turn === 0) state.round++;
    } while (current(state).out);
    if (state.round > state.roundLimit) {
      state.round = state.roundLimit;
      finish(state, rank(state)[0], "wealth");
    } else {
      state.phase = "roll";
      state.refined = false;
      state.dice = null;
      state.detail = "";
    }
    return true;
  }

  return { maps, mapFor, mapById, mapIdFor, editMap, editableTypes, fixedIndex, estatesFor, realmMap, realmChance, realmPortalFee,
    isMarketPlaza, plazaDefaults, plazaLimits,
    recommendMap, create, restore, current, profession,
    playerIdentity, startRoll, step, choosePortal, resolvePortal,
    decide, fight, battleInfo, refine, canRefine, next, realm, rent, upgradeCost, score, scoreBreakdown, xpScoreMultiplier, holdings, rank,
    roundLimit, realms, combatStats, ascensionXp, refineCost, refineGain, beastBounty,
    cultivationInfo, cultivationGain, equipment, shopItems, equipped, equipmentBonus,
    equipmentUpgrade, buyEquipment, bagItems, canChangeEquipment, equipFromBag,
    buyBreakthroughAid, marketSaleItems, marketSaleOffers, marketSaleBuyers, sellMarketItem,
    breakthroughChance, breakthroughDropInfo, breakthroughMaterial, prepareBreakthroughAid, resolveBreakthrough,
    leaveMarket, commissionOffers, commissionInfo, acceptCommission, abandonCommission,
    commissionWaypoints, stepsToCommission, commissionTravel, takeCommissionCompletion, takeBreakthroughNotice };
})();
if (typeof module !== "undefined") module.exports = Xiantu;
