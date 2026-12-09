/* "What do I do?" (Dec 3): on every step, a short guide: what the step is for (Hello Interview's words),
   three things to do, what to do right now, and a small picture of the main action.
   Steps may add a live line with SDT.guide.now[id] = ui => 'text'. */
(function () {
  const esc = s => SDT.esc(s);
  /* Small pictures, from a ride app (never the level being played, so they don't hint at its answers), drawn for a white sheet so they read the same in light and dark mode. */
  const ink = '#1d2a3a', mute = '#64748b', line = '#cbd5e1', blue = '#3b82f6', green = '#16a34a', red = '#dc2626', gold = '#f5c400';
  const card = (x, y, w, h, t, c, sub) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="#fff" stroke="${c || line}" stroke-width="2.5"/><text x="${x + 10}" y="${y + 20}" font-size="13" font-weight="800" fill="${ink}">${t}</text>${sub ? `<text x="${x + 10}" y="${y + 36}" font-size="11" fill="${mute}">${sub}</text>` : ''}`;
  const arrow = (x1, y1, x2, y2, c) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c || mute}" stroke-width="2.5" marker-end="url(#gd-a)"/>`;
  const tap = (x, y) => `<text x="${x}" y="${y}" font-size="22">👆</text>`;
  const svg = (h, body) => `<svg class="gd-pic" viewBox="0 0 320 ${h}" role="img" aria-hidden="true"><defs><marker id="gd-a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="${mute}"/></marker></defs>${body}</svg>`;
  const PICS = {
    scope: () => svg(130, `<text x="12" y="8" font-size="0"></text>${card(20, 10, 130, 30, 'Book a ride', green)}${card(170, 10, 130, 30, 'Rate a driver', green)}<line x1="10" y1="56" x2="310" y2="56" stroke="${ink}" stroke-width="2" stroke-dasharray="7 5"/><text x="12" y="72" font-size="11" font-weight="800" fill="${mute}">ABOVE: SHIPS AT LAUNCH · BELOW: LATER</text>${card(20, 82, 130, 30, 'Dark mode', line)}${card(170, 82, 130, 30, 'Gift cards', line)}${tap(132, 120)}`),
    invest: () => svg(120, `${card(10, 10, 300, 100, 'Book a ride', blue)}<text x="20" y="54" font-size="12" fill="${ink}">Latency</text>${['Any', '1 s', '500 ms', '200 ms'].map((t, i) => `<rect x="${90 + i * 54}" y="40" width="50" height="22" rx="11" fill="${i === 2 ? ink : '#f1f5f9'}"/><text x="${115 + i * 54}" y="55" font-size="11" text-anchor="middle" font-weight="800" fill="${i === 2 ? '#fff' : ink}">${t}</text>`).join('')}<text x="20" y="90" font-size="12" fill="${ink}">Durability</text>${['Best effort', 'Replicated'].map((t, i) => `<rect x="${90 + i * 100}" y="76" width="96" height="22" rx="11" fill="${i === 1 ? ink : '#f1f5f9'}"/><text x="${138 + i * 100}" y="91" font-size="11" text-anchor="middle" font-weight="800" fill="${i === 1 ? '#fff' : ink}">${t}</text>`).join('')}${tap(232, 70)}`),
    model: () => svg(120, `<rect x="8" y="12" width="170" height="58" rx="12" fill="#f1f5f9"/><text x="18" y="34" font-size="12" fill="${ink}">“A rider books a</text><text x="18" y="54" font-size="12" fill="${ink}"><tspan font-weight="900" text-decoration="underline">trip</tspan> across town”</text>${tap(40, 88)}${arrow(182, 42, 214, 42)}${card(218, 14, 94, 56, 'Trip', gold, 'pickup · drop')}<text x="218" y="92" font-size="11" font-weight="800" fill="${mute}">① Find it</text><text x="218" y="108" font-size="11" font-weight="800" fill="${mute}">② Define it</text>`),
    api: () => svg(120, `<rect x="10" y="8" width="104" height="104" rx="16" fill="#c94230"/><rect x="18" y="30" width="88" height="74" rx="8" fill="#fff"/><text x="26" y="24" font-size="11" font-weight="900" fill="#fff">YOUR APP</text><rect x="26" y="56" width="72" height="26" rx="13" fill="${ink}"/><text x="62" y="73" font-size="11" text-anchor="middle" font-weight="800" fill="#fff">Book</text>${tap(70, 106)}${arrow(118, 69, 160, 69)}${card(164, 44, 146, 50, 'POST /trips', blue, 'answers the button')}`),
    build: () => svg(110, `${['📱 Client', 'Gateway', 'Service', 'Database'].map((t, i) => `<rect x="${8 + i * 79}" y="34" width="70" height="36" rx="9" fill="#fff" stroke="${i === 0 ? '#c94230' : blue}" stroke-width="2.5"/><text x="${43 + i * 79}" y="57" font-size="11" text-anchor="middle" font-weight="800" fill="${ink}">${t}</text>`).join('')}${[0, 1, 2].map(i => arrow(78 + i * 79, 52, 85 + i * 79, 52, gold)).join('')}<text x="8" y="22" font-size="11" font-weight="800" fill="${mute}">TAP EACH COMPONENT, IN ORDER</text>${tap(170, 100)}`),
    launch: () => svg(110, `<text x="10" y="22" font-size="11" font-weight="800" fill="${mute}">YOUR PROMISES, TESTED BY REAL TRAFFIC</text>${[['Latency 500 ms', 1], ['Availability 99.9%', 1], ['Durability', 0]].map(([t, ok], i) => `<rect x="10" y="${32 + i * 24}" width="200" height="20" rx="10" fill="${ok ? '#dcfce7' : '#ffedd5'}"/><text x="20" y="${46 + i * 24}" font-size="11" font-weight="800" fill="${ink}">${ok ? '✓' : '✗'} ${t}</text>`).join('')}<text x="250" y="70" font-size="40">🎀</text>`),
    report: () => svg(90, `<text x="160" y="50" font-size="40" text-anchor="middle">⭐⭐⭐</text><text x="160" y="78" font-size="12" text-anchor="middle" font-weight="800" fill="${mute}">What each choice cost and earned</text>`)
  };
  const G = {
    scope: { t: 'Functional requirements', why: 'Decide what the system must do. Hello Interview: name the few things users should be able to do, and leave the rest for later.', steps: ['Read the brief. Ask the questions that change what you build.', 'Put each requirement above the line (ships at launch) or below (later).', 'When every card is placed, Present.'] },
    invest: { t: 'Non-functional requirements', why: 'Decide how well it must work: speed, scale, availability, consistency, durability.', steps: ['For each requirement, pick a target for each quality.', 'Stricter targets cost more to build. Pick what the business needs.', 'When they are set, Present.'] },
    model: { t: 'Core entities', why: 'The things your system stores and sends. Each one becomes a database table and an API resource.', steps: ['Find them: tap them in what people said.', 'Define them: tap a glowing entity and give it the fields, keys and links its stories need.', 'When every story works, go Next.'] },
    api: { t: 'API', why: 'The calls your app makes to your system. Hello Interview: one endpoint per action, named after your core entities.', steps: ['In the app, tap a screen and press its button.', 'If nothing answers it, Configure an endpoint for it.', 'Run each screen to check it works, then go Next.'] },
    build: { t: 'High-level design', why: 'The components that answer each call, and the path each request takes through them.', steps: ['Pick a requirement: on a phone in the tabs, on a computer in the app.', 'Build its path: each component calls the next one, from the app onward. A cache or a queue is a branch (“also calls”). Components are in the tray, or new ones in the picker.', 'Walk it to watch it work, then check it holds at 10x.'] },
    launch: { t: 'Launch day', why: 'Your design meets real traffic. Each promise you made gets tested.', steps: ['Set your team, then cut the ribbon.', 'Watch the day. When something breaks, decide how to respond.', 'At the end, see what held.'] },
    report: { t: 'Report', why: 'How your design did, and what each choice cost and earned.', steps: ['Read what held and what broke.', 'See which choices mattered most.', 'Play again, or try the next level.'] }
  };
  const SG = SDT.guide = { now: {}, text: G };
  SG.btn = (ui, cls) => { const id = ui.phases()[ui.S.phase], fresh = !((ui.S.guided || {})[id]); return `<button type="button" class="${cls || 'tbtn'} guidebtn ${fresh ? 'fresh' : ''}" data-act="guide" aria-label="What do I do on this step?">💡<span class="mlabel"> What do I do?</span></button>`; };
  SG.open = function (ui) {
    const id = ui.phases()[ui.S.phase], g = G[id]; if (!g) return;
    ui.S.guided = Object.assign({}, ui.S.guided, { [id]: true });
    document.querySelectorAll('.guidebtn.fresh').forEach(b => b.classList.remove('fresh'));
    let now = ''; try { now = SG.now[id] ? SG.now[id](ui) : ''; } catch (e) { now = ''; }
    const back = document.createElement('div'); back.className = 'wd-back';
    back.innerHTML = `<div class="wdid" role="dialog" aria-modal="true" aria-labelledby="gd-t"><div class="gd-h"><span class="gd-k">What do I do?</span><b id="gd-t">${esc(g.t)}</b><button type="button" class="gd-x" data-gdx aria-label="Close">${SDT.icon('x', 16)}</button></div>
      <p class="gd-why">${esc(g.why)}</p>${PICS[id] ? PICS[id]() : ''}
      <ol class="gd-steps">${g.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
      ${now ? `<p class="gd-now"><b>Right now:</b> ${esc(now)}</p>` : ''}
      <div class="gd-ft"><button type="button" class="lnk" data-gdtips>Explain anything I tap</button><button type="button" class="btn primary" data-gdx>Got it</button></div></div>`;
    document.body.appendChild(back); SDT.sound.play('pop');
    const close = () => { back.remove(); document.removeEventListener('keydown', key, true); };
    const key = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    document.addEventListener('keydown', key, true);
    back.addEventListener('click', e => { if (e.target === back || e.target.closest('[data-gdx]')) close(); else if (e.target.closest('[data-gdtips]')) { close(); if (SDT.help) SDT.help.toggle(true); } });
    setTimeout(() => { const b = back.querySelector('.btn.primary'); if (b) b.focus({ preventScroll: true }); }, 30);
  };
})();
