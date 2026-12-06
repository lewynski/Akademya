/* Tool 8: Unit & Metric Converter */
(function () {
  const G = window.GEEK;
  const { $, esc } = G;

  const lin = (arr) => Object.fromEntries(arr.map(([k, label, f]) => [k, { label, to: (v) => v * f, from: (v) => v / f }]));
  const CATS = {
    Length: { icon: '📏', units: lin([['nm', 'nanometre (nm)', 1e-9], ['um', 'micrometre (µm)', 1e-6], ['mm', 'millimetre (mm)', 1e-3], ['cm', 'centimetre (cm)', 1e-2], ['m', 'metre (m)', 1], ['km', 'kilometre (km)', 1e3], ['in', 'inch (in)', 0.0254], ['ft', 'foot (ft)', 0.3048], ['yd', 'yard (yd)', 0.9144], ['mi', 'mile (mi)', 1609.344], ['nmi', 'nautical mile', 1852]]), def: ['m', 'ft'] },
    Mass: { icon: '⚖️', units: lin([['mg', 'milligram (mg)', 1e-6], ['g', 'gram (g)', 1e-3], ['kg', 'kilogram (kg)', 1], ['t', 'metric tonne (t)', 1000], ['oz', 'ounce (oz)', 0.028349523125], ['lb', 'pound (lb)', 0.45359237], ['st', 'stone (st)', 6.35029318]]), def: ['kg', 'lb'] },
    Temperature: { icon: '🌡️', units: { C: { label: 'Celsius (°C)', to: (v) => v + 273.15, from: (k) => k - 273.15 }, F: { label: 'Fahrenheit (°F)', to: (v) => ((v - 32) * 5) / 9 + 273.15, from: (k) => ((k - 273.15) * 9) / 5 + 32 }, K: { label: 'Kelvin (K)', to: (v) => v, from: (k) => k }, R: { label: 'Rankine (°R)', to: (v) => (v * 5) / 9, from: (k) => (k * 9) / 5 } }, def: ['C', 'F'] },
    Volume: { icon: '🧪', units: lin([['mL', 'millilitre (mL)', 1e-3], ['L', 'litre (L)', 1], ['m3', 'cubic metre (m³)', 1000], ['tsp', 'teaspoon (US)', 0.00492892159375], ['tbsp', 'tablespoon (US)', 0.01478676478125], ['floz', 'fluid ounce (US)', 0.0295735295625], ['cup', 'cup (US)', 0.2365882365], ['pt', 'pint (US)', 0.473176473], ['qt', 'quart (US)', 0.946352946], ['gal', 'gallon (US)', 3.785411784], ['galuk', 'gallon (UK)', 4.54609]]), def: ['L', 'gal'] },
    Area: { icon: '⬛', units: lin([['mm2', 'square millimetre', 1e-6], ['cm2', 'square centimetre', 1e-4], ['m2', 'square metre (m²)', 1], ['ha', 'hectare (ha)', 1e4], ['km2', 'square kilometre', 1e6], ['in2', 'square inch', 6.4516e-4], ['ft2', 'square foot', 0.09290304], ['yd2', 'square yard', 0.83612736], ['ac', 'acre', 4046.8564224], ['mi2', 'square mile', 2589988.110336]]), def: ['m2', 'ft2'] },
    Speed: { icon: '🚀', units: lin([['ms', 'metre/second (m/s)', 1], ['kmh', 'kilometre/hour (km/h)', 1 / 3.6], ['mph', 'mile/hour (mph)', 0.44704], ['kn', 'knot (kn)', 1852 / 3600], ['fts', 'foot/second (ft/s)', 0.3048], ['mach', 'Mach (at 15°C)', 340.294]]), def: ['kmh', 'mph'] },
    Time: { icon: '⏱️', units: lin([['ms', 'millisecond', 1e-3], ['s', 'second', 1], ['min', 'minute', 60], ['h', 'hour', 3600], ['d', 'day', 86400], ['wk', 'week', 604800], ['mo', 'month (30.44 d)', 2629800], ['yr', 'year (365.25 d)', 31557600]]), def: ['h', 'min'] },
    'Data size': { icon: '💾', units: lin([['bit', 'bit', 0.125], ['B', 'byte (B)', 1], ['KB', 'kilobyte (KB, 1000 B)', 1e3], ['MB', 'megabyte (MB)', 1e6], ['GB', 'gigabyte (GB)', 1e9], ['TB', 'terabyte (TB)', 1e12], ['KiB', 'kibibyte (KiB, 1024 B)', 1024], ['MiB', 'mebibyte (MiB)', 1048576], ['GiB', 'gibibyte (GiB)', 1073741824], ['TiB', 'tebibyte (TiB)', 1099511627776]]), def: ['GB', 'MB'] },
    Energy: { icon: '⚡', units: lin([['J', 'joule (J)', 1], ['kJ', 'kilojoule (kJ)', 1e3], ['cal', 'calorie (cal)', 4.184], ['kcal', 'kilocalorie (kcal)', 4184], ['Wh', 'watt-hour (Wh)', 3600], ['kWh', 'kilowatt-hour (kWh)', 3.6e6], ['BTU', 'BTU', 1055.05585262], ['eV', 'electronvolt (eV)', 1.602176634e-19], ['ftlb', 'foot-pound', 1.3558179483314004]]), def: ['kcal', 'kJ'] },
    Pressure: { icon: '🎈', units: lin([['Pa', 'pascal (Pa)', 1], ['kPa', 'kilopascal (kPa)', 1e3], ['bar', 'bar', 1e5], ['atm', 'atmosphere (atm)', 101325], ['psi', 'psi', 6894.757293168], ['mmHg', 'mmHg', 133.322387415], ['torr', 'torr', 101325 / 760]]), def: ['atm', 'psi'] },
    Power: { icon: '🔌', units: lin([['W', 'watt (W)', 1], ['kW', 'kilowatt (kW)', 1e3], ['MW', 'megawatt (MW)', 1e6], ['hp', 'horsepower (mechanical)', 745.69987158227], ['hpm', 'horsepower (metric)', 735.49875]]), def: ['kW', 'hp'] },
    Angle: { icon: '📐', units: lin([['deg', 'degree (°)', Math.PI / 180], ['rad', 'radian (rad)', 1], ['grad', 'gradian', Math.PI / 200], ['turn', 'turn', 2 * Math.PI], ['arcmin', 'arcminute (′)', Math.PI / 10800], ['arcsec', 'arcsecond (″)', Math.PI / 648000]]), def: ['deg', 'rad'] },
    'Fuel economy': { icon: '⛽', units: { kmL: { label: 'km per litre', to: (v) => v, from: (v) => v }, L100: { label: 'litres per 100 km', to: (v) => 100 / v, from: (v) => 100 / v }, mpg: { label: 'miles per gallon (US)', to: (v) => v * 0.425143707, from: (v) => v / 0.425143707 }, mpguk: { label: 'miles per gallon (UK)', to: (v) => v * 0.354006189, from: (v) => v / 0.354006189 } }, def: ['L100', 'mpg'] },
  };

  const fmt = (x) => {
    if (!isFinite(x)) return '—';
    if (x === 0) return '0';
    const a = Math.abs(x);
    if (a >= 1e15 || a < 1e-7) return x.toExponential(8).replace(/\.?0+e/, 'e');
    let s = parseFloat(x.toPrecision(12)).toString();
    const [i, d] = s.split('.');
    return i.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (d ? '.' + d : '');
  };

  G.register({
    id: 'units', title: 'Unit & Metric Converter', short: 'Unit Converter', cat: 'Math', icon: '📏',
    desc: 'Convert length, mass, temperature, volume, speed, data, energy and more — metric and imperial.',
    c: ['#22c55e', '#86efac', '#14532d'],
    render(root) {
      root.innerHTML = `<div class="panel"><div class="tabs" id="cats">${Object.entries(CATS).map(([k, v]) => `<button type="button" data-c="${k}">${v.icon} ${k}</button>`).join('')}</div>
        <div class="grid3" style="align-items:end">
          <label class="f">Value<input id="val" type="number" step="any" value="1"></label>
          <label class="f">From<select id="from"></select></label>
          <label class="f">To<select id="to"></select></label>
        </div>
        <div class="row" style="margin:12px 0"><button class="btn sm" id="swap">⇄ Swap</button></div>
        <div class="out" style="text-align:center"><div class="muted" id="eq"></div><div class="big" id="res"></div><button class="btn sm" id="cp" style="margin-top:8px">Copy result</button></div>
        <details open style="margin-top:14px"><summary>All conversions for this value</summary><table class="res" id="all" style="margin-top:8px;width:100%"></table></details></div>`;
      let cat = 'Length';
      const sel = (id) => $('#' + id, root);
      const fill = () => {
        const u = CATS[cat].units; const opts = Object.entries(u).map(([k, v]) => `<option value="${k}">${esc(v.label)}</option>`).join('');
        sel('from').innerHTML = opts; sel('to').innerHTML = opts; sel('from').value = CATS[cat].def[0]; sel('to').value = CATS[cat].def[1];
        G.$$('#cats button', root).forEach((b) => b.classList.toggle('on', b.dataset.c === cat));
        calc();
      };
      const conv = (v, f, t) => { const u = CATS[cat].units; return u[t].from(u[f].to(v)); };
      const calc = () => {
        const raw = sel('val').value; const v = parseFloat(raw); const u = CATS[cat].units; const f = sel('from').value, t = sel('to').value;
        if (raw === '' || isNaN(v)) { sel('res').textContent = '—'; sel('eq').textContent = 'Enter a number'; sel('all').innerHTML = ''; return; }
        if (cat === 'Temperature' && u[f].to(v) < 0) { sel('res').textContent = 'Below absolute zero'; sel('eq').textContent = ''; sel('all').innerHTML = ''; return; }
        if (cat === 'Fuel economy' && v <= 0) { sel('res').textContent = 'Must be > 0'; sel('eq').textContent = ''; sel('all').innerHTML = ''; return; }
        const r = conv(v, f, t);
        sel('eq').textContent = `${fmt(v)} ${u[f].label}  =`; sel('res').textContent = `${fmt(r)} ${(u[t].label.match(/\(([^)]+)\)/) || [, u[t].label])[1]}`;
        sel('all').innerHTML = Object.entries(u).map(([k, x]) => `<tr><td>${esc(x.label)}</td><td style="text-align:right;font-family:ui-monospace,Consolas,monospace">${fmt(conv(v, f, k))}</td></tr>`).join('');
      };
      G.$$('#cats button', root).forEach((b) => (b.onclick = () => { cat = b.dataset.c; fill(); }));
      ['val', 'from', 'to'].forEach((i) => { sel(i).oninput = calc; sel(i).onchange = calc; });
      sel('swap').onclick = () => { const a = sel('from').value; sel('from').value = sel('to').value; sel('to').value = a; calc(); };
      sel('cp').onclick = () => G.copy(sel('res').textContent);
      fill();
    },
  });
})();
