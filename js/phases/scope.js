/* Phase 1: the pitch meeting. Stakeholders pitch feature cards; you ship or bin them. */
(function () {
  const E = SDT.engine;
  let W = 960;
  let moods = {}, bubble = null, dealt = false, hand = false, handT = null;

  /* Redraw the meeting picture wherever it is: in the page, or in the room column. */
  function refreshStage(root, ui) {
    if (SDT.layout && (SDT.layout.docked() || SDT.layout.phone())) { if (SDT.scenes) SDT.scenes.render(ui); return; }
    const w = root.querySelector('.stage-wrap'); if (w) w.innerHTML = stageSvg(ui);
  }
  SDT.scopeStage = ui => stageSvg(ui);
  function stageSvg(ui) {
    const L = ui.L;
    const roles = L.stakeholders;
    const narrow = window.innerWidth < 640 || (SDT.layout && ['left', 'right'].includes(SDT.layout.mode()));
    W = narrow ? 520 : 960;
    const left = narrow ? 110 : 200, gap = (W - left - (narrow ? 10 : 120)) / roles.length;
    let s = `<svg class="meeting" viewBox="0 0 ${W} 190" role="img" aria-label="Stakeholders proposing functional requirements">`;
    s += `<rect x="0" y="0" width="${W}" height="190" fill="var(--wall)"/>`;
    if (SDT.scenes && SDT.scenes.decor) s += SDT.scenes.decor(narrow ? W : 740);
    if (!narrow) s += `<rect x="760" y="18" width="170" height="70" rx="6" fill="var(--sky)" stroke="var(--frame)" stroke-width="6"/><line x1="845" y1="18" x2="845" y2="88" stroke="var(--frame)" stroke-width="4"/>`;
    if (!narrow) s += `<g opacity=".9"><rect x="775" y="58" width="14" height="30" fill="#90a4ae"/><rect x="792" y="46" width="18" height="42" fill="#b0bec5"/><rect x="860" y="52" width="16" height="36" fill="#90a4ae"/><rect x="880" y="40" width="22" height="48" fill="#b0bec5"/></g>`;
    const alex = SDT.scenes && SDT.scenes.on();
    if (alex) {
      /* The agenda: questions first, then the pitches. */
      const S = ui.S, part = partOf(S) === 'pitches' ? 2 : 1, bx = narrow ? 8 : 40, bw = narrow ? 96 : 130;
      s += `<rect x="${bx}" y="14" width="${bw}" height="70" rx="4" fill="#fff" stroke="var(--frame)" stroke-width="3"/><text x="${bx + 8}" y="30" font-size="11" font-weight="800" fill="#5d4037">AGENDA</text>
        <text x="${bx + 8}" y="50" font-size="${narrow ? 11 : 12}" font-weight="${part === 1 ? 800 : 600}" fill="${part === 1 ? '#e64a19' : '#8d6e63'}">${part > 1 ? '✓' : '›'} 1 Clarify</text>
        <text x="${bx + 8}" y="70" font-size="${narrow ? 11 : 12}" font-weight="${part === 2 ? 800 : 600}" fill="${part === 2 ? '#e64a19' : '#8d6e63'}">${part === 2 ? '›' : ' '} 2 Functional reqs</text>`;
    } else s += `<rect x="${narrow ? 10 : 40}" y="26" width="${narrow ? 90 : 120}" height="54" rx="4" fill="#fff" stroke="var(--frame)" stroke-width="3"/><polyline points="${narrow ? '20,70 42,58 62,64 88,38' : '52,70 80,58 102,64 140,38'}" fill="none" stroke="#ff6b57" stroke-width="3"/><circle cx="${narrow ? 88 : 140}" cy="38" r="4" fill="#ff6b57"/>`;
    const seats = (alex ? ['designer'] : []).concat(roles);
    const l2 = alex && !narrow ? 250 : left, g2 = (W - l2 - (narrow ? 10 : 120)) / seats.length;
    const chars = [{ role: 'ceo', x: narrow ? 55 : 90 }].concat(seats.map((r, i) => ({ role: r, x: l2 + g2 * i + g2 / 2 })));
    if (alex) chars[0].x = narrow ? 56 : 205;
    chars.forEach((c, i) => {
      const mood = moods[c.role] || (c.role === 'marketing' ? 'greedy' : (c.role === 'ceo' && over(ui) ? 'sweat' : 'idle'));
      s += `<g class="seat ${c.role === 'designer' ? 'alex' : ''}" data-role="${c.role}" style="--d:${i * 0.08}s">${SDT.drawCharacter(c.role, c.x, 124, mood, { hand: c.role === 'designer' && hand })}</g>`;
    });
    s += `<rect x="0" y="150" width="${W}" height="40" fill="var(--table)"/><rect x="0" y="150" width="${W}" height="6" fill="var(--table-edge)"/>`;
    if (alex) { const a = chars.find(c => c.role === 'designer'); const nm = SDT.designer().name, w = nm.length * 6.6 + 16; s += `<g><rect x="${a.x - w / 2}" y="158" width="${w}" height="18" rx="9" fill="var(--panel)" stroke="var(--edge)"/><text x="${a.x}" y="171" text-anchor="middle" font-size="11" font-weight="800" fill="var(--ink)">${SDT.esc(nm)}</text></g>`; }
    if (bubble) {
      const c = chars.find(x => x.role === bubble.role);
      if (c) {
        const w = Math.min(260, bubble.text.length * 6.6 + 28), bx = Math.max(8, Math.min(W - 8 - w, c.x - w / 2));
        s += `<g class="sbubble"><rect x="${bx}" y="4" width="${w}" height="34" rx="14" fill="#fff" stroke="#e3d6bd"/><polygon points="${c.x - 6},37 ${c.x + 6},37 ${c.x},50" fill="#fff"/><text x="${bx + w / 2}" y="26" text-anchor="middle" font-size="13" font-weight="700" fill="#33302a">${SDT.esc(bubble.text)}</text></g>`;
      }
    }
    return s + '</svg>';
  }
  const over = ui => Math.ceil(E.plan(ui.L, ui.S).launch) > ui.L.days;

  /* Effort tiers by days to launch: stripe, icon tile, icon ink, name. */
  const EFFORT = [['#3cbf7f', '#d3f3e2', '#14532d', 'Small'], ['#4a90e2', '#d8e9ff', '#0b3d75', 'Medium'], ['#f2a93b', '#ffeccc', '#7a4a00', 'Large'], ['#e0628f', '#ffdbe8', '#7f1d45', 'Huge']];
  const effortOf = d => d <= 3 ? 0 : d <= 6 ? 1 : d <= 10 ? 2 : 3;
  const effortKey = () => `<span class="effkey">Colour = build effort: ${EFFORT.map((p, i) => `<span class="fc-eff e${i}">${p[3]}</span>`).join(' ')} <small>(up to 3, 6, 10 days, and more)</small></span>`;
  /* One tap for the whole set: everything undecided, or everything on one side, moves to the other. Free and undoable, like single moves. */
  const bulkBar = (tray, road, bin) => `<div class="bulkbar" role="group" aria-label="Move many at once">${tray ? `<button type="button" class="btn small" data-bulk="tray:road">${SDT.icon('check', 14)} All ${tray} undecided above the line</button><button type="button" class="btn small" data-bulk="tray:bin">${SDT.icon('x', 14)} All ${tray} undecided below the line</button>` : ''}${road ? `<button type="button" class="btn small ghost" data-bulk="road:bin">Move all ${road} below the line</button>` : ''}${bin ? `<button type="button" class="btn small ghost" data-bulk="bin:road">Move all ${bin} above the line</button>` : ''}</div>`;
  const PAL = [['#f07a5f', '#ffe0d6', '#8a2b17'], ['#f2a93b', '#ffeccc', '#7a4a00'], ['#3cbf7f', '#d3f3e2', '#14532d'], ['#4a90e2', '#d8e9ff', '#0b3d75'], ['#8b6fe0', '#e8e0ff', '#3f2a86'], ['#e0628f', '#ffdbe8', '#7f1d45'], ['#2aa7a7', '#d0f0f0', '#0f4c4c'], ['#8cc43c', '#e6f5cc', '#3b5a0e']];
  function card(ui, f, where, i) {
    const owner = SDT.charDef(f.by) || {};
    const ff = E.feature(ui.L, ui.S, f.id);
    /* Every card looks the same: nothing about its look hints whether it belongs above the line. */
    const sparkle = '';
    const fc = E.featureCost(ui.L, ui.S, f.id);
    const tip = `${where === 'road' ? 'Shipping this costs' : 'Shipping this would cost'}: ${fc.days} days to launch (${ff.days} of feature work, the rest is the entities, API and buildings it brings) , which adds ${SDT.money(fc.salary)} to payroll at launch. Cash: ${SDT.money(fc.build)} in buildings${fc.monthly ? ` and ${SDT.money(fc.monthly)}/month to run them` : ''}.`;
    /* The colour means build effort: the days it adds to launch, the same number as its cost coin. */
    const ei = effortOf(fc.days), pal = EFFORT[ei];
    return `<div class="fcard in-${where}${sparkle}${ff.notNeeded ? ' notneeded' : ''}" data-f="${f.id}" style="--c:${pal[0]};--ci:${pal[1]};--ck:${pal[2]};--i:${i}" tabindex="0">
      <div class="fc-top"><span class="fc-ico">${SDT.icon(f.icon, 20)}</span>${f.implies ? `<button type="button" class="fc-info" data-info="${f.id}" aria-label="Design impact of ${SDT.esc(f.title)}">${SDT.icon('search', 13)} Impact</button>` : ''}</div>
      <div class="fc-title">${SDT.esc(f.title)}</div>${SDT.castOn() ? `<div class="fc-by">Asked by ${SDT.esc(SDT.charName ? SDT.charName(f.by) : (owner.name || f.by))}${SDT.charRole && SDT.charRole(f.by) ? ` · ${SDT.esc(SDT.charRole(f.by))}` : ''}</div>` : ''}${f.fr ? `<div class="fc-fr" title="How you would write it in an interview">Users should be able to ${SDT.esc(f.fr)}</div>` : ''}
      <div class="fc-cost" title="${SDT.esc(tip)}"><span class="fc-eff e${ei}">${pal[3]} effort</span><span class="coin">+${fc.days}d</span>${fc.build ? `<span class="coin cash">${SDT.money(fc.build)}</span>` : ''}</div>
      ${ff.notNeeded ? '<div class="stamp">Not needed</div>' : ''}${ff.needed ? `<div class="fc-need">${SDT.icon('check', 12)} Needed at launch</div>` : ''}
      ${assumption(ui, f.id) ? `<div class="fc-assume" title="Your team is planning around a guess. A question could settle it.">? ${SDT.esc(assumption(ui, f.id))}</div>` : ''}
      ${where === 'tray' ? `<div class="fc-btns"><button type="button" class="mini ship" data-ship="${f.id}" aria-label="Above the line: ${SDT.esc(f.title)}">${SDT.icon('check', 16)} Above the line</button><button type="button" class="mini bin" data-bin="${f.id}" aria-label="Below the line: ${SDT.esc(f.title)}">${SDT.icon('x', 16)} Below the line</button></div>` : `<button type="button" class="mini undo" data-undo="${f.id}" aria-label="Return ${SDT.esc(f.title)} to the table">Undo</button>`}
    </div>`;
  }

  /* An unasked question that would change this card: the team plans around a guess. */
  function assumption(ui, fid) {
    const qs = E.questions(ui.L, ui.S).filter(x => E.qPhase(x) === 'scope' && !E.asked(ui.S, x.id));
    const q = qs.find(x => x.ifNot && x.effect.days && x.effect.days[fid] != null);
    if (q) return q.ifNot;
    const w = qs.find(x => x.world && ((x.effect.needed || []).concat(x.effect.notNeeded || [])).includes(fid));
    return w ? 'Needed at launch? Varies by game: ask' : '';
  }
  function questions(ui) {
    const L = ui.L, S = ui.S, qs = E.questions(L, S).filter(q => E.qPhase(q) === 'scope');
    return `<section class="questions in-meeting"><h2>Raise your hand <small>before you decide the functional requirements${SDT.isPrep() ? '' : ` · each question costs ${SDT.costWord(L.questionDays)}`}</small></h2>
      <p class="fine">Some answers change from game to game, and they decide what launch needs. Others only burn time. Skipping one is a guess.</p>
      <div class="qlist">${qs.map(q => qchip(q, E.asked(S, q.id))).join('')}</div></section>`;
  }
  function qchip(q, asked) {
    const meh = asked && !E.qUseful(q);
    return `<button type="button" class="qchip ${asked ? 'asked' : ''} ${meh ? 'meh' : ''}" data-q="${q.id}" ${asked ? 'disabled' : ''}><span class="qq">${SDT.esc(q.q)}</span>${asked ? '' : `<span class="cost">+${(SDT.ui && SDT.ui.L ? SDT.ui.L.questionDays : 1)}d</span>`}${asked ? `<span class="qa">${SDT.esc(q.a)}</span>${E.qUseful(q) ? `<span class="qgain">${SDT.icon('check', 12)} ${SDT.esc(q.gain || 'Noted.')}</span>` : `<span class="qgain meh">No change to the design</span>`}` : ''}</button>`;
  }
  SDT.qchip = qchip;

  function roadmapBar(ui) {
    const L = ui.L, S = ui.S;
    const feat = E.scopeIds(L, S).reduce((t, id) => t + E.feature(L, S, id).days, 0);
    const rest = 26;
    const max = L.days * 1.4;
    const fw = feat / max * 100, rw = rest / max * 100, flag = L.days / max * 100;
    const bad = feat + rest + S.scope.asked.length * L.questionDays > L.days;
    return `<div class="rbar ${bad ? 'bad' : ''}"><i class="seg f" style="width:${fw}%"></i><i class="seg r" style="width:${rw}%"></i><span class="flag" style="left:${flag}%">${SDT.icon('check', 12)} Launch</span></div>
      <div class="rlegend"><span><i class="sw f"></i>Features ${feat}d</span><span><i class="sw r"></i>Everything else, about ${rest}d</span>${bad ? `<b class="warn">Over by ${Math.ceil(feat + rest + S.scope.asked.length * L.questionDays - L.days)}d</b>` : ''}</div>`;
  }

  /* The pitch memo sits at the top of Scope, full size. Once it scrolls away a
     slim bar takes its place under the header; tap it to drop the memo down. */
  let miniOpen = false, memoObs = null;
  function memo(ui, tray, road, bin, miniOnly) {
    const L = ui.L, S = ui.S, el = document.getElementById('pitch');
    if (!el) return;
    const best = SDT.store.load('best:' + L.id, null), ph = matchMedia('(max-width: 700px)').matches;  /* phones: facts and answers fold, so the memo stays short */
    const face = (w, h) => `<svg viewBox="-30 -46 60 76" width="${w}" height="${h}" aria-hidden="true">${SDT.drawCharacter(SDT.isPrep() ? 'interviewer' : 'ceo', 0, 0, SDT.isPrep() ? 'idle' : tray.length ? 'sweat' : 'happy')}</svg>`;
    const cast = SDT.castOn() || SDT.isPrep(), inPitches = partOf(S) !== 'questions';
    const todo = !cast && !inPitches ? '' : `<span class="pb-todo ${tray.length ? '' : 'done'}">${SDT.icon('check', 14)} ${tray.length ? `Ship or bin each card · <b>${tray.length}</b> left` : `All requirements decided: ${road.length} above the line, ${bin.length} below`}</span>`;
    const goals = `<span class="pb-goals" ${SDT.config.focus === 'coach' ? 'hidden' : ''}>Goals in ${L.season / 30} months: ${L.stars.map((t, i) => `<span class="gchip"><b>${'★'.repeat(i + 1)}</b> ${SDT.money(t)}</span>`).join('')}${best != null ? `<span class="gchip best">Best ${SDT.money(best)}</span>` : ''}</span>`;
    const body = `<div class="memo-k"><b>${SDT.isPrep() ? 'The problem' : cast ? 'From the CEO' : 'The brief'}</b>${cast ? `<button type="button" class="memo-replay" data-brief="1">${SDT.icon(SDT.isPrep() ? 'search' : 'sound', 14)} ${SDT.isPrep() ? 'How this works' : 'Replay briefing'}</button>` : ''}</div>
        <p class="memo-text">${SDT.esc(SDT.isPrep() ? SDT.prepSeed(L) : SDT.briefing.fill(L, L.seed))}</p>
        ${ph || !cast ? `<details class="memo-more"><summary>${SDT.icon('clipboard', 14)} The facts · ${(L.facts || []).length}${cast ? '' : ` · budget ${SDT.money(L.cash || S.cash || 0)} · goals ${L.stars.map(t => SDT.money(t)).join(' / ')}`}</summary>` : ''}<div class="memo-facts">${(L.facts || []).filter(f => !f.staff || ui.teamAt()).filter(f => !SDT.isPrep() || !/\{(days|cash|team)\}|revenue|pay per/i.test(f.text)).map(f => `<span class="mfact">${SDT.icon(f.icon, 14)} ${SDT.esc(SDT.briefing.fill(L, f.text))}</span>`).join('')}${Object.keys(L.world || {}).map(k => { const o = E.worldOpt(L, S, k); return o && o.note ? `<span class="mfact alarm">${SDT.icon('bolt', 14)} ${SDT.esc(o.note)}</span>` : ''; }).join('')}</div>${!cast ? goals.replace('class="pb-goals"', 'class="pb-goals infacts"') : ''}${ph || !cast ? '</details>' : ''}
        ${(() => { const qs = E.questions(L, S).filter(q => E.asked(S, q.id)); return qs.length ? `<details class="memo-asked" ${qs.length <= 3 && !ph ? 'open' : ''}><summary>${SDT.icon('person', 14)} What you asked · ${qs.length}</summary><ul>${qs.map(q => `<li data-askq="${q.id}" class="${E.qUseful(q) ? '' : 'meh'}"><b>${SDT.esc(q.q)}</b> ${SDT.esc(q.a)}${E.qUseful(q) && q.gain ? ` <span class="qgain">${SDT.icon('check', 12)} ${SDT.esc(q.gain)}</span>` : ''}</li>`).join('')}</ul></details>` : ''; })()}
        ${todo || cast ? `<div class="pb-row">${todo}${cast ? goals : ''}</div>` : ''}`;
    const wasMini = el.querySelector('.pitch-mini.on');
    el.classList.toggle('mini-only', !!miniOnly);
    el.innerHTML = `${miniOnly ? '' : '<div class="pitchbar memo" id="memo-full">'}${miniOnly ? '' : `${cast ? `<div class="memo-face">${face(64, 82)}</div>` : ''}<div class="memo-body">${body}</div></div>`}
      <div class="pitch-mini ${wasMini || miniOnly ? 'on' : ''} ${miniOnly ? 'stay' : ''} ${miniOpen ? 'open' : ''}">
        <button type="button" class="pm-bar" aria-expanded="${miniOpen}" aria-label="Show the brief">${cast ? face(26, 32) : ''}<span class="pm-text">${SDT.esc(SDT.isPrep() ? SDT.prepSeed(L) : SDT.briefing.fill(L, L.seed))}</span><span class="pm-left">${miniOnly ? '' : tray.length ? `<b>${tray.length}</b> left` : SDT.icon('check', 14)}</span><span class="pm-chev">${miniOpen ? '▴' : '▾'}</span></button>
        <div class="pm-sheet memo"><div class="memo-body">${body}</div></div>
      </div>`;
    el.querySelectorAll('[data-brief]').forEach(b => { b.onclick = () => { SDT.sound.play('click'); if (SDT.isPrep()) SDT.ui.prepIntro(); else SDT.briefing.show(L); }; });
    const mini = el.querySelector('.pitch-mini');
    mini.querySelector('.pm-bar').onclick = () => {
      miniOpen = !miniOpen; SDT.sound.play('click');
      mini.classList.toggle('open', miniOpen);
      mini.querySelector('.pm-bar').setAttribute('aria-expanded', miniOpen);
      mini.querySelector('.pm-chev').textContent = miniOpen ? '▴' : '▾';
    };
    if (memoObs) memoObs.disconnect();
    if (!miniOnly && 'IntersectionObserver' in window) {
      const hud = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--hud-h')) || 64;
      memoObs = new IntersectionObserver(([en]) => {
        const gone = !en.isIntersecting && en.boundingClientRect.top < hud;
        mini.classList.toggle('on', gone);
        if (!gone && miniOpen) { miniOpen = false; mini.classList.remove('open'); }
      }, { rootMargin: `-${hud}px 0px 0px 0px` });
      memoObs.observe(el.querySelector('#memo-full'));
    }
  }

  /* Later phases keep the slim pitch bar so the brief is one tap away. */
  SDT.pitchMini = ui => {
    const L = ui.L, S = ui.S;
    miniOpen = false;
    memo(ui, [], E.dealt(L, S).filter(f => S.scope.placed[f.id] === 'road'), E.dealt(L, S).filter(f => S.scope.placed[f.id] === 'bin'), true);
  };

  /* Game focus: the scope step is a meeting, not a form. Part 1, your designer
     raises a hand to ask questions; part 2, each stakeholder stands up and
     pitches one card at a time. "See all" opens the old table of cards. */
  /* Clarifying questions always run as their own part; the all-at-once view of the
     requirements opens only once Part 2 has begun. */
  const story = ui => SDT.scenes && SDT.scenes.on() && partOf(ui.S) === 'questions';
  const partOf = S => S.scope.part || (Object.keys(S.scope.placed).length ? 'pitches' : 'questions');
  const queue = (L, S) => { const later = S.scope.later || []; const t = E.dealt(L, S).filter(f => !S.scope.placed[f.id]); return t.filter(f => !later.includes(f.id)).concat(t.filter(f => later.includes(f.id))); };
  const who = r => SDT.charName(r);
  /* The agreement slide at the end of the meeting: the roadmap, its days and
     its cost, and how the room takes it (facts only). */
  function roadmapSlide(ui) {
    const L = ui.L, S = ui.S, ids = E.scopeIds(L, S), p = E.plan(L, S);
    const rows = ids.map(id => L.features.find(f => f.id === id)).map(f => `<div class="srow"><span>${SDT.esc(f.title)}</span><span>${SDT.esc(who(f.by))}</span><b>${f.days}d</b></div>`).join('');
    const reactions = [];
    if (!ids.length) reactions.push({ who: 'ceo', text: 'Nothing above the line means nothing to sell.' });
    else if (p.late > 0) reactions.push({ who: 'ceo', text: `With today's team that lands on day ${Math.ceil(p.launch)}, ${p.late} past the deadline. Staffing comes later.` });
    else reactions.push({ who: 'ceo', text: `With today's team that lands on day ${Math.ceil(p.launch)}, ${L.days - Math.ceil(p.launch)} before the deadline.` });
    reactions.push({ who: 'designer', text: 'In an interview I would say the top 3 out loud and put the rest below the line.' });
    return { kicker: 'Slide · functional requirements', title: `${ids.length} functional requirement${ids.length === 1 ? '' : 's'} above the line`, body: `${rows}<div class="stot"><span>Launch about day ${Math.ceil(p.launch)}</span><span>Deadline day ${L.days}</span></div>`, reactions };
  }
  /* Clarifying questions stay where they are: asking one opens its answer in
     place, so nothing jumps. Shared with the non-functional step. */
  SDT.qList = (ui, qs, isAsked, whoOf) => `<div class="dlg-opts">${qs.map(q => isAsked(q.id)
    ? `<div class="opt asked" data-qid="${q.id}"><span class="oh">✋</span><span class="oq">${SDT.esc(q.q)}<span class="qans">${SDT.castOn() ? `<b>${SDT.esc(whoOf(q.who || 'ceo'))}:</b> ` : ''}${SDT.esc(q.a)} <span class="qgain ${E.qUseful(q) ? '' : 'meh'}">${E.qUseful(q) ? SDT.icon('check', 12) + ' ' + SDT.esc(q.gain || 'Noted.') : 'No change to the design'}</span></span></span></div>`
    : `<button type="button" class="opt" data-q="${q.id}" data-qid="${q.id}"><span class="oh">✋</span><span class="oq">${SDT.esc(q.q)}</span><span class="cost">+${ui.L.questionDays}d</span></button>`).join('')}</div>`;
  function storyBox(ui) {
    const L = ui.L, S = ui.S, nm = SDT.designer().name, qd = L.questionDays;
    const qs = E.questions(L, S).filter(q => E.qPhase(q) === 'scope'), left = qs.filter(q => !E.asked(S, q.id));
    if (partOf(S) === 'questions') {
      return `<div class="dlg"><div class="dlg-h"><b>Part 1 · Clarifying questions</b><small>${SDT.castOn() || SDT.isPrep() ? `${SDT.esc(nm)} can raise a hand before the requirements` : 'Ask before you decide the requirements'}${SDT.isPrep() ? '' : ` · ${SDT.costWord(qd)} each`}</small></div>
        <p class="dlg-hint">Some answers change what launch needs, and they differ every game. Others only burn time.</p>
        ${SDT.qList(ui, qs, id => E.asked(S, id), who)}
        <div class="dlg-foot"><button type="button" class="lnk" data-part="pitches" hidden>Define functional requirements</button><span class="fine">Done asking? <b>Next</b> moves the meeting on to the functional requirements.</span></div></div>`;
    }
    return '';
  }

  function draw(root, ui, first) {
    const L = ui.L, S = ui.S;
    const tray = E.dealt(L, S).filter(f => !S.scope.placed[f.id]);
    if (!story(ui)) { const nb = document.querySelector('[data-act="next"]'); if (nb) { nb.innerHTML = 'Next <kbd>Enter</kbd>'; nb.classList.remove('soft'); } }
    if (story(ui)) {
      const road = E.dealt(L, S).filter(f => S.scope.placed[f.id] === 'road'), bin = E.dealt(L, S).filter(f => S.scope.placed[f.id] === 'bin');
      memo(ui, tray, road, bin);
      const cur = partOf(S) === 'pitches' && queue(L, S)[0];
      if (cur && (!bubble || bubble.id !== cur.id) && !hand) bubble = { role: cur.by, text: cur.says, id: cur.id };
      const dk = SDT.layout && (SDT.layout.docked() || SDT.layout.phone());
      /* The roadmap and bin only appear once a pitch has landed in one: empty boxes waste space, most of all on phones. */
      root.innerHTML = `<section class="panel meeting-panel story">${dk ? '' : `<div class="stage-wrap">${stageSvg(ui)}</div>`}${storyBox(ui)}${partOf(S) === 'pitches' ? `<p class="cost-key">${effortKey()}</p>${bulkBar(queue(L, S).length, road.length, bin.length)}` : ''}</section>
        ${road.length || bin.length ? `<div class="two">
          <section class="panel zone road-zone"><h2>${SDT.icon('check', 18)} Functional requirements <small>above the line · ${road.length}</small></h2><div class="zone-cards">${road.map(f => card(ui, f, 'road')).join('') || '<div class="empty">Requirements above the line land here</div>'}</div></section>
          <section class="panel zone bin-zone"><h2>${SDT.icon('x', 18)} Below the line <small>out of scope · ${bin.length}</small></h2><div class="zone-cards">${bin.map(f => card(ui, f, 'bin')).join('') || '<div class="empty">Out-of-scope requirements land here</div>'}</div></section>
        </div>` : ''}`;
      if (SDT.layout) SDT.layout.slide(partOf(S) === 'pitches' && !queue(L, S).length ? roadmapSlide(ui) : null);
      if (SDT.layout && SDT.layout.docked() && SDT.scenes) SDT.scenes.render(ui);
      if (cur) { const seat = document.querySelector(`.seat[data-role="${cur.by}"]`); if (seat) seat.classList.add('hop'); }
      const nb = document.querySelector('[data-act="next"]');
      if (nb) { const q = queue(L, S).length; nb.innerHTML = `${partOf(S) === 'questions' ? 'Define functional requirements ›' : q ? `Leave (${q} undecided)` : SDT.castOn() ? 'Present ›' : `Next: ${ui.phases()[ui.S.phase + 1] === 'invest' ? 'Non-functional' : 'Core entities'} ›`} <kbd>Enter</kbd>`; nb.classList.toggle('soft', partOf(S) === 'pitches' && q > 0); }
      return;
    }
    const road = E.dealt(L, S).filter(f => S.scope.placed[f.id] === 'road');
    const bin = E.dealt(L, S).filter(f => S.scope.placed[f.id] === 'bin');
    memo(ui, tray, road, bin);
    const game = SDT.scenes && SDT.scenes.on();
    const qLeft = game ? E.questions(L, S).filter(q => E.qPhase(q) === 'scope' && !E.asked(S, q.id)).length : 0;
    if (game && SDT.layout && SDT.layout.docked()) setTimeout(() => SDT.scenes.render(ui), 0);
    if (game) { const nb = document.querySelector('[data-act="next"]'); if (nb) { nb.innerHTML = `${tray.length ? `${SDT.castOn() ? 'Present' : 'Next'} (${tray.length} undecided) ›` : SDT.castOn() ? 'Present ›' : `Next: ${ui.phases()[ui.S.phase + 1] === 'invest' ? 'Non-functional' : 'Core entities'} ›`} <kbd>Enter</kbd>`; nb.classList.toggle('soft', tray.length > 0); } }
    root.innerHTML = `
      <section class="panel meeting-panel">
        ${SDT.isPrep() || (SDT.layout && (SDT.layout.docked() || SDT.layout.phone())) ? '' : `<div class="stage-wrap">${stageSvg(ui)}</div>`}
        ${SDT.scenes && SDT.scenes.on() ? '' : questions(ui)}
        <h2 class="pitches-h">Functional requirements <small>each card is one; above the line ships at launch, below the line is out of scope</small>${qLeft ? ` <button type="button" class="lnk" data-part="questions">✋ ${qLeft} question${qLeft === 1 ? '' : 's'} left</button>` : ''}</h2>
        <p class="cost-key">${SDT.isPrep() ? '' : '<span class="coin">+12d</span> days it adds to launch <span class="coin cash">$38k</span> what it costs: salaries for those days plus the buildings it needs (set aside from your cash). Tap Impact for the design details. '}${effortKey()}</p>
        ${bulkBar(tray.length, road.length, bin.length)}
        <div class="tray ${first ? 'dealing' : ''}" aria-label="Proposed requirements">${tray.length ? tray.map((f, i) => card(ui, f, 'tray', i)).join('') : '<div class="empty">Every requirement is decided. Nice.</div>'}</div>
      </section>
      <div class="two">
        <section class="panel zone road-zone"><h2>${SDT.icon('check', 18)} Functional requirements <small>above the line · ${road.length}</small></h2><div class="zone-cards">${road.map(f => card(ui, f, 'road')).join('') || '<div class="empty">Requirements above the line land here</div>'}</div></section>
        <section class="panel zone bin-zone"><h2>${SDT.icon('x', 18)} Below the line <small>out of scope · ${bin.length}</small></h2><div class="zone-cards">${bin.map(f => card(ui, f, 'bin')).join('') || '<div class="empty">Out-of-scope requirements land here</div>'}</div></section>
      </div>`;
  }

  function place(root, ui, id, where) {
    const el = root.querySelector(`.fcard[data-f="${id}"]`);
    const from = el ? el.getBoundingClientRect() : null;
    if (where) ui.S.scope.placed[id] = where; else delete ui.S.scope.placed[id];
    const f = ui.L.features.find(x => x.id === id);
    moods = {};
    if (where === 'road') { moods[f.by] = 'happy'; SDT.sound.play('whoosh'); }
    else if (where === 'bin') { moods[f.by] = 'grumpy'; SDT.sound.play('crumple'); }
    else SDT.sound.play('click');
    bubble = null;
    draw(root, ui);
    ui.refresh(from);
    ui.flip(root.querySelector(`.fcard[data-f="${id}"]`), from);
    const seat = root.querySelector(`.seat[data-role="${f.by}"]`);
    if (seat) seat.classList.add('hop');
    /* Phones: the pitcher reacts in the strip and the next pitch follows, without a stop.
       Only the end of the pitches zooms in, for the roadmap. */
    if (where && SDT.layout && SDT.layout.phone() && story(ui)) {
      const nx = queue(ui.L, ui.S)[0], left = queue(ui.L, ui.S).length, total = E.dealt(ui.L, ui.S).length;
      const react = { who: f.by, text: where === 'road' ? SDT.pick(['Yes! It ships.', 'Thank you!', 'Great, that one launches.']) : SDT.pick(['Fair enough.', 'Maybe next season.', 'Okay, out of scope.']) };
      SDT.layout.beat(nx ? 'small' : 'big', nx ? { lines: [react, { who: nx.by, text: nx.says }] } : { lines: [react, { who: 'designer', text: 'That is every requirement. Here is the list.' }], cta: 'See the requirements ›' });
    }
    if (over(ui)) {
      const cu = ui.catchUpInfo();
      if (cu && cu.fix) ui.say(`Over at today's headcount. Cut a card now, or plan to hire in Staff (about day ${Math.ceil(cu.lv.catchUp.day)} with ${cu.lv.catchUp.size} engineers${cu.lv.catchUp.mgr ? ' and a manager' : ''}). Tap the launch bar for options.`, 'sweat');
      else if (ui.staffAhead()) ui.say('Even a full team can\'t make the deadline with this. Cut something, or launch late and pay for it.', 'sweat');
      else ui.say('We\'re past the investors\' deadline! Cut something, or launch late and pay for it.', 'sweat');
    }
    /* Reactions are about facts on the card (its effort), never its hidden kind. */
    else if (where === 'road' && effortOf(E.featureCost(ui.L, ui.S, f.id).days) >= 3) ui.say(SDT.pick(['That is a big one. Worth the days?', 'Huge effort. Is it a launch feature?']));
    else if (where === 'road') ui.say(SDT.pick(['Above the line!', 'That one ships.', 'Customers will love that.']), 'happy');
    else if (where === 'bin') ui.say(SDT.pick(['Out of scope. Brave.', 'Saying no is a skill.', 'Fewer things, done well.']));
  }

  SDT.define('phase', 'scope', {
    title: 'Functional requirements', short: 'Functional', hi: 'Requirements · functional',
    present: ui => roadmapSlide(ui),
    render(root, ui) {
      moods = {}; bubble = null;
      /* Deal this game's requirements (shuffled, a random set of traps). Test sessions keep the full, fixed list unless they ask. */
      if ((!ui.testing && SDT.config.deal !== 'off') || SDT.config.deal === 'force') E.deal(ui.L, ui.S);
      const first = !dealt; dealt = true;
      draw(root, ui, first);
      if (!ui.S.briefed && (!ui.testing || ui.devIntro) && SDT.isPrep()) { ui.S.briefed = true; ui.save(); setTimeout(() => ui.prepIntro(), 200); }
      else if (!ui.S.briefed && (!ui.testing || ui.devIntro) && !SDT.castOn()) { ui.S.briefed = true; ui.save(); }
      else if (!ui.S.briefed && (!ui.testing || ui.devIntro)) {
        if (SDT.walk && SDT.scenes && SDT.scenes.on() && !SDT.config.designer) setTimeout(() => SDT.briefing.show(ui.L), 250);   // meet the designer first
        else if (SDT.walk) SDT.walk.play('lobby', 'scope').then(() => SDT.briefing.show(ui.L));
        else setTimeout(() => SDT.briefing.show(ui.L), 250);
      }
      if (first && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const tray = E.dealt(ui.L, ui.S).filter(f => !ui.S.scope.placed[f.id]);
        tray.slice(0, 8).forEach((f, i) => setTimeout(() => {
          const seat = root.querySelector(`.seat[data-role="${f.by}"]`);
          if (seat) { seat.classList.remove('hop'); void seat.getBoundingClientRect(); seat.classList.add('hop'); }
          if (i % 2 === 0) SDT.sound.play('hop');
        }, i * 140));
      }
      root.onclick = e => {
        const inf = e.target.closest('[data-info]');
        if (inf) { SDT.sound.play('click'); SDT.codex.feature(ui.L, inf.dataset.info); return; }
        if (e.target.closest('[data-sagree]')) { ui._presentedAt = ui.S.phase; ui.say('Agreed. Let\'s build it.', 'happy'); SDT.sound.play('cheer'); setTimeout(() => ui.next(), 450); return; }
        const pt = e.target.closest('[data-part]'), lt = e.target.closest('[data-later]');
        if (pt) {
          if (ui._advancing) return;
          const to = pt.dataset.part, open = to === 'pitches' ? SDT.pick(['What should users be able to do? Here is everything on the table.', 'Okay team, requirements. Put them all on the table.', 'Let\'s see every requirement at once.']) : null;
          const go = () => { ui.S.scope.part = to; bubble = null; hand = false; draw(root, ui); ui.save(); if (open) ui.say(open, 'happy'); };
          /* Clarifying questions → functional requirements flows like a step change (Dec 4): the answers you got stay on screen, the requirements appear around them, and each answer settles into "What you asked". */
          const sp = to === 'pitches' && SDT.carry && SDT.carry.specs['questions>pitches'] && (!navigator.webdriver || SDT.config.carry === 'force') ? SDT.carry.specs['questions>pitches'](ui) : null;
          const m = sp ? SDT.carry.morph(ui, go, sp) : false;
          if (m) { ui._advancing = true; m.finally(() => { ui._advancing = false; }); return; }
          SDT.sound.play('whoosh'); go(); return;
        }
                if (lt) { const l = ui.S.scope.later = (ui.S.scope.later || []).filter(x => x !== lt.dataset.later); l.push(lt.dataset.later); bubble = null; SDT.sound.play('click'); draw(root, ui); ui.save(); return; }
        const s = e.target.closest('[data-ship]'), b = e.target.closest('[data-bin]'), u = e.target.closest('[data-undo]'), q = e.target.closest('[data-q]');
        const bk = e.target.closest('[data-bulk]');
        if (bk) {
          const [fromW, to] = bk.dataset.bulk.split(':'), P = ui.S.scope.placed;
          const ids = (fromW === 'tray' && story(ui) ? queue(ui.L, ui.S) : E.dealt(ui.L, ui.S).filter(f => fromW === 'tray' ? !P[f.id] : P[f.id] === fromW)).map(f => f.id);
          ids.forEach(id => { P[id] = to; });
          moods = {}; bubble = null; SDT.sound.play(to === 'road' ? 'whoosh' : 'crumple');
          draw(root, ui); ui.refresh(); ui.save();
          ui.say(to === 'road' ? `All ${ids.length} above the line. Now look at the launch date, and move back what can wait.` : `All ${ids.length} below the line. Bring back the ones users cannot do without.`, to === 'road' ? 'idle' : 'idle');
          return;
        }
        if (s) place(root, ui, s.dataset.ship, 'road');
        else if (b) place(root, ui, b.dataset.bin, 'bin');
        else if (u) place(root, ui, u.dataset.undo, null);
        else if (q && !q.disabled) {
          const qq = E.q(ui.L, ui.S, q.dataset.q);
          const qr = q.getBoundingClientRect();
          ui.S.scope.asked.push(qq.id);
          SDT.sound.play(E.qUseful(qq) ? 'pop' : 'click');
          const who = SDT.scenes && SDT.scenes.on() ? (qq.who || 'ceo') : 'ceo';
          hand = true; moods = {}; moods[who] = E.qUseful(qq) ? 'happy' : 'idle';
          bubble = ui.L.stakeholders.concat(['ceo']).includes(who) ? { role: who, text: qq.a.length > 44 ? qq.a.slice(0, 43) + '…' : qq.a, id: 'q:' + qq.id } : null;
          { const y0 = qr.top; draw(root, ui); const nb = root.querySelector(`[data-qid="${qq.id}"]`); if (nb) { const dy = nb.getBoundingClientRect().top - y0; if (Math.abs(dy) > 1) window.scrollBy(0, dy); nb.classList.add('just'); } }
          ui.refresh(qr);
          ui.say(qq.a, E.qUseful(qq) ? 'happy' : 'sweat', who);
          if (SDT.layout && SDT.layout.phone()) SDT.layout.beat('small', { lines: [{ who, text: qq.a }] });
          clearTimeout(handT); handT = setTimeout(() => { hand = false; refreshStage(root, ui); }, 1600);
          root.querySelectorAll('.fcard').forEach(c => {
            const ch = (qq.effect.days && qq.effect.days[c.dataset.f] != null) || (qq.effect.notNeeded || []).concat(qq.effect.needed || []).includes(c.dataset.f);
            if (ch) c.classList.add('changed');
          });
        }
      };
      const show = e => {
        const c = e.target.closest('.fcard.in-tray');
        if (!c) return;
        const f = ui.L.features.find(x => x.id === c.dataset.f);
        if (bubble && bubble.id === f.id) return;
        bubble = { role: f.by, text: f.says, id: f.id };
        refreshStage(root, ui);
        const seat = document.querySelector(`.seat[data-role="${f.by}"]`);
        if (seat) seat.classList.add('hop');
      };
      root.onmouseover = show;
      root.onfocusin = show;
    },
    key(e, ui) {
      const c = (document.activeElement && document.activeElement.closest('.fcard.in-tray')) || document.querySelector('.pitch-one .fcard');
      if (!c) return false;
      if (e.key === 's' || e.key === 'S') { c.querySelector('[data-ship]').click(); return true; }
      if (e.key === 'b' || e.key === 'B') { c.querySelector('[data-bin]').click(); return true; }
      return false;
    },
    /* Never blocks: anything left on the table is out of scope. */
    validate() { return null; },
    /* In the meeting, Next moves through it: questions, then the pitches.
       Only after that does it leave the room. */
    step(ui) {
      if (!story(ui) || partOf(ui.S) !== 'questions') return false;
      const b = document.querySelector('[data-part="pitches"]'); if (b) b.click();
      return true;
    },
    confirm(ui) {
      const left = queue(ui.L, ui.S).length;
      if (SDT.scenes && SDT.scenes.on() && left) return { title: `${left} requirement${left === 1 ? '' : 's'} not decided yet`, text: `Requirements you have not decided go below the line (out of scope), so nothing from them launches. Keep going, or leave the meeting without them?`, yes: 'Leave without them', no: 'Keep going', stay: true };
      if (E.scopeIds(ui.L, ui.S).length) return null;
      return { title: 'No functional requirements above the line', text: 'You will pay salaries and have nothing to sell. Go ahead anyway?', yes: 'Go ahead' };
    },
    beforeNext(ui) {
      const left = E.dealt(ui.L, ui.S).filter(f => !ui.S.scope.placed[f.id]);
      if (!left.length) return Promise.resolve();
      const root = document.getElementById('stage');
      const bin = root.querySelector('.bin-zone');
      const target = bin ? bin.getBoundingClientRect() : null;
      left.forEach((f, i) => {
        const el = root.querySelector(`.fcard[data-f="${f.id}"]`);
        if (!el || !target || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const r = el.getBoundingClientRect();
        el.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${target.left + target.width / 2 - r.left - r.width / 2}px, ${target.top + 40 - r.top}px) scale(.3) rotate(${i % 2 ? 20 : -20}deg)`, opacity: 0 }], { duration: 520, delay: i * 50, easing: 'cubic-bezier(.5,0,.7,.4)', fill: 'forwards' });
      });
      SDT.sound.play('crumple');
      ui.say(left.length === 1 ? 'The last one goes below the line.' : `The other ${left.length} go below the line.`);
      return new Promise(res => setTimeout(() => {
        left.forEach(f => { ui.S.scope.placed[f.id] = 'bin'; });
        ui.save(); res();
      }, 520 + left.length * 50));
    },
    reset(S) { S.scope = { placed: {}, asked: [] }; dealt = false; bubble = null; }
  });
})();
