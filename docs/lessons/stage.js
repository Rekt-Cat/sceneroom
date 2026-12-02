/* The detailed walkthrough. A page defines STAGE = { columns, code, scenarios } and TERMS, and has an empty
   <div id="stage" class="card stage">. A frame only says what CHANGES; the picture at frame n is all changes up
   to n, so Back works. Layout: the list of steps on the left; on the right one step, read from top to bottom:
   explanation, screens, who is involved, the values that change, then the code and the data. */
(() => {
  const root = document.getElementById("stage");
  const make = (tag, cls, html) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (html !== undefined) node.innerHTML = html;
    return node;
  };
  const escape = (text) =>
    String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;");

  root.innerHTML = `
    <label class="pick">1. Pick a situation <select></select></label>
    <p class="dim about"></p>
    <div class="layout">
      <nav class="steps" aria-label="Steps"></nav>
      <div class="main">
        <div class="transport">
          <button data-do="prev">◀ Back</button><button data-do="next" class="primary">Next ▶</button>
          <button data-do="play">▶ Play</button>
          <output class="count"></output>
          <label class="speedBox">Seconds per step <input class="speed" type="range" min="4" max="30" value="12" /> <output class="speedOut">12</output></label>
          <button data-do="speedReset">Reset speed</button>
        </div>
        <section class="now" aria-live="polite"></section>
        <h4 class="head">What each person sees</h4>
        <div class="screens"></div>
        <h4 class="head">Who is involved</h4>
        <div class="route"></div>
        <div class="map"></div>
        <h4 class="head">Inside the involved parts <label><input type="checkbox" class="all" /> show every part</label></h4>
        <p class="dim legend"><mark>Yellow</mark> = changed in this step (the old value is crossed out).</p>
        <div class="nodes"></div>
        <div class="inspect">
          <div class="panel"><h4 class="codeName"></h4><pre><code></code></pre></div>
          <div class="panel"><h4 class="dataName"></h4><pre><code class="data"></code></pre></div>
        </div>
      </div>
    </div>`;
  const q = (selector) => root.querySelector(selector);

  /* The two screens: a floor grid and a cube drawn as three faces */
  const screens = {};
  for (const [id, name] of [
    ["a", "Ayla's screen"],
    ["b", "Ben's screen"],
  ]) {
    const box = make("div", "screen");
    const grid =
      Array.from(
        { length: 9 },
        (_, i) =>
          `<line x1="${40 + i * 40}" y1="86" x2="${-80 + i * 70}" y2="170" stroke="#2b333d" />`,
      ).join("") +
      [92, 108, 130, 160]
        .map(
          (y) =>
            `<line x1="0" y1="${y}" x2="400" y2="${y}" stroke="#2b333d" />`,
        )
        .join("");
    box.innerHTML = `<header><strong>${name}</strong><span class="badge"></span></header>
      <svg viewBox="0 0 400 170" role="img" aria-label="${name}">${grid}
        <g class="cube"><polygon class="top" points="0,0 24,-16 84,-16 60,0" /><polygon class="side" points="60,0 84,-16 84,44 60,60" /><polygon class="front" points="0,0 60,0 60,60 0,60" />
          <g class="gizmo" stroke-width="4"><line x1="30" y1="30" x2="106" y2="30" stroke="#f26d78" /><path d="M106 22l14 8-14 8z" fill="#f26d78" /><line x1="30" y1="30" x2="30" y2="-38" stroke="#62d394" /><path d="M22 -38l8-14 8 14z" fill="#62d394" /></g>
        </g>
      </svg><footer class="caption"></footer>`;
    q(".screens").append(box);
    screens[id] = box;
  }

  /* Every part exists twice: a small name in the map, and a card with its values */
  const parts = {};
  for (const column of STAGE.columns) {
    const group = make(
      "div",
      "col",
      `<span class="dim">${column.title}</span>`,
    );
    for (const [id, title, sub] of column.nodes) {
      const chip = make("span", "chip", title);
      group.append(chip);
      const card = make(
        "div",
        "node",
        `<b>${title}</b><small>${column.title} · ${sub}</small><div class="kv"></div>`,
      );
      q(".nodes").append(card);
      parts[id] = { title, owner: column.title, chip, card };
    }
    q(".map").append(group);
  }

  let scenario = 0,
    frames = [],
    chapterOf = [],
    current = 0,
    playing = false,
    timer = null;

  /* All changes up to frame `index`, on top of the scenario's starting values */
  function stateAt(index) {
    const state = structuredClone(STAGE.scenarios[scenario].initial);
    for (let i = 0; i <= index; i++) {
      for (const [id, values] of Object.entries(frames[i].set || {})) {
        state[id] = { ...(state[id] || {}), ...values };
      }
    }
    return state;
  }

  function drawScreen(id, s) {
    const box = screens[id];
    const badge = box.querySelector(".badge");
    badge.textContent = s.badge;
    badge.className = "badge " + s.badge.split(" ")[0].toLowerCase();
    const cube = box.querySelector(".cube");
    cube.classList.toggle("dragging", !!s.dragging);
    cube.style.transform = `translate(${200 + s.x * 55}px, 70px)`;
    const shades = {
      grey: ["#c3c9d4", "#7d8594", "#a0a8b6"],
      red: ["#ff8f8f", "#a83c3c", "#e05656"],
    }[s.color];
    ["top", "side", "front"].forEach(
      (face, i) => (cube.querySelector("." + face).style.fill = shades[i]),
    );
    cube.querySelector(".gizmo").style.opacity = s.gizmo ? 1 : 0;
    box.querySelector(".caption").textContent =
      `cube at x = ${s.x}, colour ${s.color}`;
  }

  /* The explanation, with every dotted word in it explained right underneath */
  function explain(frame) {
    q(".now").innerHTML =
      `<p class="dim">${chapterOf[current]}</p><h3>Step ${current + 1}: ${frame.title}</h3><div class="say">${frame.say}</div>
      ${frame.from ? `<p class="from"><strong>Where does this come from?</strong> ${frame.from}</p>` : ""}
      ${frame.unity ? `<p class="unity"><strong>In Unity terms:</strong> ${frame.unity}</p>` : ""}`;
    const keys = [
      ...new Set(
        [...q(".say").querySelectorAll(".term")]
          .map((t) => lookUp(t.textContent))
          .filter(Boolean),
      ),
    ];
    if (keys.length) {
      q(".now").append(
        make(
          "dl",
          "words",
          keys.map((k) => `<dt>${k}</dt><dd>${TERMS[k][0]}</dd>`).join(""),
        ),
      );
    }
  }

  function show(index) {
    current = Math.max(0, Math.min(frames.length - 1, index));
    const frame = frames[current];
    const state = stateAt(current);
    const before = current
      ? stateAt(current - 1)
      : STAGE.scenarios[scenario].initial;
    explain(frame);
    drawScreen("a", state.screenA);
    drawScreen("b", state.screenB);

    const send = frame.send;
    const involved = new Set([
      ...(frame.on || []),
      ...(send ? send.slice(0, 2) : []),
    ]);
    const named = (id) =>
      `<span class="end"><b>${parts[id].title}</b><small>${parts[id].owner}</small></span>`;
    q(".route").innerHTML = send
      ? `${named(send[0])}<span class="arrow"><span>${escape(send[2])}</span></span>${named(send[1])}`
      : `<span class="dim">Nothing travels in this step. It happens inside: ${[...involved].map((id) => `<b>${parts[id].title}</b> (${parts[id].owner})`).join(", ")}.</span>`;

    const everything = q(".all").checked;
    for (const [id, part] of Object.entries(parts)) {
      part.chip.classList.toggle("on", involved.has(id));
      const changedSet = frame.set?.[id];
      part.card.hidden = !(everything || involved.has(id) || changedSet);
      part.card.classList.toggle("on", involved.has(id));
      part.card.querySelector(".kv").innerHTML =
        Object.entries(state[id] || {})
          .map(([key, value]) => {
            const old = before[id]?.[key];
            const shown =
              old === value
                ? escape(value)
                : `${old === undefined ? "" : `<s>${escape(old)}</s> `}<mark>${escape(value)}</mark>`;
            return `<span>${escape(key)}</span><span>${shown}</span>`;
          })
          .join("") || `<span>nothing yet</span><span></span>`;
    }

    const code = STAGE.code[frame.code?.[0]];
    q(".codeName").textContent = code
      ? "Code: " + code.file
      : "Code: none of ours runs in this step";
    q(".inspect code").innerHTML = code
      ? code.lines
          .map(
            (line, i) =>
              `<span class="${frame.code.slice(1).includes(i + 1) ? "hl" : ""}">${escape(line) || " "}</span>`,
          )
          .join("")
      : "";
    q(".dataName").textContent = frame.data ? "Data: " + frame.data[0] : "Data";
    q(".data").textContent = frame.data
      ? frame.data[1]
      : "Nothing is being sent or stored.";
    q(".count").textContent = `Step ${current + 1} of ${frames.length}`;

    root.querySelectorAll(".steps button").forEach((b, i) => {
      i === current
        ? b.setAttribute("aria-current", "step")
        : b.removeAttribute("aria-current");
      b.classList.toggle("done", i < current);
    });
    /* keep the current step visible in the list without moving the page */
    const list = q(".steps"),
      item = list.querySelector('[aria-current="step"]');
    const offset =
      item.getBoundingClientRect().top - list.getBoundingClientRect().top;
    if (offset < 0 || offset > list.clientHeight - item.offsetHeight)
      list.scrollTop += offset - list.clientHeight / 3;
  }

  function stop() {
    playing = false;
    clearTimeout(timer);
    q('[data-do="play"]').textContent = "▶ Play";
  }
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(
      () => {
        if (current === frames.length - 1) return stop();
        show(current + 1);
        schedule();
      },
      q(".speed").value * 1000,
    );
  }
  const actions = {
    prev: () => {
      stop();
      show(current - 1);
    },
    next: () => {
      stop();
      show(current + 1);
    },
    play: () => {
      if (playing) return stop();
      if (current === frames.length - 1) show(0);
      playing = true;
      q('[data-do="play"]').textContent = "⏸ Pause";
      schedule();
    },
    speedReset: () => {
      q(".speed").value = q(".speed").defaultValue;
      q(".speed").oninput();
    },
  };
  root
    .querySelectorAll("[data-do]")
    .forEach((b) => (b.onclick = actions[b.dataset.do]));
  q(".speed").oninput = () => {
    q(".speedOut").textContent = q(".speed").value;
    if (playing) schedule();
  };
  q(".all").onchange = () => show(current);

  function choose(index) {
    stop();
    scenario = index;
    const chosen = STAGE.scenarios[index];
    frames = chosen.chapters.flatMap(([, list]) => list);
    chapterOf = chosen.chapters.flatMap(([name, list]) => list.map(() => name));
    q(".about").textContent = chosen.about;
    q(".pick select").value = index;
    const list = q(".steps");
    list.innerHTML = "";
    let number = 0;
    for (const [name, chapter] of chosen.chapters) {
      list.append(make("h4", "", name));
      for (const frame of chapter) {
        const at = number++;
        const button = make(
          "button",
          "",
          `<span>${at + 1}</span>${frame.title}`,
        );
        button.onclick = () => {
          stop();
          show(at);
        };
        list.append(button);
      }
    }
    show(0);
  }
  STAGE.scenarios.forEach((s, i) =>
    q(".pick select").append(new Option(s.name, i)),
  );
  q(".pick select").onchange = (event) => choose(+event.target.value);
  document.addEventListener("keydown", (event) => {
    if (event.target.closest("input, select, summary")) return;
    if (event.key === "ArrowRight") actions.next();
    if (event.key === "ArrowLeft") actions.prev();
  });
  window.stageCheck = {
    scenarios: () => STAGE.scenarios.length,
    frames: () => frames.length,
    show,
    choose,
  };
  /* terms.js (loaded after this file) provides lookUp, so the first step is drawn once the page has loaded */
  addEventListener("DOMContentLoaded", () => choose(0));
})();
