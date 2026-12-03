/*
 * lily.js — Ortak çiçek geometrisi (iki sayfa da bunu kullanır).
 *
 * Fikir: Her çiçek, renderer'dan bağımsız bir "parça listesi" (items) üretir.
 * Her parça bir SVG yol dizesi (d) + dolgu/kontur bilgisidir. Aynı liste
 *  - Sayfa 1'de SVG elemanlarına,
 *  - Sayfa 2'de Path2D ile canvas'a
 * çizilir. Böylece lilyum mantığı tek yerde durur.
 *
 * Parça biçimi:
 *   { d, z, fill?, stroke?, sw?, alpha?, mark? }
 *   fill: "#rrggbb" ya da { x1,y1,x2,y2, stops:[[ofs,"#rrggbb"],...] } (doğrusal degrade)
 *   z: derinlik (büyük = öne), mark: orta çizgi/benek gibi "işaret" bölgesi
 */
(function (global) {
  'use strict';

  // ---------- Seed'li rastgele sayı (mulberry32): aynı seed → aynı buket ----------
  function rng(seed) {
    let a = seed >>> 0;
    const next = function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    next.range = (lo, hi) => lo + (hi - lo) * next();
    next.pick = (arr) => arr[Math.floor(next() * arr.length)];
    return next;
  }

  // ---------- Renk yardımcıları ----------
  function hex2rgb(h) {
    const n = parseInt(h.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function rgb2hex(c) {
    return '#' + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  }
  function mix(a, b, t) {
    const A = hex2rgb(a), B = hex2rgb(b);
    return rgb2hex(A.map((v, i) => v + (B[i] - v) * t));
  }
  function shade(c, f) { return f >= 1 ? mix(c, '#ffffff', f - 1) : mix('#000000', c, f); }

  // ---------- Renk paleti: lilyum türleri ----------
  // base: taç yaprağının dibi (boğaz), main: gövde rengi, edge: kenar,
  // spot: benekler, midrib: orta çizgi (nektar oluğu), line: ince kontur
  const PALETTES = {
    stargazer:  { base: '#f7c6dc', main: '#c8186e', edge: '#fff0f6', spot: '#6e0624', midrib: '#9c0f4c', line: '#8a1048' },
    casablanca: { base: '#dbe9a8', main: '#fffaf0', edge: '#ffffff', spot: '#e6d7a8', midrib: '#cfe09a', line: '#c9bfa0' },
    asya:       { base: '#ffe680', main: '#ff9418', edge: '#ffc928', spot: '#5e300c', midrib: '#e2700a', line: '#b85e08' },
    kirmizi:    { base: '#ff6a3d', main: '#d8131f', edge: '#9a0c1e', spot: '#3c040c', midrib: '#8e0a18', line: '#6e0814' },
    bordo:      { base: '#c23a48', main: '#7c0c28', edge: '#4a0616', spot: '#220208', midrib: '#3e0412', line: '#300410' },
    // Tomurcuk rengi: yeşilden kreme
    bud:        { base: '#5f8f34', main: '#e8e3bd', edge: '#d6dca0', spot: '#5f8f34', midrib: '#7fa548', line: '#5c7a30' }
  };
  const GREEN = { stem: '#3f7a2c', leaf: '#2f6b2a', leafLight: '#5d9a3c', vein: '#9cc77a' };

  // ---------- 3B yardımcılar (ortografik izdüşüm) ----------
  // Görünüm: önce X ekseni etrafında eğim (tilt), sonra ekran düzleminde dönüş (roll).
  // tilt=0 → tam önden (yıldız), ~45° → 3/4, ~80° → yandan (boru/trompet).
  function viewer(tilt, roll, size, cx, cy) {
    const ca = Math.cos(tilt), sa = Math.sin(tilt), cb = Math.cos(roll), sb = Math.sin(roll);
    const rot = (p) => {
      const y1 = p[1] * ca - p[2] * sa, z1 = p[1] * sa + p[2] * ca;
      return [p[0] * cb - y1 * sb, p[0] * sb + y1 * cb, z1];
    };
    return {
      rot,
      proj: (p) => { const r = rot(p); return [cx + r[0] * size, cy + r[1] * size, r[2]]; }
    };
  }
  const f1 = (n) => Math.round(n * 10) / 10;
  function polyD(pts, close) {
    let d = 'M' + f1(pts[0][0]) + ' ' + f1(pts[0][1]);
    for (let i = 1; i < pts.length; i++) d += 'L' + f1(pts[i][0]) + ' ' + f1(pts[i][1]);
    return close ? d + 'Z' : d;
  }
  function circleD(x, y, r) {
    return 'M' + f1(x - r) + ' ' + f1(y) + 'a' + f1(r) + ' ' + f1(r) + ' 0 1 0 ' + f1(2 * r) + ' 0a' + f1(r) + ' ' + f1(r) + ' 0 1 0 ' + f1(-2 * r) + ' 0Z';
  }
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const ease = (t) => t * t * (3 - 2 * t);

  /* =====================================================================
   * drawLily — LİLYUM GEOMETRİSİ
   * opts: { x, y, size, tilt, roll, palette, open(0..1), grow(0..1), seed }
   *   open: 0 = kapalı tomurcuk (iğ şekli), 1 = tam açık ve geriye kıvrık
   *   grow: erciklerin uzama oranı
   * Dönüş: { items, attach:[x,y] }  (attach = sapın bağlandığı arka nokta)
   * ===================================================================== */
  function drawLily(o) {
    const R = rng(o.seed || 1);
    const P = PALETTES[o.palette] || PALETTES.casablanca;
    const open = clamp01(o.open == null ? 1 : o.open);
    const grow = clamp01(o.grow == null ? 1 : o.grow);
    const V = viewer(o.tilt || 0, o.roll || 0, o.size, o.x, o.y);
    const items = [];
    // Tomurcuktan çiçeğe geçerken renk de yeşil-kremden türün rengine kayar
    const colT = ease(clamp01(open * 1.6));
    const C = {};
    for (const k in P) C[k] = mix(PALETTES.bud[k], P[k], colT);

    const N = 18;          // taç yaprağı boyunca örnek sayısı
    const phase0 = R() * Math.PI * 2;

    // 6 taç yaprağı: çift indeksler dış katman (dar), tek indeksler iç katman (geniş); aralarında 60°
    for (let i = 0; i < 6; i++) {
      const inner = i % 2 === 1;
      // Taç yaprakları sırayla açılır (animasyonda küçük gecikme)
      const oi = ease(clamp01((open - i * 0.05) / 0.75));
      const phi = phase0 + i * Math.PI / 3 + R.range(-0.08, 0.08);
      const r = [Math.cos(phi), Math.sin(phi), 0], tau = [-Math.sin(phi), Math.cos(phi), 0];
      const L = (inner ? 1 : 0.97) * R.range(0.94, 1.04);
      const W = (inner ? 0.165 : 0.12) * (0.55 + 0.45 * oi); // yarı genişlik
      const recurve = R.range(2.0, 2.4);                       // uçtaki geri kıvrılma (radyan)
      const wavePh = R() * 6;

      // Orta hat: eğim açısı θ(t) dipte ~25° (boru), uca doğru ~140°'ye çıkar → geriye kıvrılır.
      // Kapalıyken θ küçük ve uçta negatif → uçlar birleşir, iğ şeklinde tomurcuk olur.
      const cl = [], tg = [];
      let rho = 0.045, z = 0;
      for (let s = 0; s <= N; s++) {
        const t = s / N;
        const thOpen = 0.42 + (recurve - 0.42) * Math.pow(t, 1.7);
        const thBud = 0.16 - 0.42 * t;
        const th = thBud + (thOpen - thBud) * oi;
        cl.push([r[0] * rho, r[1] * rho, z]);
        tg.push([r[0] * Math.sin(th), r[1] * Math.sin(th), Math.cos(th)]);
        rho += Math.sin(th) * L / N; z += Math.cos(th) * L / N;
      }
      // Genişlik profili: dipte dar (sap gibi), ~%35'te en geniş, uçta sivri (mızrak)
      const wAt = (t) => {
        const base = t < 0.33 ? 0.3 + 0.7 * Math.sin(t / 0.33 * Math.PI / 2) : Math.pow(Math.cos((t - 0.33) / 0.67 * Math.PI / 2), 0.85);
        return W * base * (1 + 0.07 * oi * Math.sin(t * 22 + wavePh)); // dalgalı kenar
      };
      const edge = (scale, tMax) => {
        const left = [], right = [];
        for (let s = 0; s <= N; s++) {
          const t = s / N * tMax, k = Math.round(t * N);
          const c = cl[Math.min(k, N)], w = wAt(t) * scale;
          left.push(V.proj([c[0] + tau[0] * w, c[1] + tau[1] * w, c[2]]));
          right.push(V.proj([c[0] - tau[0] * w, c[1] - tau[1] * w, c[2]]));
        }
        return left.concat(right.reverse());
      };
      // Derinlik ve yüz yönü (iç yüz izleyiciye bakıyor mu?) → gölgelendirme ve benekler
      const mid = 6, Tm = tg[mid];
      const nIn = [Tm[1] * tau[2] - Tm[2] * tau[1], Tm[2] * tau[0] - Tm[0] * tau[2], Tm[0] * tau[1] - Tm[1] * tau[0]];
      const facing = V.rot(nIn)[2];
      const light = facing >= 0 ? 1 + 0.06 * facing : 0.82 + 0.1 * (1 + facing);
      let zs = 0; for (const c of cl) zs += V.rot(c)[2];
      const zt = zs / cl.length + (inner ? 0.002 : 0);
      const b0 = V.proj(cl[0]), b1 = V.proj(cl[N]);
      const grad = (stops) => ({ x1: b0[0], y1: b0[1], x2: b1[0], y2: b1[1], stops });

      // 1) Dış katman: tam şekil, dipten kenar rengine (Stargazer'da beyaz kenar)
      items.push({ d: polyD(edge(1, 1), true), z: zt, stroke: shade(C.line, light), sw: o.size * 0.008,
        fill: grad([[0, shade(C.base, light)], [0.45, shade(C.edge, light)], [1, shade(C.edge, light)]]) });
      // 2) İç katman: daha dar şekil, dipten ana renge (açık/yeşilimsi dip)
      items.push({ d: polyD(edge(0.72, 0.94), true), z: zt + 1e-4,
        fill: grad([[0, shade(C.base, light)], [0.3, shade(C.main, light)], [1, shade(C.main, light * 0.96)]]) });
      // 3) Orta çizgi (nektar oluğu): dipten uca
      if (open > 0.15) {
        const mp = [];
        for (let s = 1; s <= N - 2; s++) mp.push(V.proj(cl[s]));
        items.push({ d: polyD(mp, false), z: zt + 2e-4, stroke: shade(C.midrib, light), sw: o.size * 0.018, alpha: clamp01((open - 0.15) * 3), mark: true });
      }
      // 4) Benekler: iç yarıda, boğaza yakın; sadece iç yüz görünüyorsa
      if (open > 0.4 && facing > -0.15) {
        const nSpots = 7 + Math.floor(R() * 5);
        for (let k = 0; k < nSpots; k++) {
          const t = R.range(0.1, 0.48), side = R.range(-0.75, 0.75) * wAt(t);
          if (Math.abs(side) < W * 0.12) continue; // orta çizginin üstüne düşmesin
          const c = cl[Math.round(t * N)];
          const p = V.proj([c[0] + tau[0] * side, c[1] + tau[1] * side, c[2]]);
          items.push({ d: circleD(p[0], p[1], o.size * R.range(0.011, 0.02) * (0.6 + 0.4 * Math.abs(facing))), z: zt + 3e-4,
            fill: C.spot, alpha: clamp01((open - 0.4) * 2.5), mark: true });
        }
      } else { R(); }
    }

    // Ercikler (6) ve dişicik (1): ince, hafif kavisli; uçta anter / 3 loblu tepecik
    if (open > 0.55 && grow > 0) {
      const stalk = (len, th0, th1, ang, steps) => {
        const r = [Math.cos(ang), Math.sin(ang), 0];
        const pts = []; let rho = 0, z = 0.02;
        for (let s = 0; s <= steps; s++) {
          const th = th0 + (th1 - th0) * (s / steps);
          pts.push([r[0] * rho, r[1] * rho, z]);
          rho += Math.sin(th) * len / steps; z += Math.cos(th) * len / steps;
        }
        return pts;
      };
      const zOf = (pts) => pts.reduce((a, p) => a + V.rot(p)[2], 0) / pts.length;
      for (let i = 0; i < 6; i++) {
        const ang = phase0 + i * Math.PI / 3 + Math.PI / 6 + R.range(-0.15, 0.15);
        const pts = stalk(0.72 * grow * R.range(0.92, 1.05), 0.15, R.range(0.6, 0.8), ang, 8);
        const zz = zOf(pts);
        items.push({ d: polyD(pts.map(V.proj), false), z: zz, stroke: mix(C.base, '#e8efc0', 0.4), sw: o.size * 0.014 });
        // Anter: uzunca, turuncu-kahverengi, sapa dik (T şeklinde)
        const tip = pts[pts.length - 1], tn = [-Math.sin(ang), Math.cos(ang), 0], al = 0.065 * grow;
        const a1 = V.proj([tip[0] + tn[0] * al, tip[1] + tn[1] * al, tip[2]]);
        const a2 = V.proj([tip[0] - tn[0] * al, tip[1] - tn[1] * al, tip[2]]);
        items.push({ d: 'M' + f1(a1[0]) + ' ' + f1(a1[1]) + 'L' + f1(a2[0]) + ' ' + f1(a2[1]), z: zz + 0.01,
          stroke: '#a8461a', sw: o.size * 0.045, cap: 'round' });
        items.push({ d: 'M' + f1(a1[0]) + ' ' + f1(a1[1]) + 'L' + f1(a2[0]) + ' ' + f1(a2[1]), z: zz + 0.011,
          stroke: '#d9742a', sw: o.size * 0.022, cap: 'round' });
      }
      // Dişicik: biraz daha uzun, ucunda 3 loblu tepecik
      const pp = stalk(0.86 * grow, 0.05, 0.3, phase0 + 1, 8), zz = zOf(pp) + 0.02;
      items.push({ d: polyD(pp.map(V.proj), false), z: zz, stroke: mix(C.base, '#cfe0a0', 0.5), sw: o.size * 0.02 });
      const tip = pp[pp.length - 1];
      for (let k = 0; k < 3; k++) {
        const a = k * Math.PI * 2 / 3, q = V.proj([tip[0] + Math.cos(a) * 0.025, tip[1] + Math.sin(a) * 0.025, tip[2]]);
        items.push({ d: circleD(q[0], q[1], o.size * 0.025), z: zz + 0.01, fill: '#8aa83a' });
      }
    }

    // Arka taraftaki yeşil çanak/sap bağlantısı (en arkada)
    const back = V.proj([0, 0, -0.22]), c0 = V.proj([0, 0, 0.02]);
    items.push({ d: 'M' + f1(back[0]) + ' ' + f1(back[1]) + 'L' + f1(c0[0]) + ' ' + f1(c0[1]), z: V.rot([0, 0, -0.1])[2] - 0.5,
      stroke: GREEN.stem, sw: o.size * 0.07, cap: 'round' });

    items.sort((a, b) => a.z - b.z); // derinliğe göre sırala (arkadan öne)
    return { items, attach: [back[0], back[1]] };
  }

  /* drawLilyLeaf — Lilyum yaprağı: dar, uzun, mızrak şeklinde, koyu parlak yeşil */
  function drawLilyLeaf(x, y, ang, len, wid, bend, grow, cols) {
    const G = cols || GREEN;
    const g = clamp01(grow == null ? 1 : grow), L = len * g, n = 14;
    const left = [], right = [], mid = [];
    for (let s = 0; s <= n; s++) {
      const t = s / n;
      const a = ang + bend * t * t;
      // Orta hat: hafif kavisli
      const px = x + Math.cos(ang) * L * t + Math.cos(ang + Math.PI / 2) * bend * L * 0.25 * t * t;
      const py = y + Math.sin(ang) * L * t + Math.sin(ang + Math.PI / 2) * bend * L * 0.25 * t * t;
      const w = wid * g * Math.sin(Math.PI * Math.pow(t, 0.75)) * (t < 0.98 ? 1 : 0);
      const nx = Math.cos(a + Math.PI / 2), ny = Math.sin(a + Math.PI / 2);
      left.push([px + nx * w, py + ny * w]); right.push([px - nx * w, py - ny * w]); mid.push([px, py]);
    }
    const e = mid[n];
    return [
      { d: polyD(left.concat(right.reverse()), true), stroke: G.line || '#1f4d1c', sw: 0.8,
        fill: { x1: x, y1: y, x2: e[0], y2: e[1], stops: [[0, G.leaf], [0.6, G.leafLight], [1, G.leaf]] } },
      { d: polyD(mid.slice(1, n - 1), false), stroke: G.vein, sw: 0.9, alpha: 0.7 }
    ];
  }

  /* drawDaisy — Papatya (karışık buket için yardımcı çiçek) */
  function drawDaisy(o) {
    const V = viewer(o.tilt || 0, o.roll || 0, o.size, o.x, o.y), R = rng(o.seed || 3), items = [];
    const n = 16, g = clamp01(o.open == null ? 1 : o.open);
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 + R.range(-0.05, 0.05), r = [Math.cos(a), Math.sin(a)], tn = [-r[1], r[0]];
      const pts = [];
      for (let s = 0; s <= 10; s++) {
        const t = s / 10, w = 0.085 * Math.sin(Math.PI * t), d = (0.12 + 0.88 * t) * g;
        const zz = -0.15 * t * t;
        pts.push([r[0] * d + tn[0] * w, r[1] * d + tn[1] * w, zz]);
      }
      for (let s = 10; s >= 0; s--) {
        const t = s / 10, w = 0.085 * Math.sin(Math.PI * t), d = (0.12 + 0.88 * t) * g;
        pts.push([r[0] * d - tn[0] * w, r[1] * d - tn[1] * w, -0.15 * t * t]);
      }
      items.push({ d: polyD(pts.map(V.proj), true), z: V.rot([r[0] * 0.5, r[1] * 0.5, -0.05])[2], fill: i % 2 ? '#ffffff' : '#f4f1ea', stroke: '#c9c2b0', sw: 0.6 });
    }
    const disk = [];
    for (let k = 0; k < 20; k++) { const a = k / 20 * Math.PI * 2; disk.push(V.proj([Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.04])); }
    items.sort((a, b) => a.z - b.z);
    items.push({ d: polyD(disk, true), z: 1, fill: { x1: disk[0][0], y1: disk[0][1], x2: disk[10][0], y2: disk[10][1], stops: [[0, '#ffd23a'], [1, '#d89a0e']] }, stroke: '#b07a08', sw: 0.6 });
    const back = V.proj([0, 0, -0.2]);
    return { items, attach: [back[0], back[1]] };
  }

  /* drawRose — Gül (üstten, katmanlı yapraklar; karışık buket için) */
  function drawRose(o) {
    const V = viewer(o.tilt || 0, o.roll || 0, o.size, o.x, o.y), R = rng(o.seed || 5), items = [];
    const col = o.color || '#c2304a', g = clamp01(o.open == null ? 1 : o.open);
    const rings = [[0.95, 5, -0.12], [0.72, 5, -0.04], [0.5, 4, 0.04], [0.3, 3, 0.1]];
    rings.forEach(([rad, cnt, zz], ri) => {
      const off = R() * 6;
      for (let k = 0; k < cnt; k++) {
        const a0 = off + k / cnt * Math.PI * 2, span = Math.PI * 2 / cnt * 1.25, pts = [];
        for (let s = 0; s <= 12; s++) {
          const a = a0 + span * s / 12, rr = rad * g * (0.92 + 0.08 * Math.sin(Math.PI * s / 12));
          pts.push([Math.cos(a) * rr, Math.sin(a) * rr, zz]);
        }
        for (let s = 12; s >= 0; s--) {
          const a = a0 + span * s / 12, rr = rad * g * 0.45;
          pts.push([Math.cos(a) * rr, Math.sin(a) * rr, zz + 0.05]);
        }
        const P = pts.map(V.proj), c0 = V.proj([0, 0, zz]), c1 = V.proj([Math.cos(a0 + span / 2) * rad, Math.sin(a0 + span / 2) * rad, zz]);
        items.push({ d: polyD(P, true), z: zz, stroke: shade(col, 0.55), sw: 0.7,
          fill: { x1: c0[0], y1: c0[1], x2: c1[0], y2: c1[1], stops: [[0, shade(col, 0.6 + ri * 0.05)], [1, shade(col, 1.12 - ri * 0.04)]] } });
      }
    });
    // Ortadaki sarmal
    const sp = [];
    for (let s = 0; s <= 30; s++) { const a = s * 0.5, rr = 0.03 + 0.007 * s; sp.push(V.proj([Math.cos(a) * rr * g, Math.sin(a) * rr * g, 0.18])); }
    items.push({ d: polyD(sp, false), z: 1, stroke: shade(col, 0.5), sw: o.size * 0.03 });
    const back = V.proj([0, 0, -0.3]);
    return { items, attach: [back[0], back[1]] };
  }

  /* drawGyp — Cipsofil (gelin duvağı) dalı: ince dallar + küçük beyaz noktalar */
  function drawGyp(x, y, ang, len, seed) {
    const R = rng(seed), items = [];
    const branch = (x0, y0, a, l, depth) => {
      const x1 = x0 + Math.cos(a) * l, y1 = y0 + Math.sin(a) * l;
      items.push({ d: 'M' + f1(x0) + ' ' + f1(y0) + 'L' + f1(x1) + ' ' + f1(y1), stroke: '#6d8f4a', sw: 1.1 });
      if (depth === 0) { items.push({ d: circleD(x1, y1, R.range(2.2, 3.4)), fill: '#fbf8f0', stroke: '#d8d2c0', sw: 0.4 }); return; }
      const k = 2 + Math.floor(R() * 2);
      for (let i = 0; i < k; i++) branch(x1, y1, a + R.range(-0.7, 0.7), l * R.range(0.5, 0.75), depth - 1);
    };
    branch(x, y, ang, len * 0.45, 3);
    return { items, attach: [x, y] };
  }

  // ---------- Canvas renderer (Sayfa 2 ve isteyen herkes için) ----------
  // override: verilirse tüm parçalar bu renkle (mark olanlar markColor ile) çizilir → maske üretimi
  function renderCanvas(ctx, items, override, markColor) {
    for (const it of items) {
      const p = new Path2D(it.d);
      ctx.globalAlpha = it.alpha == null ? 1 : it.alpha;
      const solid = override ? (it.mark ? markColor : override) : null;
      if (it.fill) {
        if (solid) ctx.fillStyle = solid;
        else if (typeof it.fill === 'string') ctx.fillStyle = it.fill;
        else {
          const g = ctx.createLinearGradient(it.fill.x1, it.fill.y1, it.fill.x2, it.fill.y2);
          it.fill.stops.forEach(s => g.addColorStop(s[0], s[1]));
          ctx.fillStyle = g;
        }
        ctx.fill(p);
      }
      if (it.stroke) {
        ctx.strokeStyle = solid || it.stroke;
        ctx.lineWidth = it.sw || 1;
        ctx.lineCap = it.cap || 'round';
        ctx.lineJoin = 'round';
        ctx.stroke(p);
      }
    }
    ctx.globalAlpha = 1;
  }

  // ---------- SVG renderer: parça listesini SVG işaretlemesine çevirir ----------
  let gid = 0;
  function renderSVG(items) {
    let defs = '', body = '';
    for (const it of items) {
      let fill = 'none';
      if (it.fill) {
        if (typeof it.fill === 'string') fill = it.fill;
        else {
          const id = 'lg' + (gid++);
          const f = it.fill;
          defs += '<linearGradient id="' + id + '" gradientUnits="userSpaceOnUse" x1="' + f1(f.x1) + '" y1="' + f1(f.y1) + '" x2="' + f1(f.x2) + '" y2="' + f1(f.y2) + '">' +
            f.stops.map(s => '<stop offset="' + s[0] + '" stop-color="' + s[1] + '"/>').join('') + '</linearGradient>';
          fill = 'url(#' + id + ')';
        }
      }
      body += '<path d="' + it.d + '" fill="' + fill + '"' +
        (it.stroke ? ' stroke="' + it.stroke + '" stroke-width="' + f1(it.sw || 1) + '" stroke-linecap="' + (it.cap || 'round') + '" stroke-linejoin="round"' : '') +
        (it.alpha != null && it.alpha < 1 ? ' opacity="' + it.alpha.toFixed(2) + '"' : '') + '/>';
    }
    if (gid > 1e6) gid = 0;
    return (defs ? '<defs>' + defs + '</defs>' : '') + body;
  }

  global.Lily = { rng, mix, shade, PALETTES, GREEN, drawLily, drawLilyLeaf, drawDaisy, drawRose, drawGyp, renderCanvas, renderSVG };
})(window);
