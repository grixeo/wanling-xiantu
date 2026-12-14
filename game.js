"use strict";

(() => {
  const E = Xiantu;
  const $ = (id) => document.getElementById(id);
  const saveKey = "wanling-xiantu-save-v1";
  const settingsKey = "wanling-xiantu-settings";
  const lanKey = "wanling-xiantu-lan";
  const modes = [["solo", "单人 · 对战 2 位电脑修士"], ["2", "同屏 · 2 人"],
    ["3", "同屏 · 3 人"], ["4", "同屏 · 4 人"], ["5", "同屏 · 5 人"], ["6", "同屏 · 6 人"]];
  const number = new Intl.NumberFormat("zh-CN");
  const percent = new Intl.NumberFormat("zh-CN", { style: "percent", maximumFractionDigits: 1 });
  let state = E.restore(readStorage(saveKey));
  let lan;
  let lanTimer;
  let menuLanTimer;
  let menuLanSearching = false;
  let screen = "title";
  let settings = readSettings();
  let actionTimer;
  let ambientTimer;
  let rolling = false;
  let battlePlaying = false;
  let frame;
  let motion = null;
  let throwPose = null;
  let returnWalkFocus = false;
  let hovered = null;
  let scene;
  let map;
  let commissionGuide;
  let commissionJourney;
  let commissionPreview = -1;
  let viewingOtherMap = false;
  let viewingCommission = false;
  let tiles = [];
  const mapButtons = [["map-expanse", "expanse"], ["map-realm", "realm"]];
  const diceView = XiantuDice.create($("dice"), $("dice-layer"), $("dice-total"));
  const battleContext = $("battle-scene").getContext("2d");
  const camera = XiantuCamera.create($("board"), $("board-world"), {
    in: $("camera-in"), out: $("camera-out"), overview: $("camera-overview"), follow: $("camera-follow"),
  }, paint);
  const editor = XiantuEditor.create({
    board: $("board"), toggle: $("edit-map"), toolbar: $("map-editor"), remove: $("decor-delete"), status: $("decor-status"),
    view: camera.view, read: readStorage, write: writeStorage, paint, modeChanged: editModeChanged,
    editTile: commitTileEdit, canChangeTile: (index) => !displayedEstates()[index] &&
      !state.players.some((player) => E.mapIdFor(state, player) === map.id && player.pos === index),
  });
  const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
  const arrowGlyph = { ArrowLeft: "↖", ArrowRight: "↘", ArrowUp: "↗", ArrowDown: "↙" };
  const keyGlyph = { ArrowLeft: "←", ArrowRight: "→", ArrowUp: "↑", ArrowDown: "↓" };

  function readStorage(key) {
    try { return JSON.parse(localStorage.getItem(key)); }
    catch { return null; }
  }

  function writeStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  function save() {
    if (lan) return true;
    return writeStorage(saveKey, state);
  }

  function readSettings() {
    const saved = readStorage(settingsKey);
    return {
      speed: saved?.speed === "fast" ? "fast" : "normal",
      motion: saved?.motion === "reduced" ? "reduced" : "system",
    };
  }

  function pace() {
    return settings.speed === "fast" ? .65 : 1;
  }

  function reduceMotion() {
    return settings.motion === "reduced" || motionPreference.matches;
  }

  function make(tag, className, label) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (label !== undefined) node.textContent = label;
    return node;
  }

  function button(label, className, onClick, disabled = false) {
    const node = make("button", className, label);
    node.type = "button";
    node.disabled = disabled;
    node.addEventListener("click", onClick);
    return node;
  }

  function tileNote(tile, estate) {
    if (tile.enemy) return "妖兽战 · " + tile.enemy.name;
    if (estate) return "过路费 " + E.rent(tile, estate) + " 灵石";
    if (tile.price) return "灵石 " + tile.price;
    if (tile.gain) return "基础修为 " + tile.gain;
    if (tile.destination && !tile.destinationMap) return "固定传送 · " + portalDestination(tile);
    return tile.note;
  }

  function portalDestination(tile) {
    const target = E.mapById(state, tile.destinationMap ?? map.id);
    return target.board[E.fixedIndex(target, tile.destination)]?.name ?? tile.destination;
  }

  function loadMap() {
    const activeMap = E.mapFor(state);
    if (commissionPreview >= 0 && !E.commissionOffers(state)[commissionPreview]) {
      commissionPreview = -1;
      viewingOtherMap = false;
      camera.reset();
    }
    if (viewingCommission && (!E.current(state).commission || state.phase === "gameover")) {
      viewingCommission = false;
      viewingOtherMap = false;
      camera.reset();
    }
    const nextMap = viewingOtherMap ? E.mapById(state, activeMap.id === "realm" ? "expanse" : "realm") : activeMap;
    $("map-switches").hidden = state.map !== "expanse";
    for (const [id, choice] of mapButtons) {
      $(id).disabled = state.phase === "walk" || state.phase === "teleport";
      $(id).setAttribute("aria-pressed", String(choice === nextMap.id));
    }
    const heading = nextMap.name + (viewingOtherMap ? " · 查看" : "");
    if ($("map-name").textContent !== heading) $("map-name").textContent = heading;
    $("camera-follow").disabled = viewingOtherMap || editor.isOpen();
    if (map === nextMap) return;
    const changedBoard = map?.id !== nextMap.id;
    map = nextMap;
    hovered = null;
    diceView.cancel();
    if (changedBoard) camera.reset();
    scene = XiantuScene.create($("scene"), map);
    editor.load(map.id, scene, map);
    $("board").classList.toggle("board-realm", map.id === "realm");
    tiles = map.board.map((_, index) => {
      const node = button("", "map-target",
        () => !viewingOtherMap && forkTargets().includes(index) ? walkOne(index) : inspect(index));
      const [x, y] = scene.position(index);
      node.style.left = x / XiantuScene.width * 100 + "%";
      node.style.top = (y - 11) / XiantuScene.height * 100 + "%";
      for (const [event, value] of [["pointerenter", index], ["pointerleave", null], ["focus", index], ["blur", null]]) {
        node.addEventListener(event, () => {
          hovered = value;
          if (event === "focus" && node.matches(":focus-visible")) {
            camera.reveal([x / XiantuScene.width, (y - 11) / XiantuScene.height]);
          }
          paint();
        });
      }
      return node;
    });
    $("map-targets").replaceChildren(...tiles);
  }

  function displayedEstates() {
    return E.estatesFor(state, map.id);
  }

  function commitTileEdit(edit, check) {
    if (lan || !editor.isOpen() || !E.editMap(state, map.id, edit, check)) return null;
    const saved = save();
    render();
    return { map, saved };
  }

  function editModeChanged(open) {
    $("map-targets").inert = open;
    $("actions").inert = open;
    $("walk-bar").inert = open;
    $("commission-offers").inert = open;
    $("camera-follow").disabled = open || viewingOtherMap;
    clearTimeout(actionTimer);
    if (screen !== "game") return;
    if (open) viewingCommission = false;
    hovered = null;
    diceView.cancel();
    camera.reset();
    paint();
    if (!open) scheduleAction();
  }

  function paint() {
    if (screen !== "game") return;
    const player = E.current(state);
    const canFollow = !editor.isOpen() && !viewingOtherMap && state.phase !== "gameover";
    const moving = !!motion || (!rolling && state.phase === "walk" &&
      (player.cpu || E.mapFor(state).nextTiles(player.pos).length === 1));
    camera.track(state.round + "/" + state.turn, canFollow ? scene.focusPoint(state, motion) : null, moving);
    const players = state.players.filter((item) => !item.out && E.mapFor(state, item) === map);
    $("edit-map").disabled = !!lan || rolling || battlePlaying || ["walk", "teleport", "breakthrough"].includes(state.phase);
    $("game-bag").disabled = !canAct() || !!lan?.snapshot.trade || rolling || battlePlaying || moving || editor.isOpen() || player.cpu;
    $("commission-tools").disabled = !canAct() || !!lan?.snapshot.trade || rolling || battlePlaying || moving || editor.isOpen() || state.phase === "teleport";
    const time = reduceMotion() || document.hidden || battlePlaying || editor.isOpen() || $("dialog").open ? null : performance.now();
    const animated = scene.render(state, players, displayedEstates(), camera.view(), motion, hovered, !rolling, throwPose, editor.decor(), time,
      commissionGuide);
    if (!animated || rolling || motion) stopAmbience();
    else if (ambientTimer === undefined) ambientTimer = setTimeout(() => {
      ambientTimer = undefined;
      paint();
    }, camera.view().zoom >= 2 ? 42 : 105);
  }

  function stopAmbience() {
    clearTimeout(ambientTimer);
    ambientTimer = undefined;
  }

  function forkTargets() {
    if (screen !== "game" || !canAct() || rolling || state.phase !== "walk") return [];
    const player = E.current(state);
    const options = E.mapFor(state).nextTiles(player.pos);
    return !player.cpu && options.length > 1 ? options : [];
  }

  function renderBoard(fitPreview = false) {
    const upcoming = viewingOtherMap ? [] : forkTargets();
    const estates = displayedEstates();
    const player = E.current(state);
    const preview = commissionPreview >= 0 ? E.commissionOffers(state)[commissionPreview] : null;
    const commission = player.commission ?? preview;
    commissionGuide = E.commissionWaypoints(state, map, commission);
    commissionJourney = commission && !player.out && state.phase !== "gameover" ? E.commissionTravel(state, commission) : null;
    if (commissionGuide) commissionGuide.path = commissionJourney?.legs.find((leg) => leg.map === map.id)?.path ?? [];
    $("commission-route-key").hidden = !(commissionGuide?.path.length > 1);
    if (fitPreview && commissionGuide) {
      const indices = commissionGuide.path.length ? commissionGuide.path : commissionGuide.targets;
      camera.fit(indices.map((index) => {
        const [x, y] = scene.position(index);
        return [x / XiantuScene.width, (y - 14) / XiantuScene.height];
      }));
    }
    tiles.forEach((node, index) => {
      const tile = map.board[index];
      const estate = estates[index];
      const owner = estate && state.players[estate.owner];
      const gate = map.gates.get(index);
      const visitors = state.players.filter((player) => !player.out && player.pos === index && E.mapFor(state, player) === map);
      const walking = upcoming.includes(index);
      const gateLabel = gate && gate.name + (gate.type === "entry" ? "入口" : "出口");
      const signLabel = { start: "起点", enter: "圆环入口", leave: "圆环出口" }[map.routeSigns?.get(index)];
      const label = [tile.name, signLabel, commissionGuide?.targets.includes(index) && commissionGuide.label, tileNote(tile, estate), gateLabel, owner?.name,
        visitors.length && "在此：" + visitors.map((player) => player.name).join("、")].filter(Boolean).join("，");
      node.setAttribute("aria-label", walking ? "走到" + label : label);
      node.title = walking ? "走到" + label : label;
    });
    paint();
    renderWalk();
  }

  function renderWalk() {
    const walking = state.phase === "walk" && !rolling;
    const player = E.current(state);
    $("walk-bar").hidden = !walking;
    const canChoose = forkTargets().length > 0;
    $("walk-controls").hidden = !canChoose;
    if (!walking) return;
    const map = E.mapFor(state);
    const options = map.nextTiles(player.pos);
    const fork = options.length > 1;
    const exitFork = map.exitForks.has(player.pos);
    const routes = map.previewRoutes(player.pos, state.remaining);
    const destinations = [...new Set(routes.map((route) => map.board[route.at(-1)].name))];
    const key = XiantuScene.direction(map, player.pos, options[0]);
    $("walk-count").textContent = "还可走 " + state.remaining + " 步";
    $("walk-target").textContent = fork ? (player.cpu ? "电脑修士正在选路" :
      exitFork ? "秘径出口岔路，离开或继续绕行" : "已到岔口，选择前进方向") :
      "自动前往 " + arrowGlyph[key] + " " + map.board[options[0]].name;
    $("walk-destination").textContent = (destinations.length > 1 ? "可能落点 · " : "预计落点 · ") + destinations.join(" / ");
    if (canChoose) {
      const branch = map.branches.find(({ from }) => from === player.pos);
      const branchKey = XiantuScene.direction(map, player.pos, options[1]);
      const labels = [keyGlyph[key] + " " + (exitFork ? "离开秘径" : branch && !map.planar ? "主路" : map.board[options[0]].name),
        keyGlyph[branchKey] + " " + (exitFork ? "继续绕行" : branch?.name ?? map.board[options[1]].name)];
      const guide = viewingOtherMap ? E.commissionWaypoints(state, map) : commissionGuide;
      const targets = guide?.targets;
      const distances = targets ? options.map((option) => E.stepsToCommission(map, option, targets)) : [];
      const closest = Math.min(...distances);
      for (const [index, id] of ["walk-main", "walk-branch"].entries()) {
        const control = $(id);
        control.textContent = labels[index];
        if (!targets) continue;
        const landsOnTarget = routes.some((route) => route[0] === options[index] && targets.includes(route.at(-1)));
        const steps = distances[index];
        const hint = landsOnTarget ? "本次可落在" + guide.label :
          steps === Infinity ? "此路无法到达" : (steps > closest ? "绕行" : "可达") + " · 最少 " + steps + " 步";
        control.append(make("span", "walk-commission", hint));
      }
    }
  }

  function renderPlayers() {
    $("player-count").textContent = state.players.length + " 位修士";
    $("players").replaceChildren(...state.players.map((player) => {
      const row = make("div", "player");
      if (E.current(state) === player && state.phase !== "gameover") row.classList.add("current");
      row.style.setProperty("--player", player.color);
      const profession = E.profession(player);
      const avatar = make("img", "avatar");
      avatar.alt = "";
      avatar.src = `assets/portraits/${profession.key}-cultivator.webp`;
      const info = make("div");
      const name = make("div", "player-name", player.name);
      name.append(make("span", "player-profession", profession.name));
      if (player.cpu || (state.mode === "solo" && player.id === 0)) {
        name.append(make("em", "", player.cpu ? "电脑" : "你"));
      }
      const progress = player.xp + (state.phase === "gameover" ? "" : "/" + E.ascensionXp);
      const ascended = state.phase === "gameover" && state.winner === player.id && state.ending.includes("飞升");
      const realm = ascended ? "飞升" : E.realm(player.xp);
      info.append(name, make("small", "", player.out ? "已离局" : realm + " · 修为 " + progress));
      if (!player.out && !ascended) {
        if (state.realmEstates) info.append(make("small", "", E.mapFor(state, player).name));
        const cultivation = E.cultivationInfo(player.xp);
        if (cultivation && E.current(state) === player && state.phase !== "gameover") {
          const aid = player.breakthroughAid === cultivation.material.id ? " · 已备" + cultivation.material.name : "";
          info.append(make("small", "", "距" + cultivation.next + "差 " + (cultivation.threshold - player.xp) +
            " 修为 · 突破 " + E.breakthroughChance(player, cultivation) + "%" + aid));
        }
        const { hp, attack } = E.combatStats(player.xp);
        info.append(make("small", "", "基础气血 " + hp + " · 攻击 " + attack));
        const weapon = E.equipped(player, "weapon");
        const armor = E.equipped(player, "armor");
        const gear = [weapon && weapon.name + " 攻+" + weapon.bonus,
          armor && armor.name + " 血+" + armor.bonus].filter(Boolean);
        if (gear.length) info.append(make("small", "player-equipment", gear.join(" · ")));
      }
      const wealth = make("div", "wealth", number.format(player.money) + " 灵石");
      wealth.append(make("small", "", E.holdings(state, player).length + " 处灵地"));
      row.append(avatar, info, wealth);
      return row;
    }));
  }

  function renderTurn() {
    if (battlePlaying) return;
    const player = E.current(state);
    const tile = E.mapFor(state).board[player.pos];
    const phase = state.phase;
    const showBreakthrough = phase === "breakthrough" && $("phase-label").textContent !== "突破选择";
    const ended = phase === "gameover";
    const winner = ended ? state.players[state.winner] : null;
    $("phase-label").textContent = ended ? "对局结算" : rolling ? "骰子转动中" :
      phase === "walk" ? "前进中" : phase === "teleport" ? "传送中" : phase === "portal-choice" ? "传送选择" :
        phase === "breakthrough" ? "突破选择" : phase === "battle" ? "妖兽遭遇" : phase === "market" ? "坊市" : "当前回合";
    $("turn-title").textContent = ended ? winner.name + "获胜" : player.name + "的回合";
    const detail = {
      roll: player.cpu ? "电脑修士正在筹划。" : "掷出两枚骰子，踏上仙途。",
      buy: "可用 " + (tile.price || 0) + " 灵石开辟此地。",
      upgrade: "可用 " + (tile.price ? E.upgradeCost(tile) : 0) + " 灵石升级灵地。",
      end: "本回合行动已完成。",
    };
    $("turn-detail").textContent = ended ? winner.name + state.ending : rolling ? player.name + "正在投掷骰子。" :
      phase === "walk" ? "掷出 " + state.dice.reduce((sum, die) => sum + die, 0) + " 点，当前位于" + tile.name + "。" :
      state.detail || detail[phase];

    diceView.update(state.dice, rolling);
    const fighting = phase === "battle";
    $("battle-panel").hidden = !fighting;
    const combat = fighting ? E.battleInfo(state) : null;
    if (combat) renderBattle(combat);

    const actions = $("actions");
    const hadFocus = actions.contains(document.activeElement) || $("commission-offers").contains(document.activeElement);
    renderCommission(player, !ended && phase === "market" && !player.cpu && canAct() && !lan?.snapshot.trade);
    const options = [];
    const add = (label, handler, disabled = false) =>
      options.push(button(label, options.length ? "secondary" : "primary", handler, disabled));

    if (ended) {
      add("查看结算明细", showResults);
      if (!lan) add("再开一局", setup);
    } else if (rolling) {
      add("掷骰中…", () => {}, true);
    } else if (lan?.snapshot.trade) {
      const trade = lan.snapshot.trade;
      if (lan.snapshot.seat === trade.buyer) {
        add("同意购买" + trade.name + " · " + trade.price + " 灵石", () => act("answerTrade", true));
        add("拒绝报价", () => act("answerTrade", false));
      } else if (lan.snapshot.seat === trade.seller) {
        add("取消报价", () => act("answerTrade", false));
      } else add("等待其他修士处理报价…", () => {}, true);
    } else if (!canAct()) {
      add("等待" + player.name + "行动…", () => {}, true);
    } else if (player.cpu && phase !== "walk" && phase !== "teleport") {
      add("电脑行动中…", () => {}, true);
    } else if (phase === "breakthrough") {
      const { material, chance } = E.cultivationInfo(player.xp);
      const boosted = Math.min(100, chance + material.bonus);
      add("使用" + material.name + " · " + boosted + "%", () => act("resolveBreakthrough", true));
      add("不带材料突破 · " + chance + "%", () => act("resolveBreakthrough", false));
    } else if (phase === "portal-choice") {
      const affordable = player.money >= tile.portalFee;
      const label = !tile.portalFee ? "免费返回九州云海" : affordable ? "传送 · " + tile.portalFee + " 灵石" : "灵石不足 · 需 " + tile.portalFee;
      add(label, () => act("choosePortal", true), !affordable);
      add("留在原地", () => act("choosePortal", false));
    } else if (combat) {
      add("御剑 · " + combat.sword, () => fight("sword"));
      add("法诀 · " + combat.spell, () => fight("spell"), !state.battle.qi);
      add("护体 · 受伤 " + combat.guarded + " · 回灵", () => fight("guard"));
      add("破势 · " + combat.breakDamage + " · 打断重招", () => fight("break"), !combat.canBreak);
      const recoveryLabel = state.battle.recovered ? "本场已用" : combat.recovery ? "回血 " + combat.recovery + " · 回灵" : "气血已满";
      add("调息 · " + recoveryLabel, () => fight("recover"), !combat.canRecover);
      const { technique } = combat;
      const result = state.battle.techniqueUsed ? "本场已用" : technique.damage ? "伤害 " + technique.damage :
        technique.ready ? "回血 " + technique.healing + " · 回灵" : "气血与灵力已满";
      add(technique.name + " · " + result, () => fight("technique"), !technique.ready);
      options.at(-1).classList.add("profession-skill");
      options.at(-1).setAttribute("aria-describedby", "battle-technique");
    } else if (phase === "market") {
      add("离开坊市", () => act("leaveMarket"));
      add("售卖物品或灵地", showMarketSales, !E.marketSaleOffers(state).length);
      const cultivation = E.cultivationInfo(player.xp);
      if (cultivation) {
        const { material, chance } = cultivation;
        const boosted = Math.min(100, chance + material.bonus);
        const supply = material.name + " · " + material.price + " 灵石 · 突破 " + chance + "% → " + boosted + "%";
        add(supply, () => act("buyBreakthroughAid"), player.money < material.price);
      }
      for (const id of E.shopItems) {
        const item = E.equipment[id];
        const stat = item.slot === "weapon" ? "攻击" : "气血";
        const upgrade = E.equipmentUpgrade(player, id);
        add(item.name + " · " + stat + "+" + item.bonus + " · " + item.price + " 灵石",
          () => act("buyEquipment", id), !upgrade || player.money < item.price);
      }
    } else if (phase === "roll" || phase === "end") {
      if (phase === "roll") add("掷骰前行", roll);
      else add("结束回合", () => act("next"));
      const refineGain = E.cultivationGain(player.xp, E.refineGain);
      const cultivation = E.cultivationInfo(player.xp);
      const forecast = cultivation && player.xp + refineGain >= cultivation.threshold ?
        "尝试突破" + cultivation.next : "修为 +" + refineGain;
      const refineLabel = !refineGain ? "修为已满" : state.refined ? "已炼气" : "炼气 · " + E.refineCost + " 灵石 · " + forecast;
      add(refineLabel, () => act("refine"), !E.canRefine(state));
    } else if (phase === "buy" || phase === "upgrade") {
      const cost = phase === "buy" ? tile.price : E.upgradeCost(tile);
      add((phase === "buy" ? "开辟" : "升级") + " · " + cost + " 灵石", () => act("decide", true), player.money < cost);
      add("略过", () => act("decide", false));
    }
    actions.replaceChildren(...options);
    actions.hidden = options.length === 0;
    if (showBreakthrough) actions.scrollIntoView({ block: "nearest" });
    if (hadFocus) options.find((node) => !node.disabled)?.focus({ preventScroll: true });
  }

  function commissionTravelLabel(commission, active = false) {
    const { steps, fee, transfers } = active ? commissionJourney : E.commissionTravel(state, commission);
    if (!Number.isFinite(steps)) return "暂无可达路线";
    const route = (active ? "最少还需 " : "最少 ") + steps + " 步";
    if (transfers.length) {
      return route + " · 需传送 · " + transfers.join(" → ") + (fee ? "（" + fee + " 灵石）" : "（免费）");
    }
    return active && steps === 0 && commission.kind === "battle" ? route + " · 待击败妖兽" : route;
  }

  function renderCommission(player, showOffers) {
    const panel = $("commission-panel");
    const choices = $("commission-offers");
    const detail = $("commission-detail");
    const remaining = $("commission-remaining");
    const active = player.commission;
    panel.hidden = state.phase === "gameover" || (!active && !showOffers);
    $("commission-tools").hidden = !active || player.out;
    remaining.hidden = panel.hidden || !active || player.out;
    if (!remaining.hidden) remaining.textContent = commissionTravelLabel(active, true);
    const offers = showOffers ? E.commissionOffers(state) : [];
    choices.hidden = !offers.length;
    choices.replaceChildren(...offers.map((offer, index) => {
      const { goal, reward } = E.commissionInfo(state, offer);
      const card = make("div", "commission-offer");
      const description = make("p", "", goal + "（" + reward + "）");
      description.id = "commission-offer-" + index;
      description.append(make("span", "commission-travel", commissionTravelLabel(offer)));
      const tools = make("div", "commission-tools");
      const preview = button("查看路线", "quiet commission-preview", () => previewCommission(index));
      const accept = button("接取委托", "secondary commission-accept", () => act("acceptCommission", index));
      preview.setAttribute("aria-pressed", String(index === commissionPreview));
      for (const control of [preview, accept]) control.setAttribute("aria-describedby", description.id);
      tools.append(preview, accept);
      card.append(description, tools);
      return card;
    }));
    if (active && !panel.hidden) {
      const { goal, reward } = E.commissionInfo(state, active);
      const status = "进行中 · " + goal + "（" + reward + "）";
      if (detail.textContent !== status) detail.textContent = status;
    } else if (showOffers && player.commissionAbandoned) {
      detail.textContent = "已放弃委托，下次到坊市可接新的。";
    } else {
      detail.textContent = offers.length > 1 ? "二选一，也可直接离开。" : offers.length ? "可以接下这项委托。" : "当前没有可接的委托。";
    }
  }

  function previewCommission(index) {
    const offer = E.commissionOffers(state)[index];
    if (!offer || editor.isOpen()) return;
    commissionPreview = index;
    viewingOtherMap = (offer.map ?? "realm") !== E.mapIdFor(state);
    loadMap();
    renderBoard(true);
    $("commission-offers").querySelectorAll(".commission-preview").forEach((control, i) => {
      control.setAttribute("aria-pressed", String(i === index));
    });
    $("board").scrollIntoView({ block: "nearest" });
  }

  function focusCommission() {
    const player = E.current(state);
    const commission = player.commission;
    if (!commission || $("commission-tools").disabled) return;
    const destination = E.mapById(state, commission.map ?? "realm");
    const guide = E.commissionWaypoints(state, destination);
    if (!guide) return;
    const active = E.mapFor(state);
    let target = guide.targets[0];
    if (destination === active && guide.targets.length > 1) {
      target = guide.targets.reduce((nearest, index) =>
        E.stepsToCommission(active, player.pos, [index]) < E.stepsToCommission(active, player.pos, [nearest]) ? index : nearest);
    }
    viewingCommission = true;
    viewingOtherMap = destination !== active;
    loadMap();
    const [x, y] = scene.position(target);
    camera.focus([x / XiantuScene.width, (y - 14) / XiantuScene.height]);
    renderBoard();
    $("board").scrollIntoView({ block: "nearest" });
  }

  function renderBattle({ enemy, skill, incoming, technique }) {
    const battle = state.battle;
    XiantuBattleView.draw(battleContext, E.current(state), enemy);
    $("battle-cue").textContent = "";
    for (const [id, name, value, max] of [["battle-enemy", enemy.name, battle.enemyHp, enemy.hp],
      ["battle-hp", "气血", battle.hp, battle.maxHp]]) {
      $(id).max = max;
      $(id).value = value;
      $(id + "-label").textContent = name + "  " + value + "/" + max;
    }
    $("battle-qi").textContent = "灵力 " + battle.qi + "/2 · 法诀、破势各消耗 1 点";
    const effects = ["下一招 " + skill.name, "伤害 " + incoming, skill.interruptible && "可破势",
      skill.guardReduction !== undefined && "削弱护体", skill.drain && "夺取 " + skill.drain + " 点灵力",
      skill.heal && "妖兽最多回复 " + skill.heal + " 点气血"].filter(Boolean);
    $("battle-intent").textContent = effects.join(" · ");
    const cost = technique.qiCost ? "消耗 " + technique.qiCost + " 点灵力" : "无需消耗灵力";
    $("battle-technique").textContent = technique.name + " · 每场限一次 · " + cost + "。" + technique.description + "。";
  }

  function showNotice(title, lines, failed = false) {
    const notice = make("div", failed ? "game-notice breakthrough-failed" : "game-notice");
    notice.append(make("strong", "", title), ...lines.map((line) => make("p", "", line)));
    $("game-notices").prepend(notice);
    setTimeout(() => notice.remove(), 4500);
  }

  function render() {
    loadMap();
    $("round-label").textContent = "第 " + state.round + " / " + state.roundLimit + " 轮";
    renderBoard();
    renderPlayers();
    renderTurn();
    if (returnWalkFocus && !$("dialog").open) {
      const destination = $("walk-bar").hidden ? $("actions").querySelector("button:not(:disabled)") :
        $("walk-controls").hidden ? null : $("walk-main");
      if (destination && !rolling) {
        if (document.activeElement === document.body || $("walk-bar").contains(document.activeElement)) {
          destination.focus({ preventScroll: true });
        }
        returnWalkFocus = false;
      }
    }
    const journal = $("journal");
    if (journal.firstChild?.textContent !== state.journal[0] || journal.childElementCount !== state.journal.length) {
      journal.replaceChildren(...state.journal.map((entry) => make("li", "", entry)));
      journal.scrollTop = 0;
    }
    const event = lan?.notice;
    if (lan) lan.notice = null;
    const completed = event?.completed ?? E.takeCommissionCompletion(state);
    if (completed) {
      showNotice(completed.player + "完成宗门委托", [completed.goal, "奖励 · " + completed.reward]);
    }
    const result = event?.breakthrough ?? E.takeBreakthroughNotice(state);
    if (result) {
      const failed = result.lost !== undefined;
      const lines = [failed ? "冲击" + result.realm + " · 修为倒退 " + result.lost + " 点" :
        result.realm === "飞升" ? "已达飞升境" : "晋升至" + result.realm + "境"];
      lines.push(result.material ? "使用材料 · " + result.material : "未使用材料");
      if (result.remaining !== undefined) {
        const remaining = result.remaining ? "本轮过后，距结算还剩 " + result.remaining + " 轮" : "本轮结束后结算";
        lines.push("第 " + result.round + " 轮飞升 · " + remaining);
      }
      showNotice(result.player + (failed ? "突破失败" : "突破成功"), lines, failed);
    }
    renderLanStatus();
    scheduleAction();
  }

  function canAct() {
    return !lan || lan.snapshot.seat === state.turn;
  }

  function act(operation, ...args) {
    if (lan) return lanCommand("action", { action: operation, args });
    return commit(() => E[operation](state, ...args));
  }

  function commit(operation) {
    if (lan || battlePlaying || editor.isOpen()) return;
    const turn = state.turn;
    const activeMap = E.mapFor(state);
    if (operation()) {
      if ((viewingOtherMap || viewingCommission) && (turn !== state.turn || activeMap !== E.mapFor(state))) {
        viewingCommission = false;
        viewingOtherMap = false;
        camera.reset();
      }
      save();
      render();
    }
  }

  function fight(action) {
    if (screen !== "game" || !canAct() || battlePlaying || editor.isOpen() || $("dialog").open || state.phase !== "battle") return;
    if (lan) return act("fight", action);
    const player = E.current(state);
    const info = E.battleInfo(state);
    let result;
    if (!E.fight(state, action, undefined, (exchange) => { result = exchange; })) return;
    save();
    playFight(action, player, info, result);
  }

  function playFight(action, player, { enemy, skill, technique }, result) {
    if (reduceMotion()) {
      render();
      return;
    }

    battlePlaying = true;
    clearTimeout(actionTimer);
    stopAmbience();
    $("edit-map").disabled = true;
    $("commission-tools").disabled = true;
    $("game-bag").disabled = true;
    const restoreFocus = $("actions").contains(document.activeElement);
    for (const option of $("actions").querySelectorAll("button")) option.disabled = true;
    const kind = XiantuBattleView.kindFor(player, action);
    const label = action === "technique" ? technique.name : XiantuBattleView.names[action];
    const exchange = { kind, skill, result };
    const duration = result.enemyDefeated || result.interrupted ? 520 : 940;
    const speed = pace();
    const start = performance.now();
    const cue = $("battle-cue");
    const opening = player.name + " · " + label;
    const response = enemy.name + " · " + skill.name;
    const enemyOutcome = result.playerDefeated ? "修士落败" : [
      result.received && "伤害 " + result.received, result.drained && "夺灵 " + result.drained,
      result.healed && "回复 " + result.healed,
    ].filter(Boolean).join(" · ");
    cue.textContent = opening;

    function animate(now) {
      const elapsed = (now - start) / speed;
      if (elapsed >= duration || reduceMotion()) {
        battlePlaying = false;
        cue.textContent = "";
        render();
        if (restoreFocus && document.activeElement === document.body && !$("dialog").open) {
          $("actions").querySelector("button:not(:disabled)")?.focus({ preventScroll: true });
        }
        return;
      }
      const nextCue = elapsed >= 710 && enemyOutcome ? response + " · " + enemyOutcome :
        elapsed >= 460 && !result.enemyDefeated && !result.interrupted ? response :
        elapsed >= 230 && result.enemyDefeated ? opening + " · 击败妖兽" :
        elapsed >= 230 && result.interrupted ? opening + " · 打断" + skill.name :
        elapsed >= 230 && result.restored ? opening + " · 回复 " + result.restored : opening;
      if (cue.textContent !== nextCue) cue.textContent = nextCue;
      XiantuBattleView.draw(battleContext, player, enemy, exchange, elapsed);
      frame = requestAnimationFrame(animate);
    }
    frame = requestAnimationFrame(animate);
  }

  async function roll() {
    if (screen !== "game" || !canAct() || rolling || editor.isOpen()) return;
    if (lan) return act("startRoll");
    if (!E.startRoll(state)) return;
    save();
    playRoll();
  }

  async function playRoll() {
    returnWalkFocus = document.activeElement?.matches("#actions button:focus-visible");
    rolling = true;
    $("edit-map").disabled = true;
    $("commission-tools").disabled = true;
    $("game-bag").disabled = true;
    if (viewingOtherMap && !viewingCommission) {
      viewingOtherMap = false;
      loadMap();
      renderBoard();
    }
    renderTurn();
    if (!viewingOtherMap && !await diceView.play(state.dice, E.current(state).cpu, scene.throwLayout(state), (pose) => {
      throwPose = pose;
      if (pose) paint();
    }, { reduced: reduceMotion(), speed: pace() })) return;
    rolling = false;
    render();
  }

  function walkOne(to) {
    if (screen !== "game" || !canAct() || rolling || motion || editor.isOpen() || state.phase !== "walk" || $("dialog").open) return;
    clearTimeout(actionTimer);
    const player = E.current(state);
    const from = player.pos;
    const options = E.mapFor(state).nextTiles(from);
    if (!options.includes(to)) return;
    if (viewingCommission) {
      viewingCommission = false;
      const wasViewingOtherMap = viewingOtherMap;
      viewingOtherMap = false;
      camera.reset();
      if (wasViewingOtherMap) {
        loadMap();
        renderBoard();
      }
    }
    if ($("walk-controls").contains(document.activeElement)) returnWalkFocus = true;
    animateWalk(player, from, to, () => act("step", to));
  }

  function animateWalk(player, from, to, after) {
    const still = reduceMotion();
    const distanceFactor = Math.max(1, Math.min(1.65, scene.walkDistance(from, to) / 55));
    const duration = still ? 30 : (player.cpu ? 130 : 170) * pace() * distanceFactor;
    const started = performance.now();
    motion = { id: player.id, to, progress: 0, still };
    paint();
    function animate(now) {
      motion.progress = Math.min(1, (now - started) / duration);
      if (motion.progress < 1) {
        if (!still) paint();
        frame = requestAnimationFrame(animate);
        return;
      }
      motion = null;
      after();
    }
    frame = requestAnimationFrame(animate);
  }

  function scheduleAction() {
    clearTimeout(actionTimer);
    if (screen !== "game" || rolling || battlePlaying || motion || editor.isOpen() || $("dialog").open || state.phase === "gameover") return;
    if (!canAct() || lan?.busy || lan?.error || lan?.snapshot.trade) return;
    if (state.phase === "teleport") {
      actionTimer = setTimeout(() => act("resolvePortal"), reduceMotion() ? 30 : 520 * pace());
    } else if (state.phase === "walk") {
      const player = E.current(state);
      const options = E.mapFor(state).nextTiles(player.pos);
      if (options.length === 1 || player.cpu) {
        actionTimer = setTimeout(() => walkOne(options.length === 1 ? options[0] : botRoute(player)), 22);
      }
    } else if (E.current(state).cpu) {
      actionTimer = setTimeout(playBot, 310 * pace());
    }
  }

  function botUsesPortal(player, tile) {
    const id = E.mapIdFor(state, player);
    const quest = player.commission;
    if (quest) {
      const destination = quest.map ?? (id === "realm" ? "expanse" : "realm");
      return tile.destinationMap === destination && player.money >= tile.portalFee + (tile.portalFee ? 100 : 0);
    }
    const material = E.cultivationInfo(player.xp)?.material;
    const seeksRealm = material?.dropMap === "realm" && !player.bag.includes(material.id) && state.roundLimit - state.round >= 2;
    return tile.portalFee ? seeksRealm && player.money >= tile.portalFee + 120 : !seeksRealm;
  }

  function botRoute(player) {
    const map = E.mapFor(state);
    const routes = map.previewRoutes(player.pos, state.remaining);
    const estates = E.estatesFor(state);
    const quest = player.commission;
    const targets = E.commissionWaypoints(state, map)?.targets;
    const cultivation = E.cultivationInfo(player.xp);
    const needsMaterial = cultivation && !player.bag.includes(cultivation.material.id);
    const scores = new Map();
    function value(index) {
      if (scores.has(index)) return scores.get(index);
      const tile = map.board[index];
      const estate = estates[index];
      let score = estate && estate.owner !== player.id ? -E.rent(tile, estate) :
        tile.type === "risk" ? -85 : tile.type === "start" || tile.type === "market" ? 120 :
          tile.gain ? tile.gain * 8 : tile.type === "chance" ? 65 : 0;
      if (targets?.length) {
        const distance = E.stepsToCommission(map, index, targets, 0);
        score += 85 / (1 + distance / 5);
        if (targets.includes(index) && (quest.map === map.id || botUsesPortal(player, tile))) score += 160;
      }
      if (needsMaterial) {
        if (tile.type === "market" && player.money >= cultivation.material.price + 100) score += 55;
        if (tile.type === "battle" || tile.type === "chance") {
          const drop = E.breakthroughDropInfo(player, map.id, tile.type === "battle");
          if (drop) score += 200 * drop.rate;
        }
        if (!quest && tile.destinationMap === cultivation.material.dropMap && tile.portalFee && botUsesPortal(player, tile)) score += 140;
      }
      scores.set(index, score);
      return score;
    }
    routes.sort((a, b) => value(b.at(-1)) - value(a.at(-1)));
    return routes[0][0];
  }

  function playBot() {
    const player = E.current(state);
    const tile = E.mapFor(state).board[player.pos];
    const cultivation = E.cultivationInfo(player.xp);
    const approaching = cultivation && cultivation.threshold - player.xp <= 2 * E.cultivationGain(player.xp, E.refineGain);
    const materialInBag = cultivation && player.bag.includes(cultivation.material.id);
    if (E.canChangeEquipment(state)) {
      const upgrade = E.bagItems(player).filter(({ id }) => E.equipment[id] && E.equipmentUpgrade(player, id))
        .sort((a, b) => E.equipment[b.id].bonus - E.equipment[a.id].bonus)[0];
      if (upgrade) {
        commit(() => E.equipFromBag(state, upgrade.id));
        return;
      }
      if (approaching && materialInBag && !player.breakthroughAid) {
        commit(() => E.prepareBreakthroughAid(state, cultivation.material.id));
        return;
      }
    }
    if (state.phase === "roll") {
      roll();
    } else if (state.phase === "portal-choice") {
      commit(() => E.choosePortal(state, botUsesPortal(player, tile)));
    } else if (state.phase === "battle") {
      const { skill, incoming, sword, spell, canBreak, recovery, canRecover, technique } = E.battleInfo(state);
      const { qi, enemyHp, hp } = state.battle;
      const techniqueUse = technique.ready && (
        technique.damage >= enemyHp ||
        ((technique.blocksDamage || technique.cancelsMove) && !canBreak && (skill.interruptible || incoming >= hp)) ||
        (technique.cancelsMove && (skill.drain || skill.heal)) ||
        (technique.fillsQi && technique.healing >= 12 && technique.healing > incoming) ||
        (technique.damage > spell && incoming < hp)
      );
      const action = enemyHp <= sword ? "sword" : qi && enemyHp <= spell ? "spell" :
        techniqueUse ? "technique" : canBreak ? "break" : canRecover && recovery >= 8 && recovery > incoming ? "recover" :
          (skill.interruptible || incoming >= hp) ? "guard" : qi ? "spell" : "sword";
      fight(action);
    } else if (state.phase === "market") {
      const offer = E.commissionOffers(state).map((commission, index) => ({ index, ...E.commissionTravel(state, commission) }))
        .filter(({ steps, fee }) => Number.isFinite(steps) && (!fee || player.money >= fee + 100))
        .sort((a, b) => a.steps - b.steps)[0];
      if (offer) {
        commit(() => E.acceptCommission(state, offer.index));
        return;
      }
      if (approaching && !materialInBag && player.money >= cultivation.material.price + 100) {
        act("buyBreakthroughAid");
        return;
      }
      const item = E.shopItems.findLast((id) =>
        E.equipmentUpgrade(player, id) && player.money >= E.equipment[id].price + 300);
      commit(() => item ? E.buyEquipment(state, item) : E.leaveMarket(state));
    } else if (state.phase === "buy" || state.phase === "upgrade") {
      const cost = state.phase === "buy" ? tile.price : E.upgradeCost(tile);
      const reserve = state.phase === "buy" ? 110 : 210;
      commit(() => E.decide(state, player.money >= cost + reserve));
    } else if (E.canRefine(state) && (player.xp + E.cultivationGain(player.xp, E.refineGain) >= E.ascensionXp || player.money >= 450)) {
      act("refine");
    } else {
      act("next");
    }
  }

  function showDialog(title, ...children) {
    const dialog = $("dialog");
    const heading = make("h2", "", title);
    heading.id = "dialog-title";
    dialog.setAttribute("aria-labelledby", heading.id);
    const head = make("div", "dialog-head");
    const close = button("关闭", "quiet", () => dialog.close());
    head.append(heading, close);
    dialog.replaceChildren(head, ...children);
    clearTimeout(actionTimer);
    if (!dialog.open) dialog.showModal();
  }

  function showBackpack() {
    if ($("game-bag").disabled) return;
    const player = E.current(state);
    const weapon = E.equipped(player, "weapon");
    const armor = E.equipped(player, "armor");
    const worn = make("p", "", "武器 " + (weapon?.name ?? "未装备") + " · 护甲 " + (armor?.name ?? "未装备"));
    const bag = E.bagItems(player);
    const cultivation = E.cultivationInfo(player.xp);
    const canChange = E.canChangeEquipment(state);
    const list = make("div", "market-sales");
    for (const { id, count } of bag) {
      const item = E.equipment[id];
      const card = make("section", "market-sale");
      if (!item) {
        const material = E.breakthroughMaterial(id);
        const prepared = player.breakthroughAid === id;
        const compatible = cultivation?.material.id === id;
        const label = prepared ? "取消预备" : compatible ? "用于下次突破" : "当前境界不适用";
        const choose = button(label, "secondary", async () => {
          await act("prepareBreakthroughAid", prepared ? null : id);
          if ($("dialog").open) showBackpack();
        }, !canChange || (!compatible && !prepared));
        card.append(make("h3", "", material.name + " ×" + count),
          make("p", "", "突破成功率 +" + material.bonus + " 个百分点" + (prepared ? " · 已预备 1 份" : "")), choose);
        list.append(card);
        continue;
      }
      const stat = item.slot === "weapon" ? "攻击" : "气血";
      const wornCopy = player.equipment?.[item.slot] === id;
      const equip = button(wornCopy ? "已装备同款" : "装备", "secondary", async () => {
        await act("equipFromBag", id);
        if ($("dialog").open) showBackpack();
      }, !canChange || wornCopy);
      card.append(make("h3", "", item.name + (count > 1 ? " ×" + count : "")),
        make("p", "", stat + " +" + item.bonus), equip);
      list.append(card);
    }
    const detail = !bag.length ? "背包里暂无备用装备或天材地宝。" : canChange ? "" : "回合行动空闲时可换装或预备材料。";
    showDialog(player.name + "的背包", worn, ...(detail ? [make("p", "", detail)] : []), list);
  }

  function showMarketSales() {
    const items = E.marketSaleOffers(state);
    const list = make("div", "market-sales");
    for (const item of items) {
      const buyers = E.marketSaleBuyers(state, item.id);
      const card = make("section", "market-sale");
      const actions = make("div", "action-buttons");
      if (!item.estate) actions.append(button("卖给坊市 · " + item.buyback + " 灵石", "secondary", () => settleMarketSale(item.id)));
      actions.append(button("向玩家报价", "quiet", () => showSaleOffer(item, buyers), !buyers.length));
      card.append(make("h3", "", item.name + (item.count > 1 ? " ×" + item.count : "")));
      if (item.estate) card.append(make("p", "", item.mapName + " · 估值 " + item.valuation + " · 过路费 " + item.rent));
      card.append(actions);
      list.append(card);
    }
    const detail = items.length ? "可向其他修士报价出售灵地。坊市回收背包装备和闲置天材地宝。" : "当前没有可出售的资产。";
    showDialog("售卖物品或灵地", make("p", "", detail), list);
  }

  function showSaleOffer(item, buyers) {
    const [buyerLabel, selection] = selectField("sale-buyer", "买家",
      buyers.map((player) => [String(player.id), player.name + (player.cpu ? "（电脑）" : "")]), String(buyers[0].id));
    const priceLabel = make("label", "setting-label", "售价（灵石）");
    priceLabel.htmlFor = "sale-price";
    const price = make("input");
    price.id = "sale-price";
    price.type = "number";
    price.min = "1";
    price.max = String(Number.MAX_SAFE_INTEGER);
    price.step = "1";
    price.required = true;
    price.value = String(item.valuation ?? item.buyback);
    const quote = button("提交报价", "primary confirm", () => {
      if (!price.reportValidity()) return;
      const buyer = buyers.find((player) => String(player.id) === selection.value);
      const amount = price.valueAsNumber;
      if (!buyer) return;
      if (lan) {
        $("dialog").close();
        act("offerTrade", item.id, buyer.id, amount);
        return;
      }
      if (buyer.cpu) {
        settleMarketSale(item.id, buyer.id, amount, buyer.name + "拒绝了这个报价。");
        return;
      }
      const reject = button("拒绝", "secondary", showMarketSales);
      const accept = button("确认购买", "primary", () => settleMarketSale(item.id, buyer.id, amount),
        buyer.money < amount);
      const actions = make("div", "dialog-actions");
      actions.append(reject, accept);
      const seller = E.current(state).name;
      const delivery = item.estate ? "成交后接收灵地、已有升级及后续过路费。" :
        E.equipment[item.id] ? "购入后会立即装备。" : "购入后会放入背包。";
      showDialog(buyer.name + "确认交易",
        make("p", "", seller + "愿以 " + number.format(amount) + " 灵石出售" + item.name + "。"),
        make("p", "", buyer.name + "持有 " + number.format(buyer.money) + " 灵石。" +
          (buyer.money < amount ? "余额不足。" : delivery)),
        actions);
      reject.focus();
    });
    showDialog("出售" + item.name, buyerLabel, selection, priceLabel, price, quote);
  }

  function settleMarketSale(id, buyerId, price, failure = "交易条件已变化，请重新选择。") {
    if (lan) {
      $("dialog").close();
      act("sellToMarket", id);
      return;
    }
    let completed;
    commit(() => { completed = E.sellMarketItem(state, id, buyerId, price); return completed; });
    if (completed) $("dialog").close();
    else showDialog("交易未完成", make("p", "", failure), button("返回售卖", "secondary", showMarketSales));
  }

  function inspect(index) {
    const tile = map.board[index];
    const estate = displayedEstates()[index];
    let description = tile.text;
    if (tile.destination) description = description?.replace(tile.destination, portalDestination(tile));
    if (tile.type === "land") {
      description = estate
        ? state.players[estate.owner].name + "的灵地。当前等阶 " + (estate.level + 1) + "，过路费 " + E.rent(tile, estate) + " 灵石。"
        : "此处尚无主人。花费 " + tile.price + " 灵石即可开辟，基础过路费 " + tile.rent + " 灵石。";
    } else if (tile.enemy) {
      const enemy = tile.enemy;
      description = "落在此地会遭遇" + enemy.name + "。战胜后得 " + E.beastBounty(enemy) + " 灵石，基础修为奖励为 " +
        enemy.xp + "，有 " + Math.round(enemy.dropRate * 100) + "% 概率掉落" +
        E.equipment[enemy.drop].name + "。战败需付 " + enemy.penalty + " 灵石疗伤。";
    } else if (tile.gain) description = "抵达此地即可参悟，基础修为奖励为 " + tile.gain + "。";
    else if (tile.type === "chance") description = "抽取一份机缘，可能获得修为或增减灵石。";
    if (tile.type === "chance" && map.id === "expanse") {
      description += "另有 " + E.realmChance * 100 + "% 的概率进入太虚洞天。";
    }
    if (tile.type === "battle" || tile.type === "chance") {
      const fromBattle = tile.type === "battle";
      const loot = E.breakthroughDropInfo(E.current(state), map.id, fromBattle);
      if (loot) {
        description += (fromBattle ? "战胜后" : "抽到普通机缘时") + "另有 " +
          Math.round(loot.rate * 100) + "% 概率获得" + loot.name + "。";
      }
    }
    const model = make("canvas", "landmark-preview");
    model.width = 560;
    model.height = 230;
    model.setAttribute("aria-hidden", "true");
    const context = model.getContext("2d");
    XiantuLandmarks.drawPreview(context, tile);
    loadBoardArt().then(() => {
      if (!model.isConnected) return;
      context.clearRect(0, 0, model.width, model.height);
      XiantuLandmarks.drawPreview(context, tile);
    });
    const gate = map.gates.get(index);
    const destinations = map.nextTiles(index).map((to) => map.board[to].name).join(" / ");
    const sign = map.routeSigns?.get(index);
    const routeText = sign === "start" ? "从这里出发。" :
      sign === "enter" ? "从这里进入圆环。" :
      sign === "leave" ? "从这里离开圆环，沿云桥汇回主路。" :
      map.exitForks.has(index) ? "出口岔路，可回主路或继续绕行。" :
      gate?.type === "entry" ? gate.name + "入口，可进入秘径或沿主路前进。" :
      gate?.type === "exit" ? gate.name + "出口，只能从秘径汇入主路。" : "";
    showDialog(tile.name, model, make("p", "", description),
      make("p", "route-info", routeText + "可前往 · " + destinations));
  }

  function showRules() {
    const rules = make("ul");
    for (const line of [
      "每回合掷两枚骰子，修士会按点数自动逐格前进。经过山门可补充灵石和修为。",
      "云桥按箭头单向通行。绿色「入」是秘径入口，橙色「出」是秘径汇入主路的出口。到岔口还有步数时，可以按方向键、点击站点或用按钮选路。",
      E.mapById(state ?? {}, "expanse").planar
        ? "九州云海从北侧的山门出发。右侧圆环的两条路从下方汇回主路。"
        : "九州云海的内环秘境有两个入口和两个出口。经过出口岔路时，可以回到主路或继续在内环绕行。",
      "轮到你时镜头自动跟随角色。滚轮或地图角落的加减按钮可缩放，角色停下时可以拖动地图。点「全图」可看整张地图，点「跟随」可重新聚焦。",
      "停在传送阵才会传送。传送可去固定地点、随机站点或指定类型的随机站点，到达后会结算落点。",
      "落在太虚传阵或星门传阵可选择支付 " + E.realmPortalFee + " 灵石进入太虚洞天。九州云海的机缘格有 " +
        E.realmChance * 100 + "% 的概率免费传送。停在洞天里的归云传阵或还真传阵，可以免费返回九州云海，也可以留下。棋盘标题旁的按钮可查看另一张地图。",
      "停在无主灵地可买下它，回到自己的灵地可升级两次，分别收取双倍和三倍过路费。",
      "每回合可花费 " + E.refineCost + " 灵石炼气一次，基础收益为 " + E.refineGain +
        " 修为。参悟、机缘、讨伐等修为收益也会随境界提高而降低。",
      "本次收益达到下一境界门槛时会自动尝试突破。失败时本次修为不入账，并倒退 2 至 10 点已有修为，最多退到当前境界起点。",
      "天材地宝可以存在背包里。突破前可选一份适合当前境界的材料预备，尝试时才消耗，成功和失败都会用掉。",
      "达到突破门槛时，如果背包里有合适材料且尚未预备，可当场选择使用一份或直接突破。",
      "击败妖兽或遇到普通机缘时，也可能获得下一境界所需的天材地宝。高阶材料更稀有，九转天心果只在太虚洞天自然产出。",
      "落在妖兽战站点会开战。御剑造成基础攻击伤害，法诀多 8 点伤害并消耗 1 点灵力。护体可减伤 15 点、反击并回灵。击败妖兽有奖励，战败需付灵石疗伤。",
      "每种妖兽按自己的招式顺序循环出手。战斗面板会提前显示下一招、伤害和附带效果。标记「可破势」的招式可以用破势打断。",
      "破势消耗 1 点灵力，造成比御剑多 2 点的伤害。调息每场可用一次，最多恢复 12 点气血和 1 点灵力，妖兽仍会出手。",
      "剑修、体修、符修和丹修各有一招专属技能，每场可用一次。技能按钮显示实际伤害或回血量，战斗面板显示效果和灵力消耗。",
      "武器提高御剑、法诀和破势的伤害，护甲提高战斗起始气血。妖兽掉落的装备会放入背包，点「背包」可手动换装，换下的装备会收回背包。",
      "坊市可以回收背包装备和闲置的天材地宝，也可向其他修士报价，买家同意后成交。",
      "在坊市可向其他修士报价出售灵地。成交后，升级等级和过路费收入都随灵地转移。",
      "落在坊市可以二选一接取宗门委托。每人同时只能接一项，完成后自动领奖。目标可能是击败指定站点的妖兽、落在指定修行站，或从太虚洞天返回九州云海。",
      "坊市委托显示沿单向云桥最少要走几步。跨图委托按固定跨图传阵估算，并标出传送的地图和费用。",
      "点「查看路线」可先切到目标所在的地图预览路线，点「接取委托」才会接下。",
      "接下委托后，地图上的青色云桥标出最短路线。跨图时每张图显示各自的路段；到岔口仍由你选路。",
      "接取委托后，地图上的「委」标记会标出目标或跨地图传送阵。到岔口时可看出哪条路本次能停在目标，或各方向最少还需走几步。",
      "点委托面板的「查看目标」可切到目标地图并聚焦。修士开始走路时，镜头会回到修士身边。",
      "可以在委托面板放弃当前委托，下次落到坊市可接新的。",
      "付不起费用时，先按估值六折变卖灵地。仍无力支付则离局。",
      (state?.ascensionEndsMatch === false ? "达到 " + E.ascensionXp + " 修为可以飞升，对局继续。" :
        "率先达到 " + E.ascensionXp + " 修为飞升即可获胜。") + "成为最后留场的修士也会获胜。若打满 " +
        (state?.roundLimit ?? E.roundLimit) + " 轮，则按灵石、灵地估值与修为 × " + (state?.xpScoreMultiplier ?? E.xpScoreMultiplier) +
        " 的总和决胜。可在开局时设置轮数上限。",
    ]) rules.append(make("li", "", line));
    const attributes = make("table", "realm-table");
    attributes.createCaption().textContent = "境界与基础属性";
    const header = attributes.createTHead().insertRow();
    for (const label of ["境界", "门槛", "修为收益", "下境成功率", "基础气血", "基础攻击"]) {
      const cell = make("th", "", label);
      cell.scope = "col";
      header.append(cell);
    }
    const body = attributes.createTBody();
    for (const [name, xp] of E.realms) {
      const row = body.insertRow();
      const title = make("th", "", name);
      title.scope = "row";
      row.append(title);
      const { hp, attack } = E.combatStats(xp);
      const cultivation = E.cultivationInfo(xp);
      const noBattle = xp === E.ascensionXp && state?.ascensionEndsMatch !== false;
      for (const value of [xp, cultivation ? cultivation.yieldPercent + "%" : "—",
        cultivation ? cultivation.chance + "%" : "—", noBattle ? "—" : hp, noBattle ? "—" : attack]) {
        row.insertCell().textContent = value;
      }
    }
    showDialog("九州玩法", rules, attributes);
  }

  function resultEntries(title, entries, sign) {
    const section = make("section", "result-ledger");
    const rows = Object.entries(entries).sort(([, a], [, b]) => b - a);
    const total = rows.reduce((sum, [, amount]) => sum + amount, 0);
    const signed = (amount) => (amount < 0 ? "−" : amount > 0 ? sign : "") + number.format(Math.abs(amount));
    section.append(make("h4", "", title + " · " + signed(total)));
    if (rows.length) {
      const list = make("dl");
      for (const [source, amount] of rows) {
        list.append(make("dt", "", source), make("dd", "", signed(amount)));
      }
      section.append(list);
    } else section.append(make("p", "", "暂无记录"));
    return section;
  }

  function appendBreakthroughHistory(container, records) {
    if (state.breakthroughLogStartRound !== undefined) {
      container.append(make("p", "", "旧存档从第 " + state.breakthroughLogStartRound + " 轮载入后开始记录。"));
    }
    if (!records.length) {
      container.append(make("p", "", "暂无突破记录。"));
      return;
    }
    const history = make("ol");
    for (const { playerId, round, realm, material, lost } of records) {
      const entry = make("li");
      entry.append(make("strong", "", "第 " + round + " 轮 · " + state.players[playerId].name + "冲击" + realm),
        make("span", lost === undefined ? "breakthrough-success" : "breakthrough-failure",
          lost === undefined ? "成功" : "失败 · 修为倒退 " + lost + " 点"),
        make("span", "", material ? "使用" + material : "未使用材料"));
      history.append(entry);
    }
    container.append(history);
  }

  function breakthroughStats(records) {
    let failures = 0;
    let materials = 0;
    let successesWithMaterial = 0;
    let xpLost = 0;
    for (const { lost, material } of records) {
      if (lost !== undefined) {
        failures++;
        xpLost += lost;
      }
      if (material) {
        materials++;
        if (lost === undefined) successesWithMaterial++;
      }
    }
    const stats = make("dl", "breakthrough-stats");
    const successes = records.length - failures;
    const rate = (successCount, attempts) => attempts ? percent.format(successCount / attempts) : "暂无";
    for (const [label, value] of [
      ["成功", number.format(successes) + " 次"], ["失败", number.format(failures) + " 次"],
      ["消耗材料", number.format(materials) + " 份"], ["倒退修为", number.format(xpLost) + " 点"],
      ["实际成功率", rate(successes, records.length)],
      ["用材料成功率", rate(successesWithMaterial, materials)],
      ["不用材料成功率", rate(successes - successesWithMaterial, records.length - materials)],
    ]) {
      const item = make("div");
      item.append(make("dt", "", label), make("dd", "", value));
      stats.append(item);
    }
    return stats;
  }

  function breakthroughByRealm(records) {
    const detail = make("details", "breakthrough-realms");
    detail.append(make("summary", "", "按目标境界比较"));
    const table = make("table", "realm-table");
    const header = table.createTHead().insertRow();
    for (const text of ["目标境界", "全部", "用材料", "不用材料"]) {
      const cell = make("th", "", text);
      cell.scope = "col";
      header.append(cell);
    }
    const body = table.createTBody();
    for (const [realm] of E.realms) {
      const attempts = records.filter((record) => record.realm === realm);
      if (!attempts.length) continue;
      const row = body.insertRow();
      const title = make("th", "", realm);
      title.scope = "row";
      row.append(title);
      for (const group of [attempts, attempts.filter((item) => item.material), attempts.filter((item) => !item.material)]) {
        const wins = group.filter(({ lost }) => lost === undefined).length;
        row.insertCell().textContent = group.length ? wins + "/" + group.length + " · " + percent.format(wins / group.length) : "暂无";
      }
    }
    detail.append(table);
    return detail;
  }

  function showBreakthroughHistory() {
    const [label, filter] = selectField("breakthrough-player", "查看修士", [
      ["all", "全员"],
      ...state.players.map((player) => [String(player.id), player.name]),
    ], String(E.current(state).id));
    const history = make("div", "results-breakthroughs");
    function update() {
      const records = filter.value === "all" ? state.breakthroughs :
        state.breakthroughs.filter(({ playerId }) => String(playerId) === filter.value);
      history.replaceChildren(breakthroughStats(records));
      if (records.length) history.append(breakthroughByRealm(records));
      appendBreakthroughHistory(history, records);
    }
    filter.addEventListener("change", update);
    update();
    showDialog("突破记录", label, filter, history);
  }

  function showResults() {
    const winner = state.players[state.winner];
    const ranked = E.rank(state);
    const runnerUp = ranked.find((player) => player !== winner);
    let reason = winner.name + state.ending;
    if (state.winReason === "ascension") reason = "率先达到 " + E.ascensionXp + " 修为，飞升获胜。";
    if (state.winReason === "last") reason = "其他修士均已离局，成为最后留场的修士。";
    if (state.winReason === "wealth" && runnerUp) {
      const lead = E.score(state, winner) - E.score(state, runnerUp);
      if (lead > 0) reason = "总仙资最高，领先第二名 " + number.format(lead) + " 仙资。";
      else if (winner.xp > runnerUp.xp) reason = "总仙资并列第一，凭较高的修为获胜。";
      else if (winner.money > runnerUp.money) reason = "总仙资与修为并列，凭较多的灵石获胜。";
      else reason = "总仙资、修为和灵石均相同，按开局席位顺序决胜。";
    }
    const summary = make("div", "results-summary");
    summary.append(make("strong", "", winner.name + "获胜 · 第 " + state.round + " 轮结束"),
      make("p", "", reason));
    const ascensions = make("section", "results-ascensions");
    ascensions.append(make("h3", "", "飞升记录"));
    if (state.ascensions.length) {
      const history = make("ol");
      for (const { playerId, round } of state.ascensions) {
        history.append(make("li", "", state.players[playerId].name + " · 第 " + round + " 轮飞升"));
      }
      ascensions.append(history);
    }
    const unknown = state.players.filter((player) => player.xp >= E.ascensionXp &&
      !state.ascensions.some(({ playerId }) => playerId === player.id));
    if (unknown.length) {
      ascensions.append(make("p", "", "旧存档未记录" + unknown.map((player) => player.name).join("、") + "的飞升轮次。"));
    } else if (!state.ascensions.length) {
      ascensions.append(make("p", "", "本局无人飞升。"));
    }
    const breakthroughs = make("details", "results-breakthroughs");
    breakthroughs.open = true;
    breakthroughs.append(make("summary", "", "突破记录 · " + state.breakthroughs.length + " 次"));
    appendBreakthroughHistory(breakthroughs, state.breakthroughs);
    const cards = make("div", "result-cards");
    const order = [winner, ...ranked.filter((player) => player !== winner), ...state.players.filter((player) => player.out)];
    for (const player of order) {
      const { xp, income, expense, openingXp, openingBalance } = player.ledger;
      const card = make("section", "result-card");
      const status = player === winner ? " · 获胜" : player.out ? " · 已离局" : "";
      const { stones, land, cultivation, total } = E.scoreBreakdown(state, player);
      card.append(make("h3", "", player.name + status),
        make("p", "result-score-total", "总仙资 " + number.format(total)));
      const scoreParts = make("dl", "result-score");
      for (const [label, amount] of [["灵石余额", stones], ["灵地估值", land], ["修为折算", cultivation]]) {
        const part = make("div");
        const points = make("dd", "", number.format(amount));
        if (label === "修为折算") {
          points.append(make("small", "", number.format(player.xp) + " × " + (state.xpScoreMultiplier ?? E.xpScoreMultiplier)));
        }
        part.append(make("dt", "", label), points);
        scoreParts.append(part);
      }
      const playerBreakthroughs = state.breakthroughs.filter(({ playerId }) => playerId === player.id);
      card.append(scoreParts, make("h4", "result-breakthrough-title", "突破统计"), breakthroughStats(playerBreakthroughs));
      if (playerBreakthroughs.length) card.append(breakthroughByRealm(playerBreakthroughs));
      if (openingBalance !== undefined) {
        card.append(make("p", "result-opening", "旧存档载入时已有 " + number.format(openingXp) + " 修为、" +
          number.format(openingBalance) + " 灵石，以下明细从载入后开始记录。"));
      }
      const breakdown = make("div", "result-breakdown");
      breakdown.append(resultEntries("修为来源", xp, "+"), resultEntries("灵石收入", income, "+"),
        resultEntries("灵石支出", expense, "−"));
      card.append(breakdown);
      cards.append(card);
    }
    showDialog("对局结算", summary, ascensions, breakthroughs, cards);
  }

  function selectField(id, title, choices, value) {
    const label = make("label", "setting-label", title);
    label.htmlFor = id;
    const select = make("select", "setting-choice");
    select.id = id;
    for (const [optionValue, optionLabel] of choices) {
      const option = make("option", "", optionLabel);
      option.value = optionValue;
      select.append(option);
    }
    select.value = value;
    return [label, select];
  }

  function stopAnimation() {
    editor.close();
    clearTimeout(actionTimer);
    diceView.cancel();
    cancelAnimationFrame(frame);
    rolling = false;
    battlePlaying = false;
    $("battle-cue").textContent = "";
    motion = null;
    throwPose = null;
    returnWalkFocus = false;
    hovered = null;
  }

  function renderMenu() {
    $("menu-continue").hidden = !state;
    $("menu-save").hidden = !state;
    $("menu-start").className = state ? "secondary" : "primary";
    if (state) {
      const mode = modes.find(([value]) => value === state.mode)?.[1] ?? "对局";
      $("menu-save").textContent = mode + " · " + E.maps[state.map].name + " · " + (state.phase === "gameover" ?
        state.players[state.winner].name + "获胜" : "第 " + state.round + " / " + state.roundLimit + " 轮");
    }
    refreshMenuLanRooms();
  }

  async function refreshMenuLanRooms() {
    if (screen !== "title" || location.protocol === "file:" || menuLanSearching) return;
    clearTimeout(menuLanTimer);
    const entry = $("menu-lan");
    let repeat = true;
    menuLanSearching = true;
    try {
      if (!document.hidden && !$("dialog").open) {
        const { rooms } = await XiantuLan.request("rooms");
        const label = rooms.length ? "局域网联机 · " + rooms.length + " 个可加入房间" : "局域网联机 · 暂无可加入房间";
        if (entry.textContent !== label) entry.textContent = label;
      }
    } catch (error) {
      if (entry.textContent !== "局域网联机") entry.textContent = "局域网联机";
      repeat = error.status !== 403 && error.status !== 404;
    } finally {
      menuLanSearching = false;
      if (repeat && screen === "title") menuLanTimer = setTimeout(refreshMenuLanRooms, 3000);
    }
  }

  function renderLanStatus() {
    const info = $("lan-game-info");
    info.hidden = !lan;
    if (!lan) return;
    const { code, seat, trade } = lan.snapshot;
    const quote = trade ? " · " + state.players[trade.seller].name + "向" + state.players[trade.buyer].name +
      "报价 " + trade.name + "（" + trade.price + " 灵石）" : "";
    const text = (lan.mode === "net" ? "互联网房间 " : "局域网房间 ") + code + " · 你是" + state.players[seat].name +
      quote + (lan.error ? " · " + lan.error : "");
    if (info.textContent !== text) info.textContent = text;
  }

  function networkKey(mode) {
    return mode === "net" ? lanKey + "-internet" : lanKey;
  }

  function showLanMenu(mode = "lan", invitedCode = "") {
    const online = mode === "net";
    const session = readStorage(networkKey(mode));
    const status = make("p", "", online ? "正在检查联网入口…" : "正在查找可加入的房间…");
    status.setAttribute("role", "status");
    const controls = make("div", "lan-controls");
    controls.append(button("创建房间", "secondary", () => setup(mode)));
    const roomCodePattern = online ? /^[0-9A-F]{8}$/ : /^[0-9A-F]{6}$/;
    if (session?.token && roomCodePattern.test(session.code)) {
      controls.append(button("重连房间 " + session.code, "secondary", () => enterLan(session.code, undefined, session, status, mode)));
    }

    if (!online) {
      const list = make("ul", "lan-room-list");
      list.setAttribute("aria-label", "可加入的局域网房间");
      const refresh = button("手动搜索", "quiet", refreshRooms);
      controls.append(refresh);
      const local = location.protocol === "file:" || ["localhost", "127.0.0.1"].includes(location.hostname);
      const link = make("a", "", "本机局域网入口 · 8770");
      link.href = "http://127.0.0.1:8770/";
      const dialog = $("dialog");
      let timer;
      let listed;
      let requestedRoom = invitedCode;

      async function refreshRooms() {
        if (!dialog.open || !list.isConnected || refresh.disabled) return;
        clearTimeout(timer);
        refresh.disabled = true;
        try {
          const { rooms } = await XiantuLan.request("rooms");
          if (!dialog.open || !list.isConnected) return;
          const visible = JSON.stringify(rooms);
          if (visible === listed) return;
          listed = visible;
          list.replaceChildren(...rooms.map((room) => {
            const row = make("li");
            const details = make("span", "", "房间 " + room.code + " · " + room.seats + "/" + room.limit + " 人");
            const reconnect = session?.token && session.code === room.code;
            const join = button(reconnect ? "重连" : "加入", "primary", () =>
              reconnect ? enterLan(room.code, undefined, session, status, mode) :
                enterLan(room.code + "/join", {}, null, status, mode));
            join.setAttribute("aria-label", (reconnect ? "重连房间 " : "加入房间 ") + room.code);
            row.append(details, join);
            return row;
          }));
          status.textContent = rooms.length ? "找到 " + rooms.length + " 个房间，点「加入」进入。" : "暂无可加入的房间，列表会自动刷新。";
          const target = rooms.find(({ code }) => code === requestedRoom);
          requestedRoom = "";
          if (target) {
            const choice = list.querySelector('[aria-label$="' + target.code + '"]');
            choice.focus();
            choice.scrollIntoView({ block: "nearest" });
          }
        } catch (error) {
          if (dialog.open && list.isConnected) {
            listed = undefined;
            list.replaceChildren();
            status.textContent = error.status === 403 ? error.message : "无法查找房间，请确认已打开房主的局域网入口。";
          }
        } finally {
          refresh.disabled = false;
          if (dialog.open && list.isConnected) timer = setTimeout(refreshRooms, 3000);
        }
      }

      showDialog("局域网联机", status, list, controls, ...(local ? [link] : []));
      refreshRooms();
      return;
    }

    const label = make("label", "setting-label", "房间号");
    label.htmlFor = "lan-code";
    const code = make("input");
    code.id = "lan-code";
    code.maxLength = 8;
    code.pattern = "[0-9a-fA-F]{8}";
    code.value = invitedCode;
    code.required = true;
    const joinFields = make("div");
    joinFields.append(label, code, controls);
    joinFields.hidden = true;
    controls.prepend(button("加入房间", "primary", () => {
      code.value = code.value.trim().toUpperCase();
      if (!code.reportValidity()) return;
      if (session?.token && session.code === code.value) enterLan(session.code, undefined, session, status, mode);
      else enterLan(code.value + "/join", {}, null, status, mode);
    }));
    showDialog("互联网联机", status, joinFields);
    XiantuLan.request("info", undefined, undefined, mode).then(({ publicUrl, localHost }) => {
      if (!publicUrl) {
        status.textContent = "这个服务器尚未配置 HTTPS 联网入口。";
      } else if (publicUrl !== location.origin && !localHost) {
        status.textContent = "请在部署好的 HTTPS 站点创建或加入互联网房间。";
        const entrance = make("a", "", "打开互联网联机入口");
        entrance.href = publicUrl + "/" + (invitedCode ? "?room=" + encodeURIComponent(invitedCode) : "");
        status.after(entrance);
      } else {
        status.textContent = invitedCode ? "已填入邀请房间号，确认后加入。" : "创建房间后，可把邀请链接发给不同网络的朋友。";
        joinFields.hidden = false;
      }
    }).catch((error) => {
      status.textContent = error.status === 404 ? "这个服务器尚未配置 HTTPS 联网入口。" : error.message;
    });
  }

  async function enterLan(route, body, saved, status, mode) {
    if (lan || status.dataset.connecting) return;
    status.dataset.connecting = "1";
    try {
      const snapshot = await XiantuLan.request(route, body, saved?.token, mode);
      const token = snapshot.token ?? saved?.token;
      lan = { mode, code: snapshot.code, token, addresses: snapshot.addresses ?? saved?.addresses ?? [], snapshot: null, error: "" };
      writeStorage(networkKey(mode), { code: lan.code, token, addresses: lan.addresses });
      if (route.endsWith("/claim")) history.replaceState(null, "", location.pathname + location.search);
      $("dialog").close();
      receiveLan(snapshot);
      pollLan(lan);
    } catch (error) {
      if (saved?.code && (error.status === 403 || error.status === 404)) forgetLanSeat({ ...saved, mode });
      status.textContent = error.message;
    } finally {
      delete status.dataset.connecting;
    }
  }

  function renderLobbySeats({ seat, seats, limit, lobbySeats }) {
    const cards = [];
    for (let id = 0; id < limit; id++) {
      const card = make("li", "lobby-seat");
      if (lobbySeats ? lobbySeats[id] !== null : id < seats) {
        const identity = E.playerIdentity(id);
        const profession = E.profession({ id });
        const avatar = make("img");
        avatar.alt = "";
        avatar.decoding = "async";
        avatar.src = `assets/portraits/${profession.key}-cultivator.webp`;
        const detail = make("div");
        detail.append(make("strong", "", identity.name),
          make("small", "", profession.name + " · " + (id === 0 ? "房主" : "已加入") + (id === seat ? " · 你" : "")));
        if (id !== 0) {
          const reconnect = make("small", "lobby-seat-reconnect");
          reconnect.hidden = true;
          detail.append(reconnect);
        }
        if (id === seat) card.dataset.self = "";
        card.append(avatar, detail);
      } else {
        card.dataset.open = "";
        const icon = make("span", "seat-empty-icon", "+");
        icon.setAttribute("aria-hidden", "true");
        card.append(icon, make("strong", "", "等待加入"));
      }
      cards.push(card);
    }
    $("lan-seats").replaceChildren(...cards);
  }

  function receiveLan(snapshot) {
    const previous = lan.snapshot;
    if (previous && snapshot.version < previous.version) return;
    if (previous && snapshot.version === previous.version && snapshot.game) {
      renderLanStatus();
      return;
    }
    lan.snapshot = snapshot;
    if (!snapshot.game) {
      if (screen !== "lobby") showScreen("lobby");
      $("lan-lobby-title").textContent = lan.mode === "net" ? "互联网房间" : "局域网房间";
      const status = "房间号 " + snapshot.code + " · " + snapshot.seats + "/" + snapshot.limit +
        " 人 · " + (snapshot.seat === 0 ? (snapshot.seats < 2 ? "至少两人到齐可开局" : "可以开局") : "等待房主开局");
      if ($("lan-room-info").textContent !== status) $("lan-room-info").textContent = status;
      const seconds = snapshot.hostReconnectSeconds;
      const reconnect = $("lan-host-reconnect");
      reconnect.hidden = !Number.isInteger(seconds);
      if (!reconnect.hidden) {
        const countdown = $("lan-host-reconnect-seconds");
        const label = "剩余 " + seconds + " 秒";
        if (countdown.textContent !== label) countdown.textContent = label;
      }
      const seatsChanged = snapshot.lobbySeats?.some((slot, id) => Boolean(slot) !== Boolean(previous?.lobbySeats?.[id]));
      if (!previous || previous.code !== snapshot.code || previous.seats !== snapshot.seats || previous.seat !== snapshot.seat || seatsChanged) {
        renderLobbySeats(snapshot);
      }
      const cards = $("lan-seats").children;
      snapshot.lobbySeats?.forEach((slot, id) => {
        if (!slot || id === 0) return;
        const countdown = cards[id].querySelector(".lobby-seat-reconnect");
        countdown.hidden = slot.reconnectSeconds === null;
        if (!countdown.hidden) {
          const label = "正在重连 · 剩余 " + slot.reconnectSeconds + " 秒";
          if (countdown.textContent !== label) countdown.textContent = label;
        }
      });
      $("lan-room-addresses").textContent = lan.addresses.length ? "发给同一局域网的朋友 " + lan.addresses.join(" / ") : "";
      const invite = snapshot.invite ?? (lan.mode === "lan" && snapshot.seat === 0 && lan.addresses.length ?
        lan.addresses[0] + "?lan=" + snapshot.code : "");
      $("online-invite").hidden = !invite;
      if ($("invite-link").value !== invite) {
        $("invite-link").value = invite;
        $("invite-status").textContent = "";
      }
      $("lan-start").hidden = snapshot.seat !== 0;
      $("lan-start").disabled = snapshot.seats < 2;
      return;
    }
    const before = previous?.game;
    state = snapshot.game;
    if (screen !== "game") {
      continueGame();
      return;
    }
    if (before && (before.turn !== state.turn || E.mapIdFor(before) !== E.mapIdFor(state))) {
      viewingOtherMap = false;
      viewingCommission = false;
      camera.reset();
    }
    const event = before && snapshot.version === previous.version + 1 ? snapshot.event : null;
    lan.notice = event;
    if (event?.action === "startRoll" && state.phase === "walk") {
      playRoll();
    } else if (event?.action === "fight" && event.result && before.phase === "battle") {
      playFight(event.args[0], E.current(before), E.battleInfo(before), event.result);
    } else if (event?.action === "step" && before.turn !== snapshot.seat && !viewingOtherMap && !reduceMotion()) {
      const next = state;
      state = before;
      const player = E.current(before);
      animateWalk(player, player.pos, event.args[0], () => { state = next; render(); });
    } else {
      render();
      if (event?.action === "answerTrade") {
        showNotice(event.accepted ? "交易已成交" : "交易已取消", []);
      }
    }
  }

  async function pollLan(session) {
    try {
      if (!session.busy && !rolling && !battlePlaying && !motion) {
        const snapshot = await XiantuLan.request(session.code + "?version=" + session.snapshot.version, undefined, session.token, session.mode);
        if (session !== lan || session.busy || rolling || battlePlaying || motion) return;
        const recovered = !!session.error;
        session.error = "";
        if (snapshot || recovered) receiveLan(snapshot ?? session.snapshot);
        if (recovered && screen === "game") scheduleAction();
      }
    } catch (error) {
      if (session === lan && !session.busy) {
        if (screen === "lobby" && (error.status === 404 || error.status === 403)) {
          forgetLanSeat(session);
          leaveLanView();
          showDialog("房间已关闭", make("p", "", "这个等待房间已解散或座位已失效。"));
          return;
        }
        session.error = "连接中断，正在重连";
        if (screen === "lobby") $("lan-room-info").textContent = session.error;
        else renderLanStatus();
      }
    } finally {
      if (session === lan) lanTimer = setTimeout(() => pollLan(session), session.mode === "net" ? 1000 : 300);
    }
  }

  async function lanCommand(operation, body) {
    const session = lan;
    if (!session || session.busy || battlePlaying || rolling ||
        (operation === "action" && body.action !== "answerTrade" && !canAct())) return false;
    session.busy = true;
    try {
      const snapshot = await XiantuLan.request(session.code + "/" + operation,
        { ...body, version: session.snapshot.version }, session.token, session.mode);
      if (session !== lan) return false;
      session.error = "";
      receiveLan(snapshot);
      return true;
    } catch (error) {
      if (session === lan) {
        session.error = error.message;
        if (screen === "lobby") $("lan-room-info").textContent = error.message;
        else { renderLanStatus(); showNotice(error.message, []); }
      }
      return false;
    } finally {
      session.busy = false;
      if (session === lan) scheduleAction();
    }
  }

  function forgetLanSeat(session) {
    const key = networkKey(session.mode);
    const saved = readStorage(key);
    if (saved?.code === session.code && saved.token === session.token) writeStorage(key, null);
  }

  async function leaveLobby() {
    const session = lan;
    if (!session || session.busy) return;
    session.busy = true;
    $("lan-back").disabled = true;
    $("lan-start").disabled = true;
    try {
      await XiantuLan.request(session.code + "/leave", {}, session.token, session.mode);
      forgetLanSeat(session);
      leaveLanView();
    } catch (error) {
      if (error.status === 404) {
        forgetLanSeat(session);
        leaveLanView();
      } else if (error.status === 409) {
        leaveLanView();
      } else {
        $("lan-room-info").textContent = "退出房间失败：" + error.message;
      }
    } finally {
      session.busy = false;
      $("lan-back").disabled = false;
      if (session === lan) $("lan-start").disabled = session.snapshot.seats < 2;
    }
  }

  function leaveLanView() {
    stopAnimation();
    clearTimeout(lanTimer);
    lan = null;
    state = E.restore(readStorage(saveKey));
    showScreen("title");
  }

  function showScreen(next) {
    screen = next;
    $("game-notices").replaceChildren();
    if (next !== "game") {
      E.takeCommissionCompletion(state);
      E.takeBreakthroughNotice(state);
      stopAmbience();
    }
    for (const name of ["title", "lobby", "game", "exit"]) $(name + "-screen").hidden = next !== name;
    $("new-game").disabled = !!lan;
    window.scrollTo(0, 0);
    if (next === "title") {
      renderMenu();
      $(state ? "menu-continue" : "menu-start").focus({ preventScroll: true });
    } else if (next === "exit") {
      $("exit-title").focus({ preventScroll: true });
    }
  }

  function loadBoardArt() {
    return XiantuStationArt.loadAll(lan?.mode === "net" && window.matchMedia("(pointer: coarse)").matches);
  }

  function continueGame() {
    if (!state) return;
    viewingOtherMap = false;
    viewingCommission = false;
    commissionPreview = -1;
    loadMap();
    camera.reset();
    showScreen("game");
    render();
    loadBoardArt().then(paint);
    XiantuCharacters.load(() => {
      paint();
      if (screen === "game" && state.phase === "battle" && !battlePlaying) {
        XiantuBattleView.draw(battleContext, E.current(state), E.battleInfo(state).enemy);
      }
    });
    const focus = forkTargets().length ? $("walk-main") :
      $("actions").querySelector("button:not(:disabled)") ?? $("game-settings");
    focus.focus({ preventScroll: true });
  }

  function setup(networkMode) {
    const creatingLan = networkMode === "lan" || networkMode === "net";
    const matchModes = creatingLan ? modes.slice(1).map(([size]) => [size, size + " 人"]) : modes;
    const [label, select] = selectField("mode", creatingLan ? "房间人数上限" : "对局模式", matchModes,
      creatingLan ? "2" : state?.mode ?? "solo");
    const [mapLabel, mapSelect] = selectField("map-size", "地图大小", [
      ["auto", "按人数推荐"],
      ...Object.keys(E.maps).map((id) => {
        const item = E.mapById(creatingLan ? {} : state ?? {}, id);
        return [id, item.name + " · " + item.board.length + " 格"];
      }),
    ], "auto");
    const mapHint = make("p", "map-setup-hint");
    const roundsLabel = make("label", "setting-label", "轮数上限");
    roundsLabel.htmlFor = "match-rounds";
    const rounds = make("input");
    rounds.id = "match-rounds";
    rounds.type = "number";
    rounds.min = "1";
    rounds.max = String(Number.MAX_SAFE_INTEGER);
    rounds.step = "1";
    rounds.required = true;
    rounds.value = String(state?.roundLimit ?? E.roundLimit);
    const presets = make("div", "round-presets");
    presets.setAttribute("role", "group");
    presets.setAttribute("aria-label", "快捷轮数");
    const presetButtons = [["短局", 12], ["标准", E.roundLimit], ["长局", 35]].map(([name, value]) => {
      const option = button(name + " " + value + " 轮", "quiet", () => {
        rounds.value = String(value);
        updatePresets();
      });
      presets.append(option);
      return { option, value };
    });
    function updatePresets() {
      for (const { option, value } of presetButtons) {
        option.setAttribute("aria-pressed", String(rounds.valueAsNumber === value));
      }
    }
    rounds.addEventListener("input", updatePresets);
    updatePresets();
    const ascensionOption = make("label", "setting-check");
    const ascensionEndsMatch = make("input");
    ascensionEndsMatch.type = "checkbox";
    ascensionEndsMatch.id = "ascension-ends-match";
    ascensionEndsMatch.checked = state?.ascensionEndsMatch ?? true;
    ascensionOption.append(ascensionEndsMatch, "飞升是否提前结束对局");
    const setupEdits = creatingLan ? undefined :
      state?.legacyLayout || state?.denseLayout ? { ...state.mapEdits, expanse: undefined } : state?.mapEdits;
    function mapHintText() {
      if (creatingLan && mapSelect.value === "auto") {
        mapHint.textContent = "开局时按实际加入的人数选择地图。";
        return;
      }
      const recommendation = E.mapById({ mapEdits: setupEdits }, E.recommendMap(select.value));
      const chosen = mapSelect.value === "auto" ? recommendation : E.mapById({ mapEdits: setupEdits }, mapSelect.value);
      mapHint.textContent = chosen.outerSize + " 格主路 · " + (chosen.board.length - chosen.outerSize) + " 格秘径 · 最少 " +
        Math.ceil(chosen.outerSize / 12) + " 次满点可走完主环" +
        (chosen.id === "expanse" ? " · 另有 " + E.mapById(state ?? {}, "realm").board.length + " 格太虚洞天" : "") +
        (mapSelect.value === "auto" ? " · 推荐 " + recommendation.name : "");
    }
    select.addEventListener("change", mapHintText);
    mapSelect.addEventListener("change", mapHintText);
    mapHintText();
    const lanSetupStatus = make("p", "");
    lanSetupStatus.setAttribute("role", "status");
    const start = button(creatingLan ? "创建房间" : "开启仙途", "primary confirm", () => {
      if (!rounds.reportValidity()) return;
      if (creatingLan) {
        enterLan("create", { limit: Number(select.value), map: mapSelect.value, rounds: rounds.valueAsNumber,
          ascensionEndsMatch: ascensionEndsMatch.checked }, null, lanSetupStatus, networkMode);
        return;
      }
      stopAnimation();
      const chosen = mapSelect.value === "auto" ? E.recommendMap(select.value) : mapSelect.value;
      state = E.create(select.value, chosen, setupEdits, rounds.valueAsNumber, ascensionEndsMatch.checked);
      save();
      $("dialog").close();
      continueGame();
    });
    const fields = [label, select, mapLabel, mapSelect, mapHint, roundsLabel, presets, rounds, ascensionOption];
    if (creatingLan) fields.push(lanSetupStatus);
    else if (state) fields.push(make("p", "dialog-note", "开启后将替换当前对局存档。"));
    showDialog(creatingLan ? (networkMode === "net" ? "创建互联网房间" : "创建局域网房间") : "开始游戏", ...fields, start);
  }

  function showSettings() {
    const [speedLabel, speed] = selectField("game-speed", "演出速度", [
      ["normal", "标准"], ["fast", "快速"],
    ], settings.speed);
    const [motionLabel, motionMode] = selectField("game-motion", "游戏动画", [
      ["system", "跟随系统"], ["reduced", "减少动态效果"],
    ], settings.motion);
    const apply = button("应用设置", "primary confirm", () => {
      settings = { speed: speed.value, motion: motionMode.value };
      writeStorage(settingsKey, settings);
      $("dialog").close();
    });
    showDialog("设置", speedLabel, speed, motionLabel, motionMode, apply);
  }

  function confirmReturn() {
    const actions = make("div", "dialog-actions");
    const cancel = button("继续对局", "secondary", () => $("dialog").close());
    const leave = button("返回主菜单", "primary", () => {
      if (lan) {
        $("dialog").close();
        leaveLanView();
        return;
      }
      stopAnimation();
      save();
      $("dialog").close();
      showScreen("title");
    });
    actions.append(cancel, leave);
    showDialog("退出对局", make("p", "", lan ? "可从相应的联机菜单重连原座位。" : "返回主菜单后，可从当前进度继续游戏。"), actions);
  }

  function exitGame() {
    const saved = state && save();
    $("exit-note").textContent = saved ? "当前对局已保存，可以关闭此标签页。" : "可以关闭此标签页。";
    showScreen("exit");
  }

  $("menu-start").addEventListener("click", setup);
  $("menu-lan").addEventListener("click", () => showLanMenu());
  $("menu-net").addEventListener("click", () => showLanMenu("net"));
  $("copy-invite").addEventListener("click", async () => {
    const field = $("invite-link");
    try {
      await navigator.clipboard.writeText(field.value);
      $("invite-status").textContent = "邀请链接已复制。";
    } catch {
      field.select();
      $("invite-status").textContent = "邀请链接已选中，可以复制。";
    }
  });
  $("lan-start").addEventListener("click", () => lanCommand("start", {}));
  $("lan-back").addEventListener("click", leaveLobby);
  $("menu-continue").addEventListener("click", continueGame);
  $("menu-help").addEventListener("click", showRules);
  $("menu-settings").addEventListener("click", showSettings);
  $("menu-exit").addEventListener("click", exitGame);
  $("exit-back").addEventListener("click", () => showScreen("title"));
  $("rules").addEventListener("click", showRules);
  $("game-bag").addEventListener("click", showBackpack);
  $("view-breakthroughs").addEventListener("click", showBreakthroughHistory);
  $("game-settings").addEventListener("click", showSettings);
  $("new-game").addEventListener("click", setup);
  $("game-exit").addEventListener("click", confirmReturn);
  for (const [id, choice] of mapButtons) {
    $(id).addEventListener("click", () => {
      if (choice === map.id) return;
      viewingCommission = false;
      viewingOtherMap = choice !== E.mapIdFor(state);
      loadMap();
      renderBoard(commissionPreview >= 0);
    });
  }
  $("commission-focus").addEventListener("click", focusCommission);
  $("commission-abandon").addEventListener("click", () => {
    if ($("commission-tools").disabled) return;
    const hadFocus = document.activeElement === $("commission-abandon");
    act("abandonCommission");
    if (hadFocus && $("commission-tools").hidden) {
      const next = forkTargets().length ? $("walk-main") :
        $("actions").querySelector("button:not(:disabled)") ?? $("game-settings");
      next.focus({ preventScroll: true });
    }
  });
  $("dialog").addEventListener("close", scheduleAction);
  $("dialog").addEventListener("close", paint);
  document.addEventListener("visibilitychange", paint);
  motionPreference.addEventListener("change", paint);
  $("walk-main").addEventListener("click", () => walkOne(forkTargets()[0]));
  $("walk-branch").addEventListener("click", () => walkOne(forkTargets()[1]));
  const movementKeys = { a: "ArrowLeft", d: "ArrowRight", w: "ArrowUp", s: "ArrowDown" };
  window.addEventListener("keydown", (event) => {
    if (editor.isOpen() && event.key === "Escape" && !$("dialog").open) {
      editor.close();
      $("edit-map").focus({ preventScroll: true });
      event.preventDefault();
      return;
    }
    const options = forkTargets();
    if (!options.length || $("dialog").open || event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
    const key = movementKeys[event.key.toLowerCase()] || event.key;
    const to = options.find((option) => key === XiantuScene.direction(E.mapFor(state), E.current(state).pos, option));
    if (to === undefined) return;
    event.preventDefault();
    walkOne(to);
  });
  new ResizeObserver(paint).observe($("scene"));
  renderMenu();
  const query = new URLSearchParams(location.search);
  const invitation = query.get("room")?.toUpperCase();
  if (/^[0-9A-F]{8}$/.test(invitation ?? "")) {
    const hostToken = new URLSearchParams(location.hash.slice(1)).get("host");
    if (/^[0-9a-f]{48}$/.test(hostToken ?? "")) {
      const status = make("p", "", "确认后进入房主座位。");
      status.setAttribute("role", "status");
      showDialog("互联网房间", status, button("进入房主座位", "primary", () =>
        enterLan(invitation + "/claim", {}, { token: hostToken }, status, "net")));
    } else showLanMenu("net", invitation);
  } else if (query.has("hostLan") && location.hostname === "127.0.0.1") {
    setup("lan");
  } else if (query.has("lan")) showLanMenu("lan", query.get("lan"));
})();
