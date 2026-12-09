/* Icon set: simple 24x24 line drawings. Swap or extend with SDT.define('icon', id, { d }). */
(function () {
  const I = (id, d) => SDT.define('icon', id, { d });
  I('paper', 'M6 3h9l4 4v14H6zM15 3v4h4M9 11h7M9 14.5h7M9 18h4');
  I('move', 'M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3');
  I('expand', 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5');
  I('shrink', 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5');
  I('fit', 'M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8zM12 2v3M12 19v3M2 12h3M19 12h3');
  I('wrench', 'M14.7 6.3a4 4 0 0 0 5 5l-8.6 8.6a2.1 2.1 0 0 1-3-3zM14.7 6.3L17 4');
  I('link', 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1');
  I('chevron-down', 'M6 9l6 6 6-6');
  I('chevron-up', 'M6 15l6-6 6 6');
  I('map', 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15');
  I('grid', 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z');
  I('cart', 'M3 4h3l2.5 11h10L21 7H7M9 20a1 1 0 1 0 0.01 0M18 20a1 1 0 1 0 0.01 0');
  I('card', 'M3 6h18v12H3zM3 10h18M7 15h4');
  I('search', 'M10.5 4a6.5 6.5 0 1 1 0 13a6.5 6.5 0 0 1 0-13zM15.5 15.5L20 20');
  I('box', 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8');
  I('heart', 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z');
  I('star', 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z');
  I('spark', 'M12 3v6M12 15v6M3 12h6M15 12h6M6 6l3 3M15 15l3 3M18 6l-3 3M9 15l-3 3');
  I('users', 'M9 11a3.5 3.5 0 1 0 0-7a3.5 3.5 0 0 0 0 7zM2.5 20c.5-4 3.3-6 6.5-6s6 2 6.5 6M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14c2 .7 3.3 2.7 3.5 6');
  I('gift', 'M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-2-4-6-3-5 0M12 7c2-4 6-3 5 0');
  I('phone', 'M7 3h10v18H7zM11 18h2');
  I('pill', 'M10.6 19.4a4.2 4.2 0 0 1-6-6l8.8-8.8a4.2 4.2 0 0 1 6 6zM8.5 8.5l7 7');
  I('cross', 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z');
  I('clipboard', 'M9 4h6v3H9zM6 5.5h12V21H6zM9 11h6M9 15h6');
  I('chat', 'M4 5h16v11H9l-5 4z');
  I('store', 'M4 9l2-5h12l2 5M4 9h16v11H4zM10 20v-6h4v6');
  I('shield', 'M12 3l8 3v6c0 4.5-3.5 8-8 9-4.5-1-8-4.5-8-9V6z');
  I('bolt', 'M13 2L4 14h7l-1 8 9-12h-7z');
  I('fire', 'M12 21c-4 0-7-3-7-7 0-4 4-6 4-10 3 2 4 4 4 6 1-1 2-2 2-4 3 2 4 6 4 8 0 4-3 7-7 7z');
  I('bug', 'M9 8a3 3 0 0 1 6 0M7 10h10v5a5 5 0 0 1-10 0zM12 10v10M3 13h4M17 13h4M4 8l3 2M20 8l-3 2M4 19l3-2M20 19l-3-2');
  I('clock', 'M12 3a9 9 0 1 1 0 18a9 9 0 0 1 0-18zM12 7v5l3 2');
  I('refresh', 'M20 11A8 8 0 0 0 6 6L4 8M4 4v4h4M4 13a8 8 0 0 0 14 5l2-2M20 20v-4h-4');
  I('lock', 'M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3');
  I('globe', 'M12 3a9 9 0 1 1 0 18a9 9 0 0 1 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18');
  I('db', 'M5 6c0-1.7 3-3 7-3s7 1.3 7 3-3 3-7 3-7-1.3-7-3zM5 6v12c0 1.7 3 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3 3 7 3s7-1.3 7-3');
  I('gear', 'M12 9a3 3 0 1 1 0 6a3 3 0 0 1 0-6zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2');
  I('eye', 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 1 0 6a3 3 0 0 1 0-6z');
  I('arch', 'M4 20V10a8 8 0 0 1 16 0v10M9 20v-7a3 3 0 0 1 6 0v7');
  I('queue', 'M3 8h4v8H3zM10 8h4v8h-4zM17 8h4v8h-4z');
  I('pay', 'M3 6h18v12H3zM3 10h18M15 14h3');
  I('person', 'M12 11a4 4 0 1 0 0-8a4 4 0 0 0 0 8zM4 21c.5-5 3.5-7 8-7s7.5 2 8 7');
  I('check', 'M5 12l5 5 9-10');
  I('x', 'M6 6l12 12M18 6L6 18');
  I('sound', 'M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11');
  I('mute', 'M4 9h4l5-4v14l-5-4H4zM17 9l5 6M22 9l-5 6');
  I('settings', 'M4 7h10M18 7h2M4 17h4M12 17h8M14 4v6M8 14v6');

  SDT.icon = function (id, size, cls) {
    const ic = SDT.get('icon', id);
    if (!ic) return '';
    const s = size || 20;
    return `<svg class="ico ${cls || ''}" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ic.d}"/></svg>`;
  };
  /* Icon inside an SVG scene at a position. */
  SDT.iconAt = function (id, x, y, size, color) {
    const ic = SDT.get('icon', id);
    if (!ic) return '';
    const k = size / 24;
    return `<path d="${ic.d}" transform="translate(${x - size / 2} ${y - size / 2}) scale(${k})" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`;
  };
})();
