/* Use effects: what a part does when a request reaches it, and small sprite bursts around it.
   Shared by the High-level design walk and launch day. Adds .use to the building (the theme's
   moving pieces, c-* classes, animate on it) and draws short-lived sprites into the board's SVG.
   Reduced motion: nothing moves, nothing is drawn. */
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const r1 = v => Math.round(v * 10) / 10;
  function at(board, id) {
    const svg = board && board.querySelector('svg.board'), b = svg && svg.querySelector(`.bldg[data-id="${id}"]`);
    if (!b) return null;
    let bb; try { bb = b.getBBox(); } catch (e) { return null; }
    const kind = ((SDT.ui && SDT.ui.L && SDT.engine.nodes(SDT.ui.L, SDT.ui.S).find(n => n.id === id)) || {}).kind;
    const cat = kind === 'internet' ? 'client' : (SDT.get('component', kind) || {}).cat || 'service';
    return { svg, b, kind, cat, x: bb.x + bb.width / 2, gy: bb.y + bb.height - 10, ty: bb.y + 6, col: SDT.partColor ? SDT.partColor(kind) : '#43a047' };
  }
  function layer(svg, html, ms) {
    const g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'fx'); g.setAttribute('pointer-events', 'none'); g.setAttribute('aria-hidden', 'true');
    g.innerHTML = html; svg.appendChild(g); setTimeout(() => g.remove(), ms || 1700); return g;
  }
  const star = 'M0,-5L1.4,-1.4L5,0L1.4,1.4L0,5L-1.4,1.4L-5,0L-1.4,-1.4Z';
  const dot = r => `M${-r},0a${r},${r} 0 1 0 ${2 * r},0a${r},${r} 0 1 0 ${-2 * r},0`;
  /* n sparks flying out from x,y in the given colours */
  const burst = (x, y, cols, n, rad, delay) => { let s = ''; for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2 + 0.4, dx = Math.cos(a) * rad, dy = Math.sin(a) * rad * 0.62 - rad * 0.3;
    s += `<g transform="translate(${r1(x)} ${r1(y)})"><path class="fx-p" style="--dx:${r1(dx)}px;--dy:${r1(dy)}px;animation-delay:${(delay || 0) + (k % 3) * 0.04}s" d="${k % 2 ? dot(2.4) : star}" fill="${cols[k % cols.length]}"/></g>`; } return s; };
  const halo = (x, y, col, delay) => `<ellipse class="fx-halo" style="animation-delay:${delay || 0}s" cx="${r1(x)}" cy="${r1(y)}" rx="38" ry="19" fill="none" stroke="${col}" stroke-width="4"/><ellipse class="fx-glow" style="animation-delay:${delay || 0}s" cx="${r1(x)}" cy="${r1(y)}" rx="34" ry="16" fill="${col}"/>`;
  const at2 = (x, y, inner, cls, style) => `<g transform="translate(${r1(x)} ${r1(y)})"><g class="${cls}" style="${style || ''}">${inner}</g></g>`;
  const EXTRA = {
    client: (p, o) => o.ticket ? at2(p.x + 4, p.ty - 8, '<path d="M-12,-7h24v14h-24z" fill="#ffd27a" stroke="#c98a1e" stroke-width="1.2"/><path d="M-5,-7v14" stroke="#c98a1e" stroke-dasharray="2 2"/><path d="M0,-1h8M0,3h5" stroke="#c98a1e" stroke-width="1.4"/>', 'fx-rise') + burst(p.x, p.ty - 8, ['#ffd27a', '#fff'], 8, 26, 0.2) : '',
    edge: p => at2(p.x - 6, p.ty + 8, `<path d="${dot(6)}" fill="#e5484d" stroke="#7a1f22" stroke-width="1.2"/><path d="M-2,-1h.01M2,-1h.01" stroke="#fff" stroke-width="2" stroke-linecap="round"/><path d="M0,-6v-4" stroke="#7a1f22" stroke-width="1.4"/>`, 'fx-bot') + burst(p.x - 30, p.ty + 8, ['#e5484d', '#fff'], 6, 16, 0.55),
    gateway: p => at2(p.x, p.ty - 6, '<path d="M-8,1l5,5 11,-12" fill="none" stroke="#1e8a5c" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>', 'fx-rise', 'animation-delay:.25s'),
    service: p => [[-9, -26, 6], [3, -36, 8], [12, -24, 5]].map(([dx, dy, r], k) => `<g transform="translate(${r1(p.x - 4)} ${r1(p.ty + 6)})"><path class="fx-puff" style="--dx:${dx}px;--dy:${dy}px;animation-delay:${k * 0.12}s" d="${dot(r)}" fill="#fff"/></g>`).join(''),
    data: p => at2(p.x, p.ty, '<path d="M-10,-6h20v13h-20z" fill="#fff" stroke="#d9822a" stroke-width="1.5"/><path d="M-6,-2h12M-6,2h8" stroke="#d9822a" stroke-width="1.4"/>', 'fx-drop') + [0, 1, 2, 3, 4].map(k => `<g transform="translate(${r1(p.x - 36 + k * 7)} ${r1(p.ty - 26 - (k % 2) * 6)})"><path class="fx-p" style="--dx:${36 - k * 7}px;--dy:${22 + (k % 2) * 6}px;animation-delay:${k * 0.06}s" d="M-2,-2h4v4h-4z" fill="${['#fff', '#ffe27a', '#ff8a4c'][k % 3]}"/></g>`).join(''),
    blob: p => [0, 1, 2].map(i => at2(p.x - 10 + i * 10, p.ty - 2, '<path d="M-7,-5h14v10h-14z" fill="#ffd27a" stroke="#c98a1e" stroke-width="1.1"/><path d="M-7,0h14" stroke="#c98a1e"/>', 'fx-drop', `animation-delay:${i * 0.16}s`)).join(''),
    cache: p => at2(p.x, p.ty - 8, '<path d="M2,-12L-6,2h6l-2,10 8,-14h-6z" fill="#ffd166" stroke="#c98a1e" stroke-width="1.2" stroke-linejoin="round"/>', 'fx-rise'),
    queue: p => [0, 1, 2].map(i => `<g transform="translate(${r1(p.x - 22)} ${r1(p.ty + 4)})"><path class="fx-p" style="--dx:${44}px;--dy:${20}px;animation-delay:${i * 0.15}s" d="M-5,-3.5h10v7h-10zM-5,-3.5l5,4 5,-4" fill="#fff" stroke="#7e3fb0" stroke-width="1"/></g>`).join(''),
    realtime: p => halo(p.x, p.ty + 4, '#2cc0de', 0.15) + halo(p.x, p.ty + 4, '#2cc0de', 0.4),
    ops: () => ''
  };
  SDT.fx = {
    /* A request reaches a part: it reacts, a halo rings out, sparks fly, and its own sprite plays. */
    use(board, id, o) {
      o = o || {}; if (still()) return; const p = at(board, id); if (!p) return;
      p.b.classList.remove('use'); void p.b.getBBox(); p.b.classList.add('use');
      setTimeout(() => p.b.classList.remove('use'), 1600);
      layer(p.svg, halo(p.x, p.gy, p.col) + burst(p.x, p.ty - 4, [p.col, '#fff', '#ffe27a'], 10, 34, 0.1) + (EXTRA[p.cat] ? EXTRA[p.cat](p, o) : ''));
    },
    /* The whole walk worked: confetti and coins over the Client. */
    win(board, id) {
      if (still()) return; const p = at(board, id || 'internet'); if (!p) return;
      const cols = ['#ff8a4c', '#3ba3f2', '#ef5c93', '#8e7cf5', '#ffd27a', '#3bd48e'];
      layer(p.svg, halo(p.x, p.gy, '#2fbf71') + burst(p.x, p.ty - 6, cols, 18, 64, 0) + [0, 1, 2].map(k => at2(p.x - 14 + k * 14, p.ty - 4, `<path d="${dot(6.5)}" fill="#ffc93d" stroke="#c98a1e" stroke-width="1.4"/><path d="M0,-3v6" stroke="#c98a1e" stroke-width="1.4"/>`, 'fx-coin', `animation-delay:${k * 0.12}s`)).join(''), 2000);
    },
    /* It broke here: grey smoke and a shake. */
    fail(board, id) {
      if (still()) return; const p = at(board, id); if (!p) return;
      p.b.classList.remove('fxshake'); void p.b.getBBox(); p.b.classList.add('fxshake'); setTimeout(() => p.b.classList.remove('fxshake'), 1200);
      layer(p.svg, halo(p.x, p.gy, '#e53935') + [[-10, -30, 7], [4, -42, 9], [14, -28, 6], [-2, -50, 8]].map(([dx, dy, r], k) => `<g transform="translate(${r1(p.x)} ${r1(p.ty + 4)})"><path class="fx-puff" style="--dx:${dx}px;--dy:${dy}px;animation-delay:${k * 0.14}s" d="${dot(r)}" fill="#78909c"/></g>`).join(''), 2000);
    },
    /* An attacker turned away at the door. */
    blocked(board, id) {
      if (still()) return; const p = at(board, id); if (!p) return;
      layer(p.svg, EXTRA.edge(p) + `<circle class="fx-shield" cx="${r1(p.x)}" cy="${r1(p.ty + 10)}" r="22" fill="none" stroke="#9fd3ff" stroke-width="3"/>`, 1400);
    }
  };
})();
