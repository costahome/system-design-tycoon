/* Currencies. Game logic always works in base units (dollars of funding).
   A currency only changes how amounts read. Add one with SDT.define('currency', id, {...}). */
(function () {
  function compact(n, symbol, after) {
    const sign = n < 0 ? '-' : '';
    const a = Math.abs(n);
    let s;
    if (a >= 1e6) s = (a / 1e6).toFixed(a >= 1e7 ? 1 : 2).replace(/0+$/, '').replace(/\.$/, '') + 'M';
    else if (a >= 1e3) s = (a / 1e3).toFixed(a >= 1e4 ? 0 : 1) + 'k';
    else s = String(Math.round(a));
    s = s.replace(/\.0(?=[kM]?$)/, '');
    return after ? sign + s + ' ' + symbol : sign + symbol + s;
  }
  const full = (n, symbol, after) => {
    const s = Math.abs(Math.round(n)).toLocaleString('en-US');
    return (n < 0 ? '-' : '') + (after ? s + ' ' + symbol : symbol + s);
  };
  SDT.define('currency', 'funding', {
    name: 'Funding (dollars)',
    format: n => compact(n, '$'),
    full: n => full(n, '$')
  });
  SDT.define('currency', 'coins', {
    name: 'Build coins',
    format: n => compact(Math.round(n * 0.01), 'coins', true),
    full: n => full(n * 0.01, 'coins', true)
  });
  SDT.define('currency', 'euro', {
    name: 'Funding (euros)',
    format: n => compact(n, '€'),
    full: n => full(n, '€')
  });
})();
