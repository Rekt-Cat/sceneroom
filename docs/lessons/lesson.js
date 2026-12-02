/* Shared by every lesson page: the simple walkthrough player.
   A page defines BOXES and STEPS before loading this file (and loads terms.js). */
const NS = "http://www.w3.org/2000/svg";
const $ = (id) => document.getElementById(id);
function el(name, attrs, text) {
  const node = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (text) node.textContent = text;
  return node;
}
for (const [id, [x, y, title, sub]] of Object.entries(BOXES)) {
  const g = el("g", { class: "box", id: "box-" + id });
  g.append(
    el("rect", { x, y, width: 200, height: 52, rx: 10 }),
    el("text", { x: x + 100, y: y + 22 }, title),
    el("text", { x: x + 100, y: y + 40, class: "sub" }, sub),
  );
  $("boxes").append(g);
}
/* a line from the edge of one box to the edge of the other */
function wirePath(a, b) {
  const c = (id) => [BOXES[id][0] + 100, BOXES[id][1] + 26];
  const [ax, ay] = c(a),
    [bx, by] = c(b);
  if (Math.abs(ax - bx) < 10) {
    const s = by > ay ? 26 : -26;
    return `M${ax} ${ay + s} L${bx} ${by - s}`;
  }
  const s = bx > ax ? 100 : -100;
  return `M${ax + s} ${ay} C${(ax + bx) / 2} ${ay}, ${(ax + bx) / 2} ${by}, ${bx - s} ${by}`;
}
const wires = new Map();
for (const {
  path: [a, b],
} of STEPS) {
  const key = a + ">" + b;
  if (a === b || wires.has(key)) continue;
  const p = el("path", { d: wirePath(a, b), class: "wire" });
  wires.set(key, p);
  $("wires").append(p);
}

let current = 0,
  playing = false,
  timer = null,
  frame = null;
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
function animate(wire) {
  cancelAnimationFrame(frame);
  const dot = $("packet");
  if (!wire || reduceMotion) {
    dot.setAttribute("cx", -20);
    return;
  }
  const length = wire.getTotalLength(),
    start = performance.now();
  const tick = (now) => {
    const point = wire.getPointAtLength(
      (((now - start) % 1600) / 1600) * length,
    );
    dot.setAttribute("cx", point.x);
    dot.setAttribute("cy", point.y);
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
}
function show(index) {
  current = (index + STEPS.length) % STEPS.length;
  const step = STEPS[current],
    [a, b] = step.path;
  document
    .querySelectorAll(".box")
    .forEach((g) =>
      g.classList.toggle("on", g.id === "box-" + a || g.id === "box-" + b),
    );
  wires.forEach((p, key) => p.classList.toggle("on", key === a + ">" + b));
  animate(wires.get(a + ">" + b));
  $("caption").innerHTML =
    `<h3>${current + 1}. ${step.title}</h3><dl class="step"><dt>What happens</dt><dd>${step.what}</dd><dt>Unity comparison</dt><dd>${step.unity}</dd><dt>In the code</dt><dd><code>${step.code}</code></dd><dt>If it goes wrong</dt><dd>${step.wrong}</dd></dl>`;
  [...$("dots").children].forEach((d, i) =>
    i === current
      ? d.setAttribute("aria-current", "step")
      : d.removeAttribute("aria-current"),
  );
}
function stop() {
  playing = false;
  clearTimeout(timer);
  $("play").textContent = "▶ Play";
}
function schedule() {
  clearTimeout(timer);
  timer = setTimeout(
    () => {
      if (current === STEPS.length - 1) return stop();
      show(current + 1);
      schedule();
    },
    $("speed").value * 1000,
  );
}
$("play").onclick = () => {
  if (playing) return stop();
  if (current === STEPS.length - 1) show(0);
  playing = true;
  $("play").textContent = "⏸ Pause";
  schedule();
};
$("prev").onclick = () => {
  stop();
  show(current - 1);
};
$("next").onclick = () => {
  stop();
  show(current + 1);
};
$("restart").onclick = () => {
  stop();
  show(0);
};
$("speed").oninput = () => {
  $("speedOut").textContent = $("speed").value;
  if (playing) schedule();
};
$("speedReset").onclick = () => {
  $("speed").value = $("speed").defaultValue;
  $("speed").oninput();
};
STEPS.forEach((step, i) => {
  const b = document.createElement("button");
  b.textContent = i + 1;
  b.title = step.title;
  b.onclick = () => {
    stop();
    show(i);
  };
  $("dots").append(b);
});
show(0);
