/* The CEO's opening briefing: a full-screen moment that delivers the pitch in
   short beats, with typewriter text, a toy "babble" voice that works on every
   device, and a real voice where the platform offers one (claude.ai on desktop).
   Shown once when a game starts; replay any time from the pitch memo. */
(function () {
  const B = SDT.briefing = {};
  let tts = null, ttsTried = false, timer = null, typing = null, beat = 0, beats = [], useVoice = false;

  /* Fill {days} {cash} {team} from the level. */
  B.fill = (L, t) => String(t)
    .replace(/\{days1\}/g, L.days + 1).replace(/\{days\}/g, L.days)
    .replace(/\{cash\}/g, SDT.money(L.cash)).replace(/\{team\}/g, L.team ? L.team.start : 5)
    .replace(/\{designer\}/g, SDT.designer ? SDT.designer().name : 'Alex');

  async function getTts() {
    if (ttsTried) return tts;
    ttsTried = true;
    try { if (window.claude && claude.use) tts = await Promise.race([claude.use('tts'), new Promise(r => setTimeout(() => r(null), 3000))]); } catch (e) { tts = null; }
    return tts;
  }
  /* Toy babble: a blip per couple of letters, pitch rising when the CEO panics. */
  function babble(text, panic) {
    if (SDT.config.muted) return;
    let ac;
    try { ac = SDT.sound.ctx ? SDT.sound.ctx() : new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    if (!ac) return;
    if (ac.state === 'suspended') ac.resume();
    const vol = (SDT.config.volume == null ? 0.8 : SDT.config.volume) * 0.06;
    let t = ac.currentTime + 0.02;
    const letters = text.replace(/[^a-z]/gi, '');
    for (let i = 0; i < letters.length; i += 2) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'square';
      const base = panic ? 330 : 240;
      o.frequency.value = base + ((letters.charCodeAt(i) * 37) % 140);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      o.connect(g).connect(ac.destination);
      o.start(t); o.stop(t + 0.06);
      t += panic ? 0.055 : 0.07;
    }
  }
  function fx(kind) {
    const icons = { burst: 'bolt', store: 'store', cards: 'cart', clock: 'clock', spike: 'bolt', money: 'card' };
    return `<div class="bf-fx fx-${kind}">${SDT.icon(icons[kind] || 'star', 40)}</div>`;
  }
  /* First game ever: meet your designer. Name and look, both optional. */
  let draft = null, renamed = false;
  function setupHtml() {
    const d = draft, lk = SDT.designerLooks;
    const sw = (k, list) => `<div class="ds-row"><span class="bk">${k === 'body' ? 'Shirt' : k === 'skin' ? 'Skin' : 'Hair'}</span><div class="ds-sw">${list.map(c => `<button type="button" class="sw ${d[k] === c ? 'on' : ''}" data-ds="${k}:${c}" style="--c:${c}" aria-label="${k} ${c}"></button>`).join('')}</div></div>`;
    return `<div class="bf-stage ds-stage">
        <div class="bf-ceo hop" id="ds-face"><svg viewBox="-40 -60 80 100" aria-hidden="true">${SDT.drawCharacter('designer', 0, 0, 'happy')}</svg></div>
        <div class="bf-bubble ds-form"><div class="bf-name">Meet your designer</div>
          <p class="ds-lead">You'll follow them from the planning meeting to launch day.</p>
          <label class="ds-name">Name <input id="ds-name" type="text" maxlength="16" value="${SDT.esc(d.name)}" autocomplete="off" spellcheck="false"></label>
          ${sw('body', lk.body)}${sw('hair', lk.hair)}${sw('skin', lk.skin)}
          <p class="fine">Change this any time in Options.</p></div>
      </div>
      <div class="bf-btns">
        <button type="button" class="btn ghost small" data-bf="skip">Skip</button>
        <button type="button" class="btn primary" data-bf="next">That's me ›</button>
      </div>`;
  }
  function saveDesigner() {
    if (!draft) return;
    const nm = document.getElementById('ds-name');
    if (nm) draft.name = nm.value.trim().slice(0, 16) || 'Alex';
    SDT.setConfig({ designer: Object.assign({}, draft) });
    draft = null; renamed = true;
    beats = beats.map(b => Object.assign({}, b, { text: B.fill(SDT.ui.L, b.raw) }));
  }
  function render(L) {
    const el = document.getElementById('briefing');
    if (!el) return;   // the briefing was closed while the lobby walk played
    const b = beats[beat];
    if (b.setup) {
      el.className = 'briefing';
      el.innerHTML = setupHtml();
      const nm = document.getElementById('ds-name');
      if (nm) nm.oninput = () => { draft.name = nm.value; };
      return;
    }
    const panic = b.mood === 'sweat';
    el.className = 'briefing ' + (panic ? 'panic' : '');
    el.innerHTML = `<div class="bf-stage">
        ${panic ? '<div class="bf-alarm"></div>' : ''}
        <div class="bf-ceo ${panic ? 'shake' : 'hop'}"><svg viewBox="-40 -60 80 100" aria-hidden="true">${SDT.drawCharacter('ceo', 0, 0, b.mood || 'idle')}</svg></div>
        ${fx(b.fx)}
        <div class="bf-bubble" aria-live="polite"><div class="bf-name">${SDT.esc(SDT.charName('ceo'))}, CEO${SDT.scenes && SDT.scenes.on() ? ` <span class="bf-to">to ${SDT.esc(SDT.designer().name)}</span>` : ''}</div><p id="bf-text"></p></div>
        ${SDT.scenes && SDT.scenes.on() ? `<div class="bf-alex"><svg viewBox="-30 -46 60 76" aria-hidden="true">${SDT.drawCharacter('designer', 0, 0, panic ? 'sweat' : 'idle')}</svg></div>` : ''}
      </div>
      <div class="bf-dots">${beats.map((_, i) => `<i class="${i < beat ? 'done' : i === beat ? 'on' : ''}"></i>`).join('')}</div>
      <div class="bf-btns">
        <button type="button" class="btn ghost small" data-bf="skip">Skip</button>
        ${tts ? `<button type="button" class="btn small ${useVoice ? 'on' : ''}" data-bf="voice">${SDT.icon(useVoice ? 'sound' : 'mute', 16)} Read aloud</button>` : ''}
        <button type="button" class="btn primary" data-bf="next">${beat < beats.length - 1 ? 'Next ›' : 'Got it'}</button>
      </div>`;
    const full = b.text;
    const p = document.getElementById('bf-text');
    let i = 0;
    clearInterval(typing);
    const emph = (b.emph || []).map(x => B.fill(L, x));
    const paint = s => { let h = SDT.esc(s); emph.forEach(w => { const e = SDT.esc(w); if (h.includes(e)) h = h.split(e).join(`<mark>${e}</mark>`); }); return h; };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) p.innerHTML = paint(full);
    else typing = setInterval(() => { i += 2; p.innerHTML = paint(full.slice(0, i)); if (i >= full.length) clearInterval(typing); }, panic ? 22 : 30);
    if (useVoice && tts) tts.speak(full, { voice: 'rounded', rate: panic ? 1.15 : 1 }).catch(() => {});
    else babble(full, panic);
    if (panic) SDT.sound.play('alarm');
  }
  function next(L) {
    clearInterval(typing);
    if (beats[beat] && beats[beat].setup) {
      saveDesigner();
      const el = document.getElementById('briefing');
      if (SDT.walk && el) {
        el.style.visibility = 'hidden';
        SDT.walk.play('lobby', 'scope').then(() => { el.style.visibility = ''; if (beat < beats.length - 1) { beat++; render(L); } else close(L); });
        return;
      }
    }
    if (beat < beats.length - 1) { beat++; render(L); }
    else close(L);
  }
  function close(L) {
    clearInterval(typing); clearTimeout(timer);
    if (draft) saveDesigner();
    if (tts && useVoice) tts.stop().catch(() => {});
    const el = document.getElementById('briefing');
    if (el) { el.classList.add('out'); setTimeout(() => el.remove(), 350); }
    document.removeEventListener('keydown', onKey, true);
    if (SDT.ui.S) { SDT.ui.S.briefed = true; SDT.ui.save(); }
    SDT.sound.play('whoosh');
    const memo = document.querySelector('.pitchbar');
    if (memo) { memo.classList.remove('land'); void memo.offsetWidth; memo.classList.add('land'); }
    if (B.onClose) B.onClose();
    if (renamed && SDT.ui.S) { renamed = false; SDT.ui.render(true); }
  }
  function onKey(e) {
    if (!document.getElementById('briefing') || (SDT.walk && SDT.walk.busy())) return;
    if (e.target && e.target.id === 'ds-name' && e.key !== 'Enter') return;
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); next(SDT.ui.L); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(SDT.ui.L); }
  }

  B.show = async function (L) {
    L = L || SDT.ui.L;
    if (!L.briefing) return;
    const game = SDT.config.focus !== 'coach';
    beats = L.briefing.filter(b => game || (!b.designer && !/\{(days|cash|team)\}/.test(b.text))).map(b => Object.assign({}, b, { raw: b.text, text: B.fill(L, b.text) }));
    if (game && !SDT.config.designer && !(SDT.ui && SDT.ui.testing)) { draft = Object.assign({}, SDT.designer()); beats.unshift({ setup: true, text: '' }); }
    beat = 0;
    let el = document.getElementById('briefing');
    if (!el) { el = document.createElement('div'); el.id = 'briefing'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'The CEO\'s briefing'); document.body.appendChild(el); }
    el.onclick = e => {
      const ds = e.target.closest('[data-ds]');
      if (ds && draft) {
        const [k, c] = ds.dataset.ds.split(':'); draft[k] = c; SDT.sound.play('pop');
        const keep = SDT.config.designer; SDT.config.designer = draft;
        const face = document.getElementById('ds-face'); if (face) face.innerHTML = `<svg viewBox="-40 -60 80 100" aria-hidden="true">${SDT.drawCharacter('designer', 0, 0, 'happy')}</svg>`;
        SDT.config.designer = keep;
        el.querySelectorAll(`[data-ds^="${k}:"]`).forEach(b => b.classList.toggle('on', b === ds));
        return;
      }
      if (e.target.closest('.ds-form')) return;
      const t = e.target.closest('[data-bf]');
      if (!t) { if (e.target.closest('.bf-stage')) next(L); return; }
      if (t.dataset.bf === 'next') next(L);
      else if (t.dataset.bf === 'skip') close(L);
      else if (t.dataset.bf === 'voice') { useVoice = !useVoice; if (!useVoice && tts) tts.stop().catch(() => {}); render(L); }
    };
    document.addEventListener('keydown', onKey, true);
    render(L);
    if (!ttsTried) {
      await getTts();
      const btns = el.querySelector('.bf-btns');
      if (tts && btns && !btns.querySelector('[data-bf="voice"]')) btns.lastElementChild.insertAdjacentHTML('beforebegin', `<button type="button" class="btn small" data-bf="voice">${SDT.icon('mute', 16)} Read aloud</button>`);
    }
  };
})();
