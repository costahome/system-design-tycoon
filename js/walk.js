/* The office: between steps your designer walks down the corridor of the
   Kicks & Co. office to the next room, with a thought on the way. A short
   animated beat (about two seconds) that turns "Next" into "go to the next
   meeting". Tap or press any key to skip. Game focus only; skipped when the
   device asks for reduced motion. */
(function () {
  const W_ = SDT.walk = {};
  const ROOMS = [
    { id: 'lobby', name: 'Lobby', icon: 'store' },
    { id: 'scope', name: 'Planning room', icon: 'chat' },
    { id: 'invest', name: 'Board room', icon: 'card' },
    { id: 'model', name: 'Whiteboard room', icon: 'grid' },
    { id: 'api', name: 'Design desk', icon: 'gear' },
    { id: 'build', name: 'Site office', icon: 'store' },
    { id: 'staff', name: 'Team room', icon: 'users' },
    { id: 'launch', name: 'War room', icon: 'bolt' },
    { id: 'report', name: 'Party room', icon: 'star' }
  ];
  const THOUGHTS = {
    scope: ['First meeting. Look smart.', 'Notebook? Check. Pencil? Check.', 'Ask before you build.'],
    invest: ['Investors. Stand up straight.', 'Promise less, keep more.', 'Do I need a tie for this?'],
    model: ['Markers... where are the markers?', 'Nouns first, fields later.', 'Whiteboard time!'],
    api: ['GET coffee. POST coffee.', 'One endpoint per need.', 'REST, unless there is a reason.'],
    build: ['Hard hat on!', 'Every box needs a reason.', 'Simple first. Then scale.'],
    staff: ['Be cool. Be a good boss.', 'More people is not always faster.', 'Who is on call?'],
    launch: ['Deep breaths...', 'It is fine. It is fine.', 'Here they come!'],
    report: ['Please be profit. Please be profit.', 'Whatever happens, we learned.', 'Cake? Was there cake?']
  };
  const GAP = 300;
  const doorX = i => 160 + i * GAP;
  const idx = id => Math.max(0, ROOMS.findIndex(r => r.id === id));

  function decor(x, k) {
    const kinds = [
      `<g><rect x="${x - 12}" y="196" width="24" height="34" rx="4" fill="#8d6e63"/><circle cx="${x}" cy="182" r="20" fill="#66bb6a"/><circle cx="${x - 12}" cy="190" r="12" fill="#43a047"/><circle cx="${x + 12}" cy="188" r="13" fill="#4caf50"/></g>`,
      `<g><rect x="${x - 16}" y="150" width="32" height="80" rx="5" fill="#eceff1" stroke="#b0bec5" stroke-width="2"/><rect x="${x - 10}" y="126" width="20" height="26" rx="8" fill="#81d4fa" opacity=".85"/><rect x="${x - 4}" y="176" width="8" height="6" fill="#90a4ae"/></g>`,
      `<g><rect x="${x - 18}" y="168" width="36" height="62" rx="5" fill="#5d4037"/><rect x="${x - 12}" y="176" width="24" height="16" rx="3" fill="#212121"/><circle cx="${x}" cy="206" r="5" fill="#ffcc80"/><text x="${x}" y="164" text-anchor="middle" font-size="14">☕</text></g>`,
      `<g><rect x="${x - 34}" y="70" width="68" height="44" rx="3" fill="#fff" stroke="var(--frame)" stroke-width="4"/><text x="${x}" y="98" text-anchor="middle" font-size="13" font-weight="800" fill="#e64a19">SHIP IT</text></g>`,
      `<g><circle cx="${x}" cy="92" r="20" fill="#fff" stroke="var(--frame)" stroke-width="4"/><line x1="${x}" y1="92" x2="${x}" y2="78" stroke="#333" stroke-width="3"/><line x1="${x}" y1="92" x2="${x + 10}" y2="96" stroke="#333" stroke-width="2"/></g>`
    ];
    return kinds[k % kinds.length];
  }
  function world(n) {
    const total = doorX(ROOMS.length - 1) + 400;
    let s = `<rect x="-400" y="0" width="${total + 400}" height="230" fill="var(--wall)"/><rect x="-400" y="222" width="${total + 400}" height="8" fill="var(--table-edge)"/>`;
    s += `<rect x="-400" y="230" width="${total + 400}" height="90" fill="var(--table)"/>`;
    for (let x = -400; x < total; x += 60) s += `<line x1="${x}" y1="230" x2="${x - 30}" y2="320" stroke="var(--table-edge)" stroke-width="2" opacity=".35"/>`;
    ROOMS.forEach((r, i) => {
      const x = doorX(i);
      s += `<g class="door" data-door="${r.id}">
        <rect x="${x - 46}" y="74" width="92" height="156" rx="4" fill="var(--frame)"/>
        <rect x="${x - 38}" y="82" width="76" height="148" fill="#fff8e1"/>
        <rect x="${x - 30}" y="150" width="60" height="24" rx="3" fill="var(--table)"/>
        <g class="panel-door" style="transform-origin:${x - 38}px 150px"><rect x="${x - 38}" y="82" width="76" height="148" fill="#a1887f"/><rect x="${x - 24}" y="96" width="48" height="40" rx="3" fill="#d7ccc8"/><circle cx="${x + 26}" cy="160" r="4" fill="#ffd54f"/></g>
        <rect x="${x - 62}" y="40" width="124" height="26" rx="13" fill="var(--panel)" stroke="var(--edge)" stroke-width="2"/>
        <text x="${x}" y="58" text-anchor="middle" font-size="13" font-weight="800" fill="var(--ink)">${SDT.esc(r.name)}</text></g>`;
      if (i < ROOMS.length - 1) s += decor(x + GAP / 2, i);
    });
    return s;
  }
  function walker() {
    return `<g class="feet"><ellipse class="foot l" cx="-7" cy="27" rx="7" ry="4" fill="#37474f"/><ellipse class="foot r" cx="7" cy="27" rx="7" ry="4" fill="#37474f"/></g>${SDT.drawCharacter('designer', 0, 0, 'happy')}`;
  }

  /* What your designer is chewing on at the door: facts from your own game
     so far, said in character. Never a verdict on a choice (no steering). */
  function musing(to) {
    const ui = SDT.ui, E = SDT.engine;
    if (!ui || !ui.S || !ui.L) return '';
    const L = ui.L, S = ui.S, out = [];
    const safe = f => { try { const t = f(); if (t) out.push(t); } catch (e) { /* skip */ } };
    const plan = (() => { try { return E.plan(L, S); } catch (e) { return null; } })();
    const feats = (() => { try { return E.scopeIds(L, S).length; } catch (e) { return 0; } })();
    const when = plan ? (plan.late > 0 ? `day ${Math.ceil(plan.launch)}, ${plan.late} past the deadline` : `day ${Math.ceil(plan.launch)}, ${L.days - Math.ceil(plan.launch)} before the deadline`) : '';
    if (to === 'scope') safe(() => `Clarifying questions first, then the functional requirements. ${SDT.money(L.cash)} in the bank and day ${L.days} to launch. Every feature I say yes to costs both.`);
    if (to === 'invest') {
      safe(() => `${feats} functional requirement${feats === 1 ? '' : 's'} above the line. Right now that lands us on ${when}.`);
      safe(() => { const a = (S.scope.asked || []).length; return a ? `I asked ${a} question${a === 1 ? '' : 's'} in there. The answers shape what I promise next.` : 'I didn\'t ask any questions in there. Hope I know enough about this business.'; });
      safe(() => 'The board wants numbers: how fast, how reliable, how big a drop. Every promise costs money to keep.');
    }
    if (to === 'model') {
      safe(() => { const f = E.forecast(L, S); return f ? `The board heard my promises. On paper that's ${SDT.money(f.profit)} for the season. Now the data has to hold up.` : ''; });
      safe(() => `${feats} feature${feats === 1 ? '' : 's'} need somewhere to keep their data. Nouns first; the details come later.`);
    }
    if (to === 'api') safe(() => { const n = E.ents(L, S).length; return `${n} entit${n === 1 ? 'y' : 'ies'} on the whiteboard. Now: how do the apps ask for them? One endpoint per need.`; });
    if (to === 'build') safe(() => { const n = (S.api.eps || []).length, st = (S.api.style || 'rest').toUpperCase(); return `${n} endpoint${n === 1 ? '' : 's'}, ${st}. Every component I put down should serve one of them.`; });
    if (to === 'staff') safe(() => `The design is drawn. With today's team we launch ${when}. Who do I need, and can we afford them?`);
    if (to === 'launch') safe(() => { const t = E.team(L, S); return `${t.size} engineer${t.size === 1 ? '' : 's'}${t.mgr ? ' and a manager' : ''}, launching ${when}. Whatever happens out there, the design decides it now.`; });
    if (to === 'report') safe(() => 'Launch is over. Time to count the money, and see which calls paid off.');
    return out.length ? SDT.pick(out) : '';
  }

  let skip = null;
  W_.busy = () => !!document.getElementById('walk');
  /* Hallway scenes: 'full' (walk, then a thought at the door), 'quick' (walk
     only) or 'off'. Set in Options. */
  W_.modeOf = () => SDT.config.walks || 'full';
  /* Walk from one step's room to another's. Resolves when done or skipped. */
  W_.play = function (from, to) {
    const mode = W_.modeOf();
    const on = mode !== 'off' && SDT.scenes && SDT.scenes.on() && !(SDT.world && SDT.world.replaces()) && !(SDT.ui && SDT.ui.testing && !SDT.ui.devIntro) && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!on || from === to) return Promise.resolve();
    const old = document.getElementById('walk'); if (old) old.remove();
    const n = window.innerWidth < 640, V = n ? 320 : 1000;
    const a = idx(from || 'lobby'), b = idx(to), x0 = doorX(a), x1 = doorX(b), dir = x1 >= x0 ? 1 : -1;
    const dist = Math.abs(x1 - x0), dur = Math.min(3400, 1400 + dist * 2.4);
    const name = SDT.designer().name, dest = ROOMS[b], thought = SDT.pick(THOUGHTS[to] || ['Onward!']), tw = Math.min(V - 16, thought.length * 7 + 28);
    const muse = mode === 'full' ? musing(to) : '';
    const hold = muse ? Math.max(2800, Math.min(6500, muse.length * 58)) : 0;
    const el = document.createElement('div');
    el.id = 'walk'; el.setAttribute('role', 'status');
    el.innerHTML = `<button type="button" class="btn small wk-skipbtn" data-wk="skip">Skip ›</button>
      <div class="wk-cap"><b>${SDT.esc(name)}</b> heads to the <b>${SDT.esc(dest.name)}</b></div>
      <svg viewBox="0 ${n ? 30 : 0} ${V} ${n ? 270 : 320}" class="wk-svg" aria-hidden="true">
        <g class="wk-world">${world(n)}
        <g class="wk-alex"><g class="wk-face" style="transform:scaleX(${dir})"><g class="wk-bob">${walker()}</g></g>
          <g class="wk-think"><rect x="${-tw / 2}" y="-112" width="${tw}" height="34" rx="16" fill="#fff" stroke="#e3d6bd"/><circle cx="-6" cy="-68" r="5" fill="#fff" stroke="#e3d6bd"/><circle cx="-2" cy="-56" r="3" fill="#fff" stroke="#e3d6bd"/><text x="0" y="-90" text-anchor="middle" font-size="13" font-weight="700" fill="#33302a">${SDT.esc(thought)}</text></g></g></g>
      </svg>
      <div class="wk-muse" aria-live="polite"></div>
      <div class="wk-skip">Tap anywhere or press any key to skip</div>`;
    document.body.appendChild(el);
    const worldG = el.querySelector('.wk-world'), alex = el.querySelector('.wk-alex'), think = el.querySelector('.wk-think'), face = el.querySelector('.wk-face'), mu = el.querySelector('.wk-muse');
    const cam = x => `translate(${V / 2 - x}px, 0px)`, pos = x => `translate(${x}px, 200px)`;
    worldG.style.transform = cam(x0); alex.style.transform = pos(x0);
    el.classList.add('walking');
    const anims = [], timers = [];
    const go = (node, kf, opt) => { const an = node.animate(kf, Object.assign({ fill: 'forwards' }, opt)); anims.push(an); return an; };
    const later = (f, ms) => timers.push(setTimeout(f, ms));
    return new Promise(res => {
      let done = false, steps = null;
      const finish = () => {
        if (done) return; done = true; clearInterval(steps); timers.forEach(clearTimeout);
        anims.forEach(an => { try { an.cancel(); } catch (e) { /* ignore */ } });
        document.removeEventListener('keydown', skip, true);
        el.classList.add('out'); setTimeout(() => el.remove(), 260); res();
      };
      skip = e => { if (e && e.type === 'keydown') { if (['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return; e.preventDefault(); e.stopPropagation(); } finish(); };
      el.addEventListener('click', skip);
      document.addEventListener('keydown', skip, true);
      let k = 0; steps = setInterval(() => { if (k++ % 2 === 0) SDT.sound.play('hop'); }, 300);
      go(worldG, [{ transform: cam(x0) }, { transform: cam(x1) }], { duration: dur, easing: 'ease-in-out' });
      go(alex, [{ transform: pos(x0) }, { transform: pos(x1) }], { duration: dur, easing: 'ease-in-out' });
      go(think, [{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(1)', offset: 0.12 }, { opacity: 1, transform: 'scale(1)' }], { duration: dur, delay: 150 });
      const enter = () => {
        if (done) return;
        const door = el.querySelector(`[data-door="${to}"] .panel-door`);
        SDT.sound.play('whoosh');
        mu.classList.remove('on');
        if (door) go(door, [{ transform: 'scaleX(1)' }, { transform: 'scaleX(.12)' }], { duration: 360, easing: 'ease-out' });
        go(alex, [{ transform: pos(x1), opacity: 1 }, { transform: `translate(${x1}px, 186px) scale(.82)`, opacity: 1, offset: 0.6 }, { transform: `translate(${x1}px, 176px) scale(.7)`, opacity: 0 }], { duration: 600, delay: 280, easing: 'ease-in' });
        later(finish, 960);
      };
      later(() => {
        if (done) return; clearInterval(steps); el.classList.remove('walking');
        if (!muse) { later(enter, 500); return; }
        /* At the door: turn to us, and think it over. */
        face.style.transform = 'scaleX(1)';
        go(think, [{ opacity: 1 }, { opacity: 0 }], { duration: 250 });
        mu.innerHTML = `<svg viewBox="-30 -46 60 76" class="wk-mface" aria-hidden="true">${SDT.drawCharacter('designer', 0, 0, 'idle')}</svg><div><b>${SDT.esc(name)} thinks</b><p>${SDT.esc(muse)}</p><i class="wk-bar" style="--t:${hold}ms"></i></div>`;
        mu.classList.add('on');
        later(enter, hold);
      }, dur);
    });
  };
})();
