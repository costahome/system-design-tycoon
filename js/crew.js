/* Animated crew: engineers on the city board.
   They wait by the office, walk to a building you place and build it, and
   run to buildings hit by launch-day incidents. Their state lives here, not in
   the DOM, so a board redraw puts everyone back where they were. */
(function () {
  const C = SDT.crew = {};
  const MAX = 10;
  const NS = 'http://www.w3.org/2000/svg';
  let people = [];         // { x, y, state: 'home'|'walk'|'work', mood, timer }
  let layer = null, theme = null, beam = false;

  function home(i) {
    const o = theme.center(-0.95, SDT.board.ROWS - 0.55);
    return { x: o.x + (i % 4) * 15 + 6, y: o.y - Math.floor(i / 4) * 13 };
  }
  function spot(c, r, k) {
    const d = SDT.board.disp(c, r), p = theme.center(d.c, d.r);
    const ring = [[-22, 12], [22, 12], [0, 20], [-30, 0], [30, 0], [0, -4]];
    const [dx, dy] = ring[k % ring.length];
    return { x: p.x + dx, y: p.y + dy };
  }
  function markup(i) {
    const p = people[i];
    const tool = p.state === 'work' ? `<g class="tool"><path d="M10 -30 l3 -6 l3 6 l6 3 l-6 3 l-3 6 l-3 -6 l-6 -3z" fill="#ffcf4a"/></g>` : '';
    return `<g class="bob"><g transform="scale(.5)">${SDT.drawCharacter('eng' + (i % 4), 0, 0, p.mood || 'idle')}</g>${tool}</g>`;
  }
  function apply(i, snap) {
    if (!layer) return;
    const p = people[i];
    const g = layer.querySelector(`[data-i="${i}"]`);
    if (!g) return;
    if (snap) g.classList.add('snap');
    g.style.transform = `translate(${p.x}px, ${p.y}px)`;
    g.setAttribute('class', `mover ${p.state} ${p.fast ? 'fast' : ''} ${snap ? 'snap' : ''}`);
    g.innerHTML = markup(i);
    if (snap) requestAnimationFrame(() => g.classList.remove('snap'));
  }

  /* Attach the crew layer to a board container. count = people to show. */
  C.attach = function (el, view, count) {
    if (SDT.isPrep && SDT.isPrep()) { C.reset(); theme = null; return; }   // Interview prep: no crew on the map
    theme = SDT.board.theme(view);
    const stack = el.querySelector('.board-stack');
    if (!stack) return;
    layer = stack.querySelector('svg.crew-layer');
    if (!layer) {
      layer = document.createElementNS(NS, 'svg');
      layer.setAttribute('class', 'crew-layer');
      layer.setAttribute('aria-hidden', 'true');
      stack.appendChild(layer);
    }
    layer.setAttribute('viewBox', SDT.board.vbStr(theme));
    /* The system circuit has no office on the map: engineers beam in to build or fix a part, then leave. */
    beam = !!theme.pods; layer.classList.toggle('beam', beam);
    const n = Math.min(MAX, Math.max(0, count));
    while (people.length < n) { const h = { state: 'home', mood: 'idle' }; people.push(h); Object.assign(h, home(people.length - 1)); }
    if (people.length > n) { people.slice(n).forEach(p => clearTimeout(p.timer)); people = people.slice(0, n); }
    people.forEach((p, i) => { if (p.state === 'home') Object.assign(p, home(i)); else if (p.target) Object.assign(p, spot(p.target.c, p.target.r, p.target.k)); });
    const o = theme.center(-0.95, SDT.board.ROWS - 0.55);
    const hq = theme.dark
      ? `<g class="hq" role="button" aria-label="Your team"><rect x="${o.x - 8}" y="${o.y - 34}" width="76" height="52" rx="10" fill="none" stroke="#5c7aa6" stroke-dasharray="4 4"/><text x="${o.x + 30}" y="${o.y + 30}" text-anchor="middle" font-size="10" font-weight="800" fill="#8ea7c7">YOUR TEAM ⓘ</text></g>`
      : `<g class="hq" role="button" aria-label="Your team"><ellipse cx="${o.x + 28}" cy="${o.y + 6}" rx="44" ry="15" fill="#c8a06e" opacity=".85"/><rect x="${o.x + 1}" y="${o.y + 14}" width="56" height="12" rx="3" fill="#fff" stroke="#a57c4b"/><text x="${o.x + 29}" y="${o.y + 23.5}" text-anchor="middle" font-size="8" font-weight="800" fill="#6d4c41">YOUR TEAM ⓘ</text></g>`;
    layer.innerHTML = (beam ? '' : hq) + people.map((p, i) => `<g class="mover ${p.state}" data-i="${i}" style="transform:translate(${p.x}px, ${p.y}px)">${markup(i)}</g>`).join('');
  };

  /* Send idle people to buildings. targets: [{c, r}]; opts: { n, work, mood, fast } */
  C.send = function (targets, opts) {
    opts = opts || {};
    if (!theme || !targets.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const idle = people.map((p, i) => i).filter(i => people[i].state === 'home');
    const n = Math.min(opts.n || 2, idle.length);
    for (let k = 0; k < n; k++) {
      const i = idle[k], p = people[i], t = targets[k % targets.length];
      clearTimeout(p.timer);
      p.target = { c: t.c, r: t.r, k };
      Object.assign(p, spot(t.c, t.r, k), { state: beam ? 'beamin' : 'walk', fast: !!opts.fast, mood: opts.mood || 'idle' });
      if (beam) { const g = layer.querySelector(`[data-i="${i}"]`); if (g) { g.classList.add('snap'); g.style.transform = `translate(${p.x}px, ${p.y}px)`; } }
      apply(i);
      if (beam && k === 0) site(t, opts);
      const walk = beam ? 380 : opts.fast ? 450 : 850;
      p.timer = setTimeout(() => {
        p.state = 'work'; p.mood = opts.workMood || p.mood; apply(i);
        p.timer = setTimeout(() => {
          if (beam) { p.state = 'beamout'; p.mood = opts.doneMood || 'happy'; apply(i); p.timer = setTimeout(() => { p.target = null; Object.assign(p, home(i)); p.state = 'home'; p.mood = 'idle'; apply(i); }, 450); return; }
          p.state = 'walk'; p.fast = false; p.mood = opts.doneMood || 'happy'; p.target = null;
          Object.assign(p, home(i)); apply(i);
          p.timer = setTimeout(() => { p.state = 'home'; p.mood = 'idle'; apply(i); }, 900);
        }, opts.work || 1400);
      }, walk + k * 60);
    }
  };
  /* Where they work: a beam of light, a ring that fills while they build (or fix), and a label. */
  function site(t, opts) {
    if (!layer) return;
    const d = SDT.board.disp(t.c, t.r), p = theme.center(d.c, d.r), ms = (opts.work || 1400) + 380, fix = !!opts.fast;
    const g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'site' + (fix ? ' fix' : ''));
    g.innerHTML = `<rect class="beamcol" x="${p.x - 20}" y="${p.y - 140}" width="40" height="150" rx="20"/><circle class="ring0" cx="${p.x}" cy="${p.y - 64}" r="13"/><circle class="ring" style="--ms:${ms}ms" cx="${p.x}" cy="${p.y - 64}" r="13" transform="rotate(-90 ${p.x} ${p.y - 64})"/><text x="${p.x}" y="${p.y - 82}" text-anchor="middle">${fix ? 'Fixing…' : 'Building…'}</text>`;
    layer.appendChild(g); setTimeout(() => g.remove(), ms + 300);
  }
  /* Change the mood of people still working (an incident turned out well or badly). */
  C.mood = function (mood, extra) {
    people.forEach((p, i) => { if (p.state === 'work' || p.state === 'walk') { p.mood = mood; apply(i); } });
  };
  C.cheer = function () {
    if (!layer) return;
    people.forEach((p, i) => { p.mood = 'happy'; apply(i); const g = layer.querySelector(`[data-i="${i}"]`); if (g) { g.classList.add('cheer'); g.style.setProperty('--d', (i * 0.07) + 's'); } });
    setTimeout(() => people.forEach((p, i) => { if (p.state === 'home') { p.mood = 'idle'; apply(i); } }), 1800);
  };
  C.reset = function () { people.forEach(p => clearTimeout(p.timer)); people = []; layer = null; };
})();
