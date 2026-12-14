"use strict";

const XiantuCamera = (() => {
  const maxZoom = 7.25;
  const focusZoom = 4.8;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  function create(board, world, controls, refresh) {
    let view = { x: 0, y: 0, zoom: 1 };
    let following = true;
    let lastTurn;
    let walking = false;
    let peek = false;
    let drag;
    let suppressClick = false;
    const touches = new Map();

    function setFollowing(value) {
      following = value;
      controls.follow.setAttribute("aria-pressed", String(value));
    }

    function setView(x, y, zoom) {
      const margin = zoom > 1 ? .18 : 0;
      x = clamp(x, 1 - zoom - margin, margin);
      y = clamp(y, 1 - zoom - margin, margin);
      controls.out.disabled = zoom <= 1;
      controls.in.disabled = zoom >= maxZoom;
      if (view.x === x && view.y === y && view.zoom === zoom) return;
      view = { x, y, zoom };
      board.classList.toggle("camera-can-pan", !walking && zoom > 1);
      world.style.setProperty("--board-zoom", zoom);
      world.style.transform = "translate(" + x * 100 + "%," + y * 100 + "%) scale(" + zoom + ")";
    }

    function center([x, y], zoom) {
      setView(.5 - x * zoom, .5 - y * zoom, zoom);
    }

    function zoomAt(x, y, factor, dx = 0, dy = 0) {
      const target = clamp(view.zoom * factor, 1, maxZoom);
      const ratio = target / view.zoom;
      setFollowing(false);
      setView(x + dx - (x - view.x) * ratio, y + dy - (y - view.y) * ratio, target);
      refresh();
    }

    function track(turn, point, moving) {
      if (turn !== lastTurn) {
        peek = false;
      }
      lastTurn = turn;
      if (moving !== walking) {
        walking = moving;
        board.classList.toggle("camera-can-pan", !walking && view.zoom > 1);
        if (walking) {
          if (drag?.started) stopDrag();
          else if (drag) drag.locked = true;
          peek = false;
        }
      }
      if (!following || peek) return;
      if (point) center(point, focusZoom);
      else setView(0, 0, 1);
    }

    function reveal([x, y]) {
      const visibleX = view.x + x * view.zoom;
      const visibleY = view.y + y * view.zoom;
      if (view.zoom === 1 || (visibleX > .05 && visibleX < .95 && visibleY > .06 && visibleY < .93)) return;
      setFollowing(false);
      center([x, y], view.zoom);
    }

    function focus(point, zoom = focusZoom) {
      stopDrag();
      setFollowing(false);
      center(point, zoom);
    }

    function fit(points) {
      const xs = points.map(([x]) => x);
      const ys = points.map(([, y]) => y);
      const left = Math.min(...xs), right = Math.max(...xs);
      const top = Math.min(...ys), bottom = Math.max(...ys);
      const zoom = clamp(.74 / Math.max(right - left, bottom - top), 1, focusZoom);
      focus([(left + right) / 2, (top + bottom) / 2], zoom);
    }

    function reset() {
      stopDrag();
      walking = false;
      peek = false;
      lastTurn = undefined;
      setFollowing(true);
      setView(0, 0, 1);
    }

    function stopDrag() {
      if (!drag) return;
      const { id } = drag;
      drag = undefined;
      board.classList.remove("camera-dragging");
      if (board.hasPointerCapture(id)) board.releasePointerCapture(id);
    }

    board.addEventListener("pointerdown", (event) => {
      if (!touches.size) suppressClick = false;
      if (event.pointerType === "touch") {
        touches.set(event.pointerId, event);
        if (touches.size > 1) {
          stopDrag();
          for (const id of touches.keys()) board.setPointerCapture(id);
          suppressClick = true;
          return;
        }
      }
      if (view.zoom === 1 || drag || !event.isPrimary || event.button !== 0 ||
          event.target.closest(".camera-controls")) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, started: false, locked: walking };
    });
    board.addEventListener("pointermove", (event) => {
      if (touches.has(event.pointerId)) {
        const previous = touches.get(event.pointerId);
        touches.set(event.pointerId, event);
        if (touches.size > 1) {
          if (walking || touches.size !== 2) return;
          const other = [...touches.values()].find((touch) => touch.pointerId !== event.pointerId);
          const distance = Math.hypot(previous.clientX - other.clientX, previous.clientY - other.clientY);
          const nextDistance = Math.hypot(event.clientX - other.clientX, event.clientY - other.clientY);
          if (distance < 1 || nextDistance < 1) return;
          const rect = board.getBoundingClientRect();
          const x = ((previous.clientX + other.clientX) / 2 - rect.left - board.clientLeft) / board.clientWidth;
          const y = ((previous.clientY + other.clientY) / 2 - rect.top - board.clientTop) / board.clientHeight;
          zoomAt(x, y, nextDistance / distance,
            (event.clientX - previous.clientX) / (2 * board.clientWidth),
            (event.clientY - previous.clientY) / (2 * board.clientHeight));
          return;
        }
      }
      if (!drag || event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (!drag.started) {
        if (Math.hypot(dx, dy) < 5) return;
        drag.started = true;
        suppressClick = true;
        if (drag.locked) return;
        peek = true;
        board.setPointerCapture(drag.id);
        board.classList.add("camera-dragging");
      }
      if (drag.locked) return;
      event.preventDefault();
      drag.x = event.clientX;
      drag.y = event.clientY;
      setView(view.x + dx / board.clientWidth, view.y + dy / board.clientHeight, view.zoom);
      refresh();
    });
    function finishPointer(event) {
      touches.delete(event.pointerId);
      if (drag?.id === event.pointerId) stopDrag();
    }
    window.addEventListener("pointerup", finishPointer);
    window.addEventListener("pointercancel", finishPointer);
    board.addEventListener("lostpointercapture", (event) => {
      if (event.target === board && drag?.id === event.pointerId) stopDrag();
    });
    board.addEventListener("dragstart", (event) => event.preventDefault());
    board.addEventListener("click", (event) => {
      if (!suppressClick || event.detail === 0) return;
      if (!touches.size) suppressClick = false;
      event.preventDefault();
      event.stopPropagation();
    }, true);

    board.addEventListener("wheel", (event) => {
      if (event.ctrlKey || event.deltaY === 0) return;
      event.preventDefault();
      const rect = board.getBoundingClientRect();
      const x = clamp((event.clientX - rect.left - board.clientLeft) / board.clientWidth, 0, 1);
      const y = clamp((event.clientY - rect.top - board.clientTop) / board.clientHeight, 0, 1);
      const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? board.clientHeight : 1);
      zoomAt(x, y, Math.exp(clamp(-delta * .0018, -.36, .36)));
    }, { passive: false });
    controls.in.addEventListener("click", () => zoomAt(.5, .5, 1.2));
    controls.out.addEventListener("click", () => zoomAt(.5, .5, 1 / 1.2));
    controls.overview.addEventListener("click", () => {
      stopDrag();
      setFollowing(false);
      setView(0, 0, 1);
      refresh();
    });
    controls.follow.addEventListener("click", () => {
      peek = false;
      setFollowing(true);
      refresh();
    });
    return { reset, reveal, focus, fit, track, view: () => view };
  }

  return { create };
})();
