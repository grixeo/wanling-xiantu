"use strict";

const XiantuDice = (() => {
  const pips = [[], [5], [1, 9], [1, 5, 9], [1, 3, 7, 9], [1, 3, 5, 7, 9], [1, 3, 4, 6, 7, 9]];
  const sides = [
    ["rotateY(0deg)", 0, 0],
    ["rotateY(90deg)", 0, -90],
    ["rotateX(90deg)", -90, 0],
    ["rotateX(-90deg)", 90, 0],
    ["rotateY(-90deg)", 0, 90],
    ["rotateY(180deg)", 0, 180],
  ];

  function div(className) {
    const node = document.createElement("div");
    node.className = className;
    return node;
  }

  function setPips(face, value) {
    if (face.dataset.value === String(value)) return;
    face.dataset.value = value;
    face.replaceChildren(...pips[value].map((position) => {
      const pip = div("die-pip");
      pip.style.gridArea = Math.ceil(position / 3) + " / " + ((position - 1) % 3 + 1);
      return pip;
    }));
  }

  const rotation = (x, y, z = 0) => "rotateX(" + x + "deg) rotateY(" + y + "deg) rotateZ(" + z + "deg)";

  function create(status, layer, total) {
    const dice = ["ivory", "jade"].map((finish) => {
      const mini = div("mini-die " + finish);
      const shadow = div("die-shadow");
      const mover = div("die-mover " + finish);
      const cube = div("die-cube");
      const result = div("mini-die die-result");
      sides.forEach(([orientation], index) => {
        const face = div("die-face");
        face.style.transform = orientation + " translateZ(calc(var(--die-size) / 2))";
        setPips(face, index + 1);
        cube.append(face);
      });
      mover.append(cube, result);
      layer.append(shadow, mover);
      status.append(mini);
      return { mini, mover, cube, result, shadow };
    });
    let stop;
    let hideTimer;

    function update(values, rolling) {
      status.classList.toggle("waiting", !values && !rolling);
      status.classList.toggle("rolling", rolling);
      status.setAttribute("aria-label", rolling ? "正在掷骰" : values ? "骰子 " + values.join(" 和 ") : "等待掷骰");
      dice.forEach(({ mini }, index) => setPips(mini, (rolling ? null : values)?.[index] ?? 0));
    }

    function cancel() {
      clearTimeout(hideTimer);
      stop?.();
      layer.hidden = true;
      layer.classList.remove("landed");
    }

    function place(element, x, y, layout) {
      element.style.left = x / layout.width * 100 + "%";
      element.style.top = y / layout.height * 100 + "%";
    }

    function play(values, quick, layout, onPose, { reduced, speed }) {
      cancel();
      const duration = (quick ? 680 : 880) * speed;
      const launch = layout.pose(layout.release);
      const [first, second] = values;
      const [[leftX, leftY], [rightX, rightY]] = layout.landing;
      dice.forEach(({ result }, index) => setPips(result, values[index]));
      layer.style.setProperty("--landing-gap", Math.abs(rightX - leftX) / layout.width * 100 + "cqw");
      total.textContent = first + " + " + second + " = " + (first + second) + " 点";
      place(total, (leftX + rightX) / 2, Math.max(leftY, rightY), layout);
      layer.hidden = false;

      function paint(progress) {
        const pose = layout.pose(progress);
        const held = progress < layout.release;
        if (!reduced) onPose(pose);
        for (const [index, { mover, cube, shadow }] of dice.entries()) {
          const [endX, endY] = layout.landing[index];
          const [, xRotation, yRotation] = sides[values[index] - 1];
          const handOffset = (index * 7 - 3.5) * pose.facing;
          const startX = launch.hand[0] + handOffset;
          const startY = launch.hand[1] - (4 + index * 5);
          const flight = Math.max(0, (progress - layout.release) / (1 - layout.release));
          const travel = 1 - (1 - flight) ** 2;
          const impact = index === 0 ? .66 : .72;
          const arc = Math.min(1, flight / impact);
          const rebound = Math.max(0, (flight - impact) / (1 - impact));
          const height = (41 + index * 12) * 4 * arc * (1 - arc) + 10 * 4 * rebound * (1 - rebound);
          const x = startX + (endX - startX) * travel;
          const y = startY + (endY - startY) * arc - height;
          const size = .38 + .62 * Math.min(1, flight * 3.2);
          const sideOffset = Math.sign(endX - (leftX + rightX) / 2) * travel;
          place(mover, held ? pose.hand[0] + handOffset : x,
            held ? pose.hand[1] - (4 + index * 5) : y, layout);
          mover.style.setProperty("--flight-scale", held ? .38 : size);
          mover.style.setProperty("--side-offset", sideOffset);
          const spin = (index === 0 ? 1 : -1) * (1 - flight) ** 2;
          cube.style.transform = rotation(xRotation - 420 * spin, yRotation + 615 * spin, 45 * spin);
          shadow.hidden = held;
          if (!held) {
            place(shadow, x, endY + 9, layout);
            shadow.style.setProperty("--side-offset", sideOffset);
            shadow.style.opacity = String(.7 - height * .007);
          }
        }
      }

      function land() {
        layer.classList.add("landed");
        hideTimer = setTimeout(() => { layer.hidden = true; }, quick ? 450 : 825);
      }

      if (reduced) {
        paint(1);
        land();
        return Promise.resolve(true);
      }

      return new Promise((resolve) => {
        let frame;
        const start = performance.now();
        stop = () => {
          cancelAnimationFrame(frame);
          stop = null;
          onPose(null);
          resolve(false);
        };
        function advance(now) {
          const progress = Math.min(1, (now - start) / duration);
          paint(progress);
          if (progress < 1) {
            frame = requestAnimationFrame(advance);
          } else {
            stop = null;
            onPose(null);
            land();
            resolve(true);
          }
        }
        paint(0);
        frame = requestAnimationFrame(advance);
      });
    }

    return { update, play, cancel };
  }

  return { create };
})();
