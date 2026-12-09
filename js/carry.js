/* Hand-offs between steps (Dec 3): what one step decided appears on its own, then each piece flies to
   where it now lives in the next step, so the player sees their decisions come with them.
   SDT.carry({ title, sub, groups: [{ label, items: [{ html, to: () => Element }] }], go, none, before, after })
   - before(): called first (open a tab, fit a camera) so the targets exist and are in view.
   - after(): called once everything has landed (or the player skipped it).
   Reduced motion: no flight; the targets pulse instead. */
(function () {
  let busy = false;
  SDT.carry = function (o) {
    if (busy) return; busy = true;
    try { if (o.before) o.before(); } catch (e) { /* keep going */ }
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ov = document.createElement('div'); ov.className = 'carry'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', o.title);
    let k = 0; const all = [];
    const groups = o.groups.filter(g => g.items.length || g.none).map(g => `<div class="cr-k">${SDT.esc(g.label)}</div>${g.items.length ? `<div class="${g.chips ? 'cr-nf' : 'cr-fr'}">${g.items.map(it => { const i = all.push(it) - 1; return it.html.replace(/^<(\w+)/, `<$1 data-cri="${i}" style="--k:${k++};${it.style || ''}"`); }).join('')}</div>` : `<p class="cr-none">${SDT.esc(g.none)}</p>`}`).join('');
    ov.innerHTML = `<div class="cr-box"><div class="cr-h"><b>${SDT.esc(o.title)}</b><span>${SDT.esc(o.sub || 'What you decided comes with you. Watch where it lands.')}</span></div>${groups}<div class="cr-ft"><button type="button" class="btn primary" data-crgo="1">${SDT.esc(o.go || 'Bring them along')} ›</button></div></div>`;
    document.body.appendChild(ov); SDT.sound.play('whoosh');
    let gone = false;
    const finish = () => { if (gone) return; gone = true; ov.remove(); busy = false; try { if (o.after) o.after(); } catch (e) { /* ignore */ } };
    const fly = () => {
      if (ov.classList.contains('flying')) return; ov.classList.add('flying');
      const pairs = all.map((it, i) => ({ el: ov.querySelector(`[data-cri="${i}"]`), to: (() => { try { return it.to && it.to(); } catch (e) { return null; } })() }));
      if (still) { pairs.forEach(p => p.to && p.to.classList.add('cr-land')); ov.querySelector('.cr-box').classList.add('fade'); pairs.forEach(p => { if (p.el) p.el.style.opacity = 0; }); setTimeout(finish, 700); return; }
      pairs.forEach(({ el, to }, i) => {
        if (!el) return; if (!to) { el.style.transition = 'opacity .3s'; el.style.opacity = 0; return; }
        const a = el.getBoundingClientRect(), b = to.getBoundingClientRect();
        el.style.transition = `transform .75s cubic-bezier(.3,1.2,.5,1) ${i * 0.07}s, opacity .3s ease ${0.6 + i * 0.07}s`;
        el.style.transformOrigin = 'top left';
        el.style.transform = `translate(${b.left - a.left}px,${b.top - a.top}px) scale(${Math.max(.25, b.width / Math.max(1, a.width))},${Math.max(.25, b.height / Math.max(1, a.height))})`;
        el.style.opacity = 0;
        setTimeout(() => to.classList.add('cr-land'), 700 + i * 70);
      });
      ov.querySelector('.cr-box').classList.add('fade');
      setTimeout(finish, 1300 + pairs.length * 70);
    };
    ov.addEventListener('click', e => { if (e.target.closest('[data-crgo]') || e.target === ov) fly(); });
    ov.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); fly(); } });
    setTimeout(() => { const b = ov.querySelector('[data-crgo]'); if (b) b.focus({ preventScroll: true }); }, 50);
  };
  /* Should a hand-off play on its own? Once per run and step; automated runs only when config.carry is 'force'. */
  SDT.carry.due = (S, key) => !((S.carried || {})[key]) && (!navigator.webdriver || SDT.config.carry === 'force');
  SDT.carry.mark = (S, key) => { S.carried = Object.assign({}, S.carried, { [key]: true }); };
  /* A non-functional target as a chip; shared by every hand-off. */
  SDT.carry.nfrs = (L, S, fid) => Object.entries(S.invest.cells || {}).filter(([c, t]) => t > 0 && c.split('|')[0] === fid).map(([c, t]) => { const q = L.qualities.find(x => x.id === c.split('|')[1]); return q ? { cell: c, fid, q, t, target: q.tiers[t - 1] } : null; }).filter(Boolean);
  /* The data targets (consistency, durability) an entity inherits from the requirements that store it; the strictest wins. */
  SDT.carry.entNfrs = (L, S, eid) => { const E = SDT.engine, out = []; E.buildable(L, S).forEach(fid => { if ((L.needs[fid] || []).includes(eid)) SDT.carry.nfrs(L, S, fid).filter(x => ['consist', 'durab'].includes(x.q.id)).forEach(x => { const o = out.find(y => y.q.id === x.q.id); if (!o) out.push(Object.assign({ from: [fid] }, x)); else { if (x.t > o.t) Object.assign(o, x, { from: o.from }); o.from.push(fid); } }); }); return out; };
  SDT.carry.chip = (x, cls) => `<span class="bpm-nfr ${cls || ''}" title="${SDT.esc(x.q.name)}: ${SDT.esc(x.target)}">${SDT.icon(x.q.icon || 'check', 12)} ${SDT.esc(x.q.name)} <b>${SDT.esc(x.target)}</b></span>`;
  /* A flowing hand-off (Dec 4: the card felt like a slide; things should flow into the next step).
     Pieces lift off from where they were on the last screen (SDT.carry.capture remembers where) and
     glide into their new home, one after another, with no overlay and nothing to press. Any tap
     finishes it at once. SDT.carry.flow({ items: [{ key, html, to: () => Element }], before, after }) */
  /* Core entities → API as one continuous move (Dec 4): the screen change itself morphs. The blueprint
     becomes the app, and each entity card travels into its resource in the app (View Transitions:
     the same name on the card before and on the resource after). Browsers without it get SDT.carry.flow. */
  SDT.carry.vtName = id => 'vte-' + String(id).replace(/[^a-zA-Z0-9_-]/g, '_');
  /* A copy of an element that looks the same anywhere: every node keeps its computed look. */
  const PROPS = ['display','flex-direction','flex-wrap','align-items','justify-content','gap','grid-template-columns','padding','padding-top','padding-right','padding-bottom','padding-left','margin','border','border-top','border-right','border-bottom','border-left','border-radius','background','background-color','background-image','color','font','font-family','font-size','font-weight','font-style','line-height','letter-spacing','text-transform','text-align','text-decoration','white-space','box-shadow','opacity','width','height','min-height','max-width','overflow','text-overflow','box-sizing','vertical-align','fill','stroke','list-style','outline'];
  function cloneStyled(el) {
    const c = el.cloneNode(true), a = [el, ...el.querySelectorAll('*')], b = [c, ...c.querySelectorAll('*')];
    a.forEach((n, i) => { const m = b[i]; if (!m || !m.style) return; const cs = getComputedStyle(n); m.style.cssText = PROPS.map(p => `${p}:${cs.getPropertyValue(p)}`).join(';'); m.removeAttribute('id'); ['data-act', 'data-mapent', 'data-hopen', 'data-hlink'].forEach(x => m.removeAttribute && m.removeAttribute(x)); });
    c.setAttribute('aria-hidden', 'true'); return c;
  }
  /* A seamless hand-off between two steps (Dec 4, the pattern for every step change):
     1) the Present dialog leaves; 2) a beat: what carries over lifts, with a caption;
     3) it stays on screen on a layer of its own while the step area fades out, the next step renders
        and fades in; 4) each piece merges into its new home, one after another.
     spec: { sources: () => [{ key, el }], target: key => Element, cap1, cap2, beforeRender, afterRender, done } */
  /* Landing (Dec 5: "the entity doesn't land perfectly in its spot"): the card reshapes into its new home rather than
     shrinking into it. Every frame reads where the home is now (so a scroll mid-flight cannot make it miss), the card
     travels on an arc while its box takes the home's exact size, its own content fades out and a copy of the home
     fades in, so the last frame is the home itself, to the pixel. */
  function land(g, to, done) {
    const a = g.getBoundingClientRect(), chip = cloneStyled(to), kids = [...g.children];
    chip.classList.remove('crk-pending', 'cr-land', 'crk-lift', 'crk-in', 'crk-wait');
    Object.assign(chip.style, { position: 'absolute', left: '0', top: '0', width: '100%', height: '100%', margin: '0', opacity: '0', transform: 'none', boxSizing: 'border-box' });
    Object.assign(g.style, { transform: 'none', left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px', boxSizing: 'border-box', overflow: 'hidden' });
    g.appendChild(chip);
    const t0 = performance.now(), D = 950, ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, cl = v => Math.max(0, Math.min(1, v));
    let faded = false;
    const step = now => {
      if (!g.isConnected) { done(); return; }
      const t = cl((now - t0) / D), e = ease(t), b = to.getBoundingClientRect(), arc = Math.min(90, Math.hypot(b.left - a.left, b.top - a.top) * .18) * Math.sin(Math.PI * e);
      g.style.left = (a.left + (b.left - a.left) * e) + 'px'; g.style.top = (a.top + (b.top - a.top) * e - arc) + 'px';
      g.style.width = (a.width + (b.width - a.width) * e) + 'px'; g.style.height = (a.height + (b.height - a.height) * e) + 'px';
      kids.forEach(k => { k.style.opacity = String(1 - cl((e - .25) / .4)); });
      chip.style.opacity = String(cl((e - .45) / .35));
      if (!faded && e > .7) { faded = true; g.style.transition = 'background-color .2s, border-color .2s, box-shadow .2s'; g.style.background = 'transparent'; g.style.borderColor = 'transparent'; g.style.boxShadow = 'none'; }
      if (t < 1) requestAnimationFrame(step); else { g.remove(); done(); }
    };
    requestAnimationFrame(step);
  }
  /* Hard rule (Dec 5): no step change is a cut. When nothing carries over (going back, a jump from the step
     tabs, a refine), the step still fades out and the next fades in. A full-screen step fades on its own, so the
     page under it never flashes. */
  SDT.carry.fade = function (render) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || (navigator.webdriver && SDT.config.carry !== 'force')) { render(); return false; }
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const fixedIn = st => st && [...st.querySelectorAll(':scope > *')].find(el => getComputedStyle(el).position === 'fixed' && el.getBoundingClientRect().height > innerHeight * .6);
    const areas = () => ['#stage', '#scene'].map(q => document.querySelector(q)).filter(Boolean);
    return (async () => {
      SDT.carry.fading = true;
      const st = document.querySelector('#stage'), old = fixedIn(st);
      const hideUnder = full => [...st.querySelectorAll(':scope > *')].filter(el => el !== full).concat([document.getElementById('scene')]).filter(Boolean);
      if (old) { hideUnder(old).forEach(el => { el.style.visibility = 'hidden'; }); old.style.transition = 'opacity .3s ease'; old.style.opacity = '0'; }
      else areas().forEach(el => { el.style.transition = 'opacity .3s ease'; el.style.opacity = '0'; });
      await wait(320);
      areas().forEach(el => { el.style.visibility = ''; });
      render();
      const full = fixedIn(document.querySelector('#stage')), under = full ? hideUnder(full) : [];
      under.forEach(el => { el.style.visibility = 'hidden'; });
      const fadeIn = full ? [full] : areas();
      areas().forEach(el => { el.style.transition = 'none'; el.style.opacity = full && el.id === 'stage' ? '1' : '0'; });
      if (full) { full.style.transition = 'none'; full.style.opacity = '0'; }
      await wait(30);
      fadeIn.forEach(el => { el.style.transition = 'opacity .45s ease'; el.style.opacity = '1'; });
      await wait(480);
      fadeIn.concat(areas()).forEach(el => { el.style.transition = ''; el.style.opacity = ''; });
      under.forEach(el => { el.style.visibility = ''; });
      SDT.carry.fading = false;
    })();
  };
  SDT.carry.specs = {};
  SDT.carry.morph = function (ui, render, spec) {
    if (!spec || matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    const vis = el => { const r = el.getBoundingClientRect(); return r.width > 4 && r.height > 4 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth; };
    { const all = (spec.sources() || []).filter(x => x.el && x.el.getBoundingClientRect().width > 2), f = all[0]; if (f) { const rr = f.el.getBoundingClientRect(); if ((rr.top < 60 || rr.bottom > innerHeight - 90) && rr.height < innerHeight * .6) f.el.scrollIntoView({ block: 'center' }); } }
    const src = (spec.sources() || []).filter(x => x.el && vis(x.el)); if (!src.length) return false;
    const wait = ms => new Promise(r => setTimeout(r, ms)), cap = (t, cls) => { const c = document.createElement('div'); c.className = 'vt-cap ' + (cls || ''); c.setAttribute('role', 'status'); c.innerHTML = t; document.documentElement.appendChild(c); return c; };
    return (async () => {
      for (let i = 0; i < 20 && document.querySelector('.modal-back'); i++) await wait(40);
      await wait(150);
      /* the beat */
      src.forEach((x, i) => { x.el.classList.add('crk-lift'); x.el.style.setProperty('--d', (i * 0.1) + 's'); });
      const c1 = cap(typeof spec.cap1 === 'function' ? spec.cap1() : spec.cap1); SDT.sound.play('whoosh'); await wait(1000);
      /* they stay; the page changes underneath */
      const keep = document.createElement('div'); keep.className = 'crk2'; keep.setAttribute('aria-hidden', 'true');
      const ghosts = src.map(x => { const r = x.el.getBoundingClientRect(), g = cloneStyled(x.el); g.classList.add('crk-g'); g.style.position = 'fixed'; g.style.left = r.left + 'px'; g.style.top = r.top + 'px'; g.style.width = r.width + 'px'; g.style.height = r.height + 'px'; g.style.margin = '0'; g.style.transform = 'translateY(-6px) scale(1.03)'; keep.appendChild(g); return { key: x.key, g }; });
      document.documentElement.appendChild(keep);
      SDT.carry.morphing = true;
      const areas = () => ['#stage', '#scene'].map(q => document.querySelector(q)).filter(Boolean);
      /* Leaving a full-screen step (the Core entities quest): fade the quest itself. Fading #stage would make it a
         stacking context and drop the fixed quest under the room column, so the page behind flashed up (Dec 5). */
      const stage0 = document.querySelector('#stage'), fixedIn = st => st && [...st.querySelectorAll(':scope > *')].find(el => getComputedStyle(el).position === 'fixed' && el.getBoundingClientRect().height > innerHeight * .6);
      const fullOld = fixedIn(stage0);
      if (fullOld) {
        [...stage0.querySelectorAll(':scope > *')].filter(el => el !== fullOld).concat([document.getElementById('scene')]).filter(Boolean).forEach(el => { el.style.visibility = 'hidden'; });
        fullOld.style.transition = 'opacity .55s ease'; fullOld.style.opacity = '0';
      } else areas().forEach(el => { el.style.transition = 'opacity .55s ease'; el.style.opacity = '0'; });
      c1.classList.add('out'); await wait(600); c1.remove();
      if (fullOld) { areas().forEach(el => { el.style.transition = 'none'; el.style.opacity = '0'; el.style.visibility = ''; }); }
      try { if (spec.beforeRender) spec.beforeRender(); } catch (e) { /* ignore */ }
      render();
      try { if (spec.afterRender) spec.afterRender(); } catch (e) { /* ignore */ }
      const pend = ghosts.map(x => { const t = spec.target(x.key); if (t) t.classList.add('crk-pending'); return t; });
      const stage = document.querySelector('#stage'), full = stage && [...stage.querySelectorAll(':scope > *')].find(el => getComputedStyle(el).position === 'fixed' && el.getBoundingClientRect().height > innerHeight * .6);
      const fadeIn = full ? [full] : areas();
      /* A full-screen step (the Core entities quest) fades in over nothing: what lies under it stays hidden until it is in. */
      const under = full ? [...stage.querySelectorAll(':scope > *')].filter(el => el !== full).concat([document.getElementById('ceo')]).filter(Boolean) : [];
      under.forEach(el => { el.style.visibility = 'hidden'; });
      if (full) { full.style.transition = 'none'; full.style.opacity = '0'; areas().forEach(el => { el.style.transition = 'none'; el.style.opacity = el.id === 'stage' ? '1' : '0'; }); }
      else areas().forEach(el => { el.style.transition = 'none'; el.style.opacity = '0'; });
      await wait(30);
      fadeIn.forEach(el => { el.style.transition = 'opacity .7s ease'; el.style.opacity = '1'; });
      await wait(750);
      fadeIn.forEach(el => { el.style.transition = ''; el.style.opacity = ''; });
      under.forEach(el => { el.style.visibility = ''; });
      areas().forEach(el => { el.style.transition = ''; el.style.opacity = ''; });
      await wait(200);
      /* each merges into its new home */
      const c2 = cap(typeof spec.cap2 === 'function' ? spec.cap2() : spec.cap2, 'done');
      await Promise.all(ghosts.map(({ key, g }, i) => new Promise(ok => {
        const to = spec.target(key); if (!to) { g.style.transition = 'opacity .4s'; g.style.opacity = '0'; setTimeout(() => { g.remove(); ok(); }, 420); return; }
        if (i === 0 && to.scrollIntoView) { const r0 = to.getBoundingClientRect(); if (r0.bottom > innerHeight || r0.top < 0) to.scrollIntoView({ block: 'center' }); }
        setTimeout(() => land(g, to, () => { to.classList.remove('crk-pending'); to.classList.add('cr-land'); SDT.sound.play('pop'); ok(); }), i * Math.max(90, Math.min(220, 1400 / ghosts.length)));
      })));
      pend.forEach(t => t && t.classList.remove('crk-pending')); document.querySelectorAll('.crk-pending').forEach(t => t.classList.remove('crk-pending'));
      keep.remove(); SDT.carry.morphing = false;
      try { if (spec.done) spec.done(); } catch (e) { /* ignore */ }
      setTimeout(() => { c2.classList.add('out'); setTimeout(() => c2.remove(), 400); }, 1500);
    })();
  };
  /* Every step change, one recipe each: what carries over, and where it lands. */
  {
    const $$ = q => [...document.querySelectorAll(q)], esc = v => CSS.escape(v);
    const shown = el => { const r = el.getBoundingClientRect(); return r.width > 2 && r.height > 2; };
    const $ = q => { const all = $$(q); return all.find(shown) || all[0] || null; };
    const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b);
    SDT.carry.specs['questions>pitches'] = () => ({
      sources: () => $$('#stage .opt.asked[data-qid]').map(el => ({ key: el.dataset.qid, el })),
      cap1: () => `✋ Bringing your ${plural($$('#stage .opt.asked[data-qid]').length, 'answer', 'answers')} to the requirements…`,
      cap2: '✓ What you learned stays with you. Now decide what ships',
      afterRender: () => { const d = $('.memo-asked'); if (d) d.open = true; },
      done: () => setTimeout(() => { const c = $('#stage .fcard[data-f]'); if (!c) return; const r = c.getBoundingClientRect(); if (r.top > innerHeight - 160 || r.top < 0) c.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }, 700),
      target: k => { const li = $(`.memo-asked li[data-askq="${esc(k)}"]`); return li && shown(li) ? li : $('.memo-asked summary'); }
    });
    /* Quick has no Non-functional step: the requirements go straight onto the blueprint. */
    SDT.carry.specs['scope>model'] = ui => ({
      sources: () => $$('.fcard.in-road[data-f]').filter(shown).map(el => ({ key: el.dataset.f, el })),
      cap1: '📋 Taking your functional requirements to the blueprint…',
      cap2: '✓ Each requirement is on the blueprint. Find what it stores',
      beforeRender: () => { SDT.carry.mark(ui.S, 'model'); if (SDT.modelFit) SDT.modelFit(true); },
      done: () => setTimeout(() => { if (SDT.modelFit) SDT.modelFit(false); }, 900),
      target: k => $(`.bpm-req[data-mid="r:${esc(k)}"]`)
    });
    /* Launch day's results become the report: the day's revenue lands on the profit, handled and outages on the stars. */
    SDT.carry.specs['launch>report'] = () => ({
      sources: () => [['profit', '.lx-rev'], ['stars', '.lx-ok'], ['stars2', '.lx-no']].map(([key, q]) => { const e = $(q); return { key, el: e && (e.closest('.lx-m') || e) }; }).filter(x => x.el && shown(x.el)),
      cap1: '📊 Taking launch day to the report…',
      cap2: '✓ Here is how your design did',
      target: k => k === 'profit' ? $('.profit') : ($('.stars') || $('.stamp-big'))
    });
    SDT.carry.specs['scope>invest'] = () => ({
      sources: () => $$('.fcard.in-road[data-f]').map(el => ({ key: el.dataset.f, el })),
      cap1: () => `📋 Taking your functional requirements to the board…`,
      cap2: '✓ Each one now needs its promises: how fast, how big, how safe',
      target: k => $(`.rowcard[data-rowf="${esc(k)}"]`)
    });
    SDT.carry.specs['invest>model'] = ui => ({
      /* The functional requirements travel too (Dec 4: "the requirements don't smoothly flow to the entities page"): each row label lands on its sticky note, then its promises land on it. */
      sources: () => { const seen = new Set(), on = ui.S.invest.cells || {}; const reqs = $$('#stage .rowcard[data-rowf]').filter(shown).filter(el => !seen.has('f:' + el.dataset.rowf) && seen.add('f:' + el.dataset.rowf)).map(el => ({ key: 'f:' + el.dataset.rowf, el })); return [...reqs, ...[...$$('.sp[data-cellref]').map(el => ({ key: el.dataset.cellref, el })), ...$$('.cell[data-cell]').filter(el => on[el.dataset.cell]).map(el => ({ key: el.dataset.cell, el }))].filter(x => on[x.key] && shown(x.el) && !seen.has(x.key) && seen.add(x.key))]; },
      cap1: () => `🎯 Taking your requirements and promises to the blueprint…`,
      cap2: '✓ Each requirement now wears its promises. Find what it stores',
      beforeRender: () => { SDT.carry.mark(ui.S, 'model'); if (SDT.modelFit) SDT.modelFit(true); },
      done: () => setTimeout(() => { if (SDT.modelFit) SDT.modelFit(false); }, 900),
      target: k => k.startsWith('f:') ? $(`.bpm-req[data-mid="r:${esc(k.slice(2))}"]`) : ($(`.bpm-req .bpm-nfr[data-cell="${esc(k)}"]`) || $(`.bpm-nfr[data-cell="${esc(k)}"]`))
    });
    SDT.carry.specs['model>api'] = ui => ({
      sources: () => $$('.bpm-ent[data-mapent]').map(el => ({ key: el.dataset.mapent, el })),
      cap1: () => `📦 Taking your ${plural($$('.bpm-ent[data-mapent]').length, 'core entity', 'core entities')} to the API…`,
      cap2: () => (SDT.apiWB && SDT.apiWB.picked && !SDT.apiWB.picked(ui.S)) ? "✓ Your core entities are your API's resources. Now choose how apps call them" : "✓ Your core entities become your API's resources",
      done: () => { const r = document.querySelector('#ap-style.ask'); if (r) { r.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); r.classList.add('nudge'); } },
      beforeRender: () => { SDT.carry.mark(ui.S, 'api'); SDT.carry.snap = null; if (SDT.apiWB && SDT.apiWB.openTab) SDT.apiWB.openTab('endpoints'); },
      target: k => $(`.ap-res [data-res="${esc(k)}"]`)
    });
    SDT.carry.specs['api>build'] = () => ({
      sources: () => { const rows = $$('.ap-req[data-rid]').filter(el => shown(el)); return rows.length ? rows.map(el => ({ key: el.dataset.rid, el })) : $$('.ap-phone').filter(shown).slice(0, 1).map(el => ({ key: '', el })); },
      cap1: '📱 Taking your app and its calls to the design…',
      cap2: '✓ Your app is the Client: every call starts here',
      target: k => (k && $(`.ha-req[data-hrow="${esc(k)}"]`)) || $('#board .bldg[data-id="internet"]')
    });
    SDT.carry.specs['build>launch'] = ui => ({
      sources: () => { const t = $$('.ha-tg i[data-tcell]').filter(shown).map(el => ({ key: el.dataset.tcell, el })); return t.length ? t : $$('.ha-open, .hld-app .ha-bar').filter(shown).slice(0, 1).map(el => ({ key: '', el })); },
      cap1: '🎯 Taking your promises to launch day…',
      cap2: '✓ These are the promises launch day will test',
      beforeRender: () => { SDT.carry.mark(ui.S, 'launch'); },
      target: k => (k && $(`.lx-prom [data-pcell="${esc(k)}"]`)) || $('.lx-prom') || $('.lx-open')
    });
  }
  SDT.carry.capture = () => { const out = {}; document.querySelectorAll('.bpm .bpm-ent[data-mapent]').forEach(el => { const r = el.getBoundingClientRect(); if (r.width && r.bottom > 0 && r.top < innerHeight) out[el.dataset.mapent] = { left: r.left, top: r.top, width: r.width, height: Math.min(r.height, 90) }; }); SDT.carry.snap = { at: Date.now(), ents: out }; };
  SDT.carry.flow = function (o) {
    if (busy) return; busy = true;
    try { if (o.before) o.before(); } catch (e) { /* keep going */ }
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches, snap = SDT.carry.snap && Date.now() - SDT.carry.snap.at < 600000 ? SDT.carry.snap.ents : {};
    const layer = document.createElement('div'); layer.className = 'cr-flow'; layer.setAttribute('aria-hidden', 'true'); document.body.appendChild(layer);
    const n = o.items.length; let done = false, timers = [];
    const finish = () => { if (done) return; done = true; timers.forEach(clearTimeout); layer.remove(); busy = false; removeEventListener('pointerdown', finish, true); removeEventListener('keydown', finish, true); try { if (o.after) o.after(); } catch (e) { /* ignore */ } };
    addEventListener('pointerdown', finish, true); addEventListener('keydown', finish, true);
    const pairs = o.items.map((it, i) => { const to = (() => { try { return it.to(); } catch (e) { return null; } })(); if (!to) return null;
      const b = to.getBoundingClientRect(), f = snap[it.key] || { left: Math.max(8, innerWidth * 0.06), top: innerHeight * 0.3 + i * 64, width: Math.min(220, innerWidth * 0.5), height: 56 };
      const el = document.createElement('div'); el.className = 'cr-ghost'; el.innerHTML = it.html; el.style.cssText = `left:${f.left}px;top:${f.top}px;width:${f.width}px;min-height:${f.height}px;`; layer.appendChild(el);
      return { el, to, f, b }; }).filter(Boolean);
    if (still || !pairs.length) { pairs.forEach(p => p.to.classList.add('cr-land')); timers.push(setTimeout(finish, 600)); return; }
    SDT.sound.play('whoosh');
    pairs.forEach((p, i) => {
      const dx = p.b.left + p.b.width / 2 - (p.f.left + p.f.width / 2), dy = p.b.top + p.b.height / 2 - (p.f.top + p.el.offsetHeight / 2), k = Math.max(.35, Math.min(1, p.b.width / p.f.width));
      p.el.style.transformOrigin = 'center';
      timers.push(setTimeout(() => {
        const a = p.el.animate([
          { transform: 'translate(0,0) scale(1)', boxShadow: '0 6px 0 #0b2440' },
          { transform: 'translate(0,-12px) scale(1.05)', boxShadow: '0 18px 30px rgba(0,0,0,.35)', offset: .18 },
          { transform: `translate(${dx * .5}px,${dy * .5 - 70}px) scale(${(1 + k) / 2})`, offset: .6 },
          { transform: `translate(${dx}px,${dy}px) scale(${k})`, opacity: 1, offset: .92 },
          { transform: `translate(${dx}px,${dy}px) scale(${k * .9})`, opacity: 0 }], { duration: 1050, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' });
        a.onfinish = () => { p.to.classList.add('cr-land'); SDT.sound.play('pop'); };
      }, 200 + i * 170));
    });
    timers.push(setTimeout(finish, 1400 + n * 170));
  };
})();
