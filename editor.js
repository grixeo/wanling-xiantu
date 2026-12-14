"use strict";

const XiantuEditor = (() => {
  function create({ board, toggle, toolbar, remove, status, view, read, write, paint, modeChanged, editTile, canChangeTile }) {
    const controls = [...toolbar.querySelectorAll("[data-decor-tool]")];
    const tileFields = toolbar.querySelector("#tile-fields");
    const tileName = toolbar.querySelector("#tile-name");
    const tileType = toolbar.querySelector("#tile-type");
    const tilePlaza = toolbar.querySelector("#tile-plaza");
    const plazaInputs = [...tilePlaza.querySelectorAll("input")];
    for (const input of plazaInputs) [input.min, input.max] = Xiantu.plazaLimits[input.name];
    const tileMove = toolbar.querySelector("#tile-move");
    const tileDelete = toolbar.querySelector("#tile-delete");
    const tileLink = toolbar.querySelector("#tile-link");
    const linkFrom = toolbar.querySelector("#tile-link-from");
    const linkTo = toolbar.querySelector("#tile-link-to");
    const layouts = new Map();
    let isOpen = false;
    let scene;
    let map;
    let storageKey;
    let items = [];
    let tool = "move";
    let selected = -1;
    let preview = null;
    let selectedTile = -1;
    let movingTile = false;

    function syncPlaza() {
      const tile = map?.board[selectedTile];
      const visible = tool === "tile" && Xiantu.isMarketPlaza(tile) && Xiantu.isMarketPlaza({
        name: tileName.value.trim(), type: tileType.value, originalName: tile.originalName ?? tile.name,
      });
      tilePlaza.hidden = tilePlaza.disabled = !visible;
    }

    function setPlaza(values) {
      for (const input of plazaInputs) input.value = values[input.name];
    }

    function plazaValues() {
      if (tilePlaza.disabled || !plazaInputs.every((input) => input.validity.valid)) return null;
      return Object.fromEntries(plazaInputs.map((input) => [input.name, input.valueAsNumber]));
    }

    function sync(message) {
      for (const node of controls) node.setAttribute("aria-pressed", String(node.dataset.decorTool === tool));
      remove.disabled = selected < 0;
      tileFields.hidden = tool !== "tile" || selectedTile < 0;
      syncPlaza();
      tileLink.hidden = tool !== "insert" || selectedTile < 0;
      tileMove.setAttribute("aria-pressed", String(movingTile));
      const prompts = {
        move: selected < 0 ? "点选你放置的景物。" : "点另一处空地即可移动。",
        tile: movingTile ? "点空地移动格子，云桥会跟着调整。" : "点格子编辑。坊市外观可实时预览，点保存属性应用。",
        insert: selectedTile < 0 ? "先点选一段云桥的起点格。" : "选好去向后，点空地把新格子插入这段云桥。",
      };
      status.textContent = message ?? (prompts[tool] || "点空地放置" + XiantuScene.decorTypes[tool].name + "。");
    }

    function placeDecoration(item, project) {
      const [x, y] = project([item.x, item.y]);
      return { ...item, x, y };
    }

    function load(id, currentScene, currentMap) {
      scene = currentScene;
      map = currentMap;
      storageKey = "wanling-xiantu-decor-v1-" + id + (map.planar ? "-route" : "");
      if (!layouts.has(storageKey)) {
        const saved = read(storageKey) ?? (map.planar ? read("wanling-xiantu-decor-v1-" + id) : null);
        const valid = [];
        if (Array.isArray(saved)) {
          for (const item of saved) {
            if (!item || !Object.hasOwn(XiantuScene.decorTypes, item.kind) ||
                !Number.isFinite(item.x) || !Number.isFinite(item.y)) continue;
            const projected = map.planar ? placeDecoration(item, scene.projectGround) : item;
            if (scene.decorFits(projected, valid, -1, false)) valid.push(projected);
          }
        }
        layouts.set(storageKey, valid);
      }
      items = layouts.get(storageKey);
      selected = -1;
      selectedTile = -1;
      movingTile = false;
      preview = null;
      sync();
    }

    function setOpen(open) {
      if (isOpen === open) return;
      isOpen = open;
      tool = "move";
      selected = -1;
      selectedTile = -1;
      movingTile = false;
      preview = null;
      toggle.textContent = open ? "完成编辑" : "编辑地图";
      toggle.setAttribute("aria-pressed", String(open));
      toolbar.hidden = !open;
      board.classList.toggle("is-editing", open);
      sync();
      modeChanged(open);
    }

    function point(event) {
      const rect = board.getBoundingClientRect();
      const camera = view();
      const x = ((event.clientX - rect.left - board.clientLeft) / board.clientWidth - camera.x) / camera.zoom;
      const y = ((event.clientY - rect.top - board.clientTop) / board.clientHeight - camera.y) / camera.zoom;
      return { x: Math.round(x * XiantuScene.width), y: Math.round(y * XiantuScene.height) };
    }

    function candidate(at) {
      const kind = tool === "move" ? items[selected]?.kind : tool;
      if (!kind || !Object.hasOwn(XiantuScene.decorTypes, kind)) return null;
      const item = { kind, ...at };
      return { item, fits: scene.decorFits(item, items, selected) };
    }

    function update(next, message) {
      items = next;
      layouts.set(storageKey, items);
      const saved = write(storageKey, map.planar ? items.map((item) => placeDecoration(item, scene.unprojectGround)) : items);
      sync(saved ? message : "已更新画面，浏览器无法保存本次布置。");
      paint();
    }

    toggle.addEventListener("click", () => setOpen(!isOpen));
    for (const node of controls) node.addEventListener("click", () => {
      tool = node.dataset.decorTool;
      selected = -1;
      selectedTile = -1;
      movingTile = false;
      preview = null;
      sync();
      paint();
    });
    remove.addEventListener("click", () => {
      if (selected < 0) return;
      const next = items.filter((_, index) => index !== selected);
      selected = -1;
      preview = null;
      update(next, "已删除并保存。");
    });

    function selectTile(index) {
      selectedTile = index;
      movingTile = false;
      if (index < 0) return;
      const tile = map.board[index];
      if (tool === "insert") {
        linkFrom.textContent = "起点 · " + tile.name;
        linkTo.replaceChildren(...map.nextTiles(index).map((to) => new Option(map.board[to].name, to)));
        return;
      }
      tileName.value = tile.name;
      const options = Object.entries(Xiantu.editableTypes);
      if (tile.type === "start") options.unshift(["start", "起点"]);
      tileType.replaceChildren(...options.map(([value, label]) => new Option(label, value)));
      tileType.value = tile.type;
      setPlaza(tile.plaza ?? Xiantu.plazaDefaults);
      tileType.disabled = !canChangeTile(index) || tile.type === "start" || Boolean(tile.destinationMap);
      tileDelete.disabled = tileType.disabled || map.gates.has(index) || map.exitForks.has(index);
    }

    function applyTile(edit) {
      const previousCount = map.outerSize;
      const result = editTile(edit, (updated) => scene.tileEditFits(updated, edit, items));
      if (!result) {
        sync(edit.action === "properties" ? "请使用未重复的格名，并保留受保护格子的类型。" :
          "这项改动会碰到格子、云桥或景物，或涉及受保护的格子。请选择其他位置或格子。");
        return;
      }
      if (edit.action === "add") tool = "tile";
      const index = edit.action === "delete" ? -1 : edit.action === "add" ?
        result.map.outerSize > previousCount ? previousCount : result.map.board.length - 1 : edit.index;
      selectTile(index);
      sync(result.saved ? "格子与云桥已保存。" : "地图已更新，浏览器无法保存本次修改。");
      paint();
    }

    tileFields.addEventListener("submit", (event) => {
      event.preventDefault();
      const plaza = plazaValues();
      if (selectedTile >= 0) applyTile({ action: "properties", index: selectedTile, name: tileName.value, type: tileType.value,
        ...(plaza && { plaza }) });
    });
    tileFields.addEventListener("input", () => {
      syncPlaza();
      paint();
    });
    toolbar.querySelector("#tile-plaza-reset").addEventListener("click", () => {
      setPlaza(Xiantu.plazaDefaults);
      paint();
    });
    tileMove.addEventListener("click", () => {
      movingTile = !movingTile;
      sync();
    });
    tileDelete.addEventListener("click", () => applyTile({ action: "delete", index: selectedTile }));
    linkTo.addEventListener("change", paint);

    function editAt(at) {
      if (tool === "insert" && selectedTile >= 0) {
        applyTile({ action: "add", index: selectedTile, to: Number(linkTo.value), at: scene.toCoordinate(at) });
        return;
      }
      if (movingTile) {
        applyTile({ action: "move", index: selectedTile, at: scene.toCoordinate(at) });
        return;
      }
      selectTile(scene.tileAt(at));
      sync();
      paint();
    }

    board.addEventListener("pointermove", (event) => {
      if (!isOpen || event.pointerType === "touch") return;
      preview = board.classList.contains("camera-dragging") ? null : candidate(point(event));
      if (preview || selected >= 0) paint();
    });
    board.addEventListener("pointerleave", () => {
      if (!preview) return;
      preview = null;
      paint();
    });
    board.addEventListener("click", (event) => {
      if (!isOpen) return;
      const at = point(event);
      if (tool === "tile" || tool === "insert") {
        editAt(at);
        return;
      }
      if (tool === "move") {
        const hit = items.findLastIndex((item) => {
          const [left, top, right, bottom] = scene.decorBounds(item);
          return at.x >= left && at.x <= right && at.y >= top && at.y <= bottom;
        });
        if (hit >= 0 && hit !== selected) {
          selected = hit;
          preview = null;
          sync("已选中" + XiantuScene.decorTypes[items[hit].kind].name + "，点空地移动，或点删除。");
          paint();
          return;
        }
      }
      const choice = candidate(at);
      if (!choice) {
        sync("请先点选你放置的景物，或选择一种景物来放置。");
        return;
      }
      if (!choice.fits) {
        preview = choice;
        sync("这里放不下。请避开水面、格子、云桥和已有景物。");
        paint();
        return;
      }
      const next = [...items];
      const moving = selected >= 0;
      next[moving ? selected : next.length] = choice.item;
      selected = -1;
      preview = null;
      update(next, moving ? "已移动并保存。" : "已放置并保存。可继续放置，或用移动工具调整。");
    });

    return { load, isOpen: () => isOpen, close: () => setOpen(false), decor: () => ({
      items, selected, preview, selectedTile,
      plazaPreview: plazaValues(),
      link: tool === "insert" && selectedTile >= 0 ? [selectedTile, Number(linkTo.value)] : null,
    }) };
  }

  return { create };
})();
