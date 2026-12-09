/* Quick explanations for every part of the game ("What's this?").
   The ? button in the top bar turns on help mode: things that have an explanation get a dotted
   outline, and tapping one shows a short bubble instead of doing what it normally does. Some
   things (the path key on the map) always explain themselves when tapped. A bubble may link to
   the codex for more. Explanations are facts about the game and the technology, never hints. */
(function () {
  const T = SDT.TIPS = {
    'kind-one': ['One-way call', 'The caller sends a message and moves on: it does not wait for an answer. Used for putting work on a queue, publishing to a push hub, or a delivery network sending a text. Drawn as →, with pods going one way.'],
    'kind-rr': ['Request and reply', 'The caller asks and waits for one answer, then the conversation is over (an HTTP or RPC call). Most calls are this. Drawn as ⇄: big pods out, small pods coming back with the reply.'],
    'kind-two': ['Two-way stream', 'A connection that stays open so either side can send at any time, without being asked (a WebSocket). The app keeps one to a push hub such as Web PubSub to hear about changes the moment they happen. Drawn as ↔, pods both ways.'],
    'kind-off': ['Not wired right', 'A call the design would not make: for example a database calling something, or a service reaching the person\'s phone directly. It stays grey and dashed, and the requirement does not light up until its path is fixed.'],
    road: ['A call between components', 'Each coloured line is one requirement whose requests make this call. Tap the road to see which requirements use it, change how it calls (one-way, request and reply, two-way stream), or take a requirement off it.'],
    clientzone: ['Clients and the API boundary', 'The blue area is outside your system: the people and apps that use it. The dashed line is your API boundary. Everything inside it is yours to design, and every request crosses it at the Client. Customers wander here until you pick one to walk.'],
    customer: ['A customer', 'Each person in the blue Clients area, outside your system, wants one functional requirement. Their sign shows whether it works end to end (✓), is broken (✗) or is not built yet (…). Tap one to draw or walk their path.'],
    walked: ['Requirements walked', 'Walking a requirement follows its request through your design, hop by hop, the way you would narrate it in an interview. It is free. Requirements that break are counted too.'],
    peak: ['The launch-day peak', 'Launch day brings a spike of traffic. This shows whether every path still holds at that peak, and tapping it paints what each component carries (for example 5x of 10x). Components that bend need scaling, a cache or a different design.'],
    review: ['Design review', 'A senior engineer lists what is wrong and where to look, most serious first. It costs money and time, and a reviewed design can earn two stars at most.'],
    warn: ['A design warning', 'Something in the design works but costs you: a shared database slows deploys, a client reaching a service directly is exposed, a component nothing uses still costs money.'],
    team: ['Your team', 'Engineers build every component you place and look after them every week (upkeep takes their time). On launch day they rush to whatever is in trouble. You set the team size on launch day.'],
    link: ['Link mode', 'Turn it on, then drag from a component to the one it calls to add that call. It joins the path of every requirement that already reaches the first component (or only the customer you picked). Turn it off to drag the map again.'],
    view: ['Change the view', 'Cycles 3D, Tilted and Overhead. The design is the same; only the angle changes.'],
    full: ['Full screen', 'Opens the map over the whole window, with the toolbox along the bottom. Done (or Esc) closes it.'],
    zoom: ['Zoom', '+ and − zoom the map; the arrows fit the whole system. You can also pinch, or Ctrl + scroll.'],
    rotate: ['Rotate', 'Turns the map a quarter turn, to see behind tall components.'],
    tray: ['Components', 'Everything you can add to your design, with what it costs to build, how long it takes and what it costs each month. Tap one, then a free spot. The i explains it.'],
    nfr: ['Non-functional requirements', 'The promises you made for this requirement (speed, scale, availability…). ✓ means your design keeps it right now, ✗ that it does not yet. Tap one to see it on the map.'],
    walk: ['Walk it', 'Plays the requirement\'s request through your design, hop by hop, with what the customer experiences. Free, as often as you like.'],
    peakwalk: ['At the peak', 'The same walk at launch-day traffic: it shows where the path bends or breaks. It costs a little time and money, more if it fails.'],
    cash: ['Cash', 'Money left to build with. Payroll is paid on launch day; components cost money to build and every month to run.'],
    launch: ['Launch day', 'The day you plan to launch and the deadline. Each component and decision adds days; launching after the deadline costs late fees.'],
    running: ['Running cost', 'What your design costs each month once it is live: every component you place adds to it.'],
    timer: ['The clock', 'The game is timed like an interview: each step has a budget, and real time ticks off the days. Tap it for every step\'s time; you can pause.'],
    roadmap: ['Roadmap', 'Every step of the interview, what you chose there and what it cost, with the road to launch.'],
    steps: ['Interview steps', 'Hello Interview\'s order: requirements, core entities, API, high-level design, then deep dives (launch day). Going back to an earlier step costs days.'],
    pod: ['A pod', 'A customer\'s request travelling along a call, in the colour of its requirement. Pods only ride calls that work.']
  };
  /* Where each explanation lives on screen. Order matters: the first match wins. */
  const SEL = [
    ['.flowkey [data-tipk]', el => el.dataset.tipk],
    ['.mapbar .mb-peak', 'peak'], ['.mapbar .review', 'review'], ['.mapbar .mb-warn', 'warn'], ['.mapbar .mb-team', 'team'], ['.mapbar .mb-walked', 'walked'],
    ['.mapctl [data-linkmode]', 'link'], ['.mapctl [data-hedangle]', 'view'], ['.mapctl [data-hedit]', 'full'], ['.mapctl [data-zoom]', 'zoom'], ['.mapctl [data-rot]', 'rotate'],
    ['.wk-nfr', 'nfr'], ['.walkbtns [data-peak]', 'peakwalk'], ['.walkbtns [data-walk]', 'walk'],
    ['#board .cust', 'customer'], ['#board .clientzone', 'clientzone'], ['#board .pod', 'pod'], ['#board .rdg', 'road'],
    ['#board .bldg', el => 'part:' + el.dataset.id], ['.tray .sitem', el => 'kind:' + el.dataset.shop], ['.hld-tray .ht-i', el => 'kind:' + el.dataset.shop], ['.tray', 'tray'], ['.hld-tray', 'tray'],
    ['.chip.cash', 'cash'], ['.chip.launchchip', 'launch'], ['.chip.burn', 'running'], ['.chip.timechip', 'timer'], ['[data-act="roadmap"]', 'roadmap'], ['.steps, .stepper, nav.phases', 'steps']
  ];
  const kindTip = kind => { const c = SDT.get('component', kind) || {}; const l = c.learn || {}; return [SDT.skinName ? SDT.skinName(kind) : kind, (l.what || c.blurb || '').replace(/\{(\w+)\}/g, (m, k) => SDT.skinName ? SDT.skinName(k, true) : k), kind]; };
  function tipFor(el) {
    for (const [sel, id] of SEL) { const hit = el.closest(sel); if (!hit) continue; const k = typeof id === 'function' ? id(hit) : id; if (!k) continue;
      if (k.startsWith('kind:')) return Object.assign(kindTip(k.slice(5)), { at: hit });
      if (k.startsWith('part:')) { const n = SDT.ui && SDT.ui.L && SDT.engine.nodes(SDT.ui.L, SDT.ui.S).find(x => x.id === k.slice(5)); return n ? Object.assign(kindTip(n.kind), { at: hit }) : null; }
      return T[k] ? Object.assign(T[k].slice(), { at: hit }) : null; }
    return null;
  }
  let bub = null;
  function close() { if (bub) { bub.remove(); bub = null; } }
  function show(tip) {
    close();
    const [title, text, kind] = tip, r = tip.at.getBoundingClientRect();
    bub = document.createElement('div'); bub.className = 'tipbub'; bub.setAttribute('role', 'dialog'); bub.setAttribute('aria-label', title);
    bub.innerHTML = `<div class="tb-h"><b>${SDT.esc(title)}</b><button type="button" class="x" data-tipx aria-label="Close">${SDT.icon('x', 13)}</button></div><p>${SDT.esc(text)}</p>${kind && SDT.codex && SDT.codex.component ? `<button type="button" class="lnk" data-tipmore="${SDT.esc(kind)}">More about it</button>` : ''}`;
    document.body.appendChild(bub);
    const w = bub.offsetWidth, h = bub.offsetHeight, vw = innerWidth, vh = innerHeight;
    let top = r.bottom + 8; if (top + h > vh - 8) top = Math.max(8, r.top - h - 8);
    const left = Math.max(8, Math.min(vw - w - 8, r.left + r.width / 2 - w / 2));
    bub.style.left = left + 'px'; bub.style.top = top + 'px';
    const x = bub.querySelector('[data-tipx]'); if (x) x.focus({ preventScroll: true });
    SDT.sound.play('pop');
  }
  const H = SDT.help = {
    on: false,
    toggle(v) {
      H.on = v == null ? !H.on : !!v; document.body.classList.toggle('helpmode', H.on); close();
      let ban = document.querySelector('.helpbanner');
      if (H.on && !ban) { ban = document.createElement('div'); ban.className = 'helpbanner'; ban.setAttribute('role', 'status'); ban.innerHTML = `<b>?</b> Tap anything with a dotted outline to see what it is. <button type="button" class="btn small" data-helpoff>Done</button>`; document.body.appendChild(ban); }
      if (!H.on && ban) ban.remove();
      document.querySelectorAll('[data-act="help"]').forEach(b => b.setAttribute('aria-pressed', H.on));
    },
    tip: id => T[id], show(id, at) { if (T[id]) show(Object.assign(T[id].slice(), { at })); }
  };
  /* Outlines for everything that explains itself, in help mode. */
  const st = document.createElement('style');
  const all = SEL.map(([s]) => s.split(',').map(x => `body.helpmode ${x.trim()}`).join(',')).join(',');
  st.textContent = all + '{outline:2px dashed var(--accent);outline-offset:2px;cursor:help}' + 'body.helpmode #board .bldg,body.helpmode #board .rdg,body.helpmode #board .cust,body.helpmode #board .pod{outline:none}';
  document.head.appendChild(st);
  document.addEventListener('click', e => {
    if (bub && e.target.closest('.tipbub')) {
      if (e.target.closest('[data-tipx]')) { close(); return; }
      const m = e.target.closest('[data-tipmore]'); if (m) { close(); SDT.codex.component(m.dataset.tipmore); }
      return;
    }
    if (e.target.closest('[data-helpoff]')) { H.toggle(false); return; }
    if (e.target.closest('[data-act="help"]')) return;
    const always = e.target.closest('.flowkey [data-tipk]');
    if (!H.on && !always) { close(); return; }
    const tip = tipFor(e.target);
    if (tip) { e.preventDefault(); e.stopPropagation(); show(tip); }
    else close();
  }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && (bub || H.on)) { if (bub) close(); else H.toggle(false); } }, true);
})();
/* Overlays on the map fold away (the status bar, the key, launch day's gauges, event card and timeline):
   a small chevron folds one to a labelled pill and back, remembered per overlay. Folding never redraws. */
(function () {
  const K = 'sdt.fold'; let st = {}; try { st = JSON.parse(localStorage.getItem(K) || '{}') || {}; } catch (e) { st = {}; }
  const F = SDT.fold = {
    on: key => !!st[key],
    /* Attributes for the overlay's own element: class and data-ovf. */
    cls: key => (st[key] ? ' ovfolded' : ''),
    btn: (key, label) => `<button type="button" class="ovf-btn" data-ovfold="${key}" aria-expanded="${!st[key]}" aria-label="${st[key] ? 'Show' : 'Hide'} ${SDT.esc(label)}" title="${st[key] ? 'Show' : 'Hide'} ${SDT.esc(label)}"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 15l5-5 5 5"/></svg><span class="ovf-l">${SDT.esc(label)}</span></button>`,
    set(key, v) { st[key] = !!v; if (!v) delete st[key]; try { localStorage.setItem(K, JSON.stringify(st)); } catch (e) { /* fine */ }
      document.querySelectorAll(`[data-ovf="${key}"]`).forEach(el => { el.classList.toggle('ovfolded', !!v); const b = el.querySelector(`[data-ovfold="${key}"]`); if (b) { const l = b.querySelector('.ovf-l').textContent; b.setAttribute('aria-expanded', String(!v)); b.setAttribute('aria-label', (v ? 'Show ' : 'Hide ') + l); b.title = (v ? 'Show ' : 'Hide ') + l; } }); }
  };
  document.addEventListener('click', e => {
    if (document.body.classList.contains('helpmode')) return;
    const b = e.target.closest && e.target.closest('[data-ovfold]'); if (!b) return;
    e.preventDefault(); e.stopPropagation(); const k = b.dataset.ovfold; F.set(k, !F.on(k)); if (SDT.sound) SDT.sound.play('click');
    const nb = document.querySelector(`[data-ovfold="${k}"]`); if (nb) nb.focus({ preventScroll: true });
  }, true);
})();
