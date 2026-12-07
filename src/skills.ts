// Illustrative mini-demos for the Skills section. Every chart is a pure function of
// its controls' state, so the build pre-renders the default and the browser redraws
// on input. All data is synthetic and seeded: no study or patient data.

export type State = Record<string, number | string>;
export type Control =
  | { kind: 'range'; key: string; label: string; min: number; max: number; step: number; value: number; fmt?: (v: number) => string }
  | { kind: 'choice'; key: string; label: string; options: { value: string; label: string }[]; value: string }
  | { kind: 'snap'; key: string; label: string; value: number };
export interface Viz {
  label: string;
  controls: Control[];
  draw: (s: State) => { svg: string; readout: string };
}

/* ---------- helpers ---------- */

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}
const gauss = (r: () => number) => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r());
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const f = (n: number) => String(Math.round(n * 10) / 10);
const pct = (n: number) => `${Math.round(n * 100)}%`;
const signed = (n: number) => `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(2)}`;
const N = (v: number | string) => Number(v);

const svg = (w: number, h: number, label: string, body: string) =>
  `<svg class="sv" viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}">${body}</svg>`;
const line = (x1: number, y1: number, x2: number, y2: number, cls: string) =>
  `<line class="${cls}" x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}"/>`;
const text = (x: number, y: number, s: string, cls = 'sv-label', anchor = 'start', extra = '') =>
  `<text class="${cls}" x="${f(x)}" y="${f(y)}" text-anchor="${anchor}"${extra}>${s}</text>`;
const dot = (x: number, y: number, r: number, cls: string, extra = '') =>
  `<circle class="${cls}" cx="${f(x)}" cy="${f(y)}" r="${r}"${extra}/>`;
const path = (pts: [number, number][]) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('');

/** Standard normal CDF (Abramowitz–Stegun 7.1.26). */
function phi(x: number) {
  const t = 1 / (1 + 0.3275911 * Math.abs(x) / Math.SQRT2);
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-(x * x) / 2);
  return x >= 0 ? (1 + y) / 2 : (1 - y) / 2;
}
const ranks = (v: number[]) => {
  const order = v.map((x, i) => [x, i] as const).sort((a, b) => a[0] - b[0]);
  const r = new Array(v.length);
  order.forEach(([, i], k) => (r[i] = k + 1));
  return r as number[];
};
function pearson(a: number[], b: number[]) {
  const n = a.length;
  const ma = a.reduce((s, x) => s + x, 0) / n;
  const mb = b.reduce((s, x) => s + x, 0) / n;
  let sab = 0, saa = 0, sbb = 0;
  for (let i = 0; i < n; i++) {
    sab += (a[i] - ma) * (b[i] - mb);
    saa += (a[i] - ma) ** 2;
    sbb += (b[i] - mb) ** 2;
  }
  return sab / Math.sqrt(saa * sbb);
}
/** Up to six categorical colors, cycling. */
const kc = (k: number) => `sv-k${k % 6}`;

/* ---------- DESeq2: volcano plot ---------- */

const GENES = (() => {
  const r = rng(5);
  return Array.from({ length: 420 }, () => {
    const big = r() < 0.18;
    const lfc = clamp(gauss(r) * (big ? 1.9 : 0.55), -4.8, 4.8);
    const y = clamp(Math.abs(lfc) ** 1.5 * 2.1 + gauss(r) * 0.8 + (big ? 0.7 : 0), 0, 13.6);
    return { lfc, y };
  });
})();

const deseq2: Viz = {
  label: 'Volcano plot of illustrative genes',
  controls: [
    { kind: 'range', key: 'lfc', label: 'Fold-change cutoff (log2)', min: 0.5, max: 3, step: 0.25, value: 1, fmt: (v) => `±${v}` },
    {
      kind: 'choice', key: 'p', label: 'p-value cutoff', value: '0.01',
      options: [{ value: '0.05', label: '0.05' }, { value: '0.01', label: '0.01' }, { value: '0.001', label: '0.001' }],
    },
  ],
  draw(s) {
    const W = 400, H = 280, L = 42, R = 12, T = 14, B = 36;
    const sx = (v: number) => L + ((v + 5) / 10) * (W - L - R);
    const sy = (v: number) => H - B - (v / 16.5) * (H - B - T);
    const cut = N(s.lfc);
    const thr = -Math.log10(N(s.p));
    let up = 0, down = 0;
    const dots = GENES.map((g) => {
      const sig = g.y >= thr;
      const cls = sig && g.lfc >= cut ? (up++, 'sv-up') : sig && g.lfc <= -cut ? (down++, 'sv-down') : 'sv-ns';
      return dot(sx(g.lfc), sy(g.y), 3, `sv-pt ${cls}`);
    }).join('');
    const ticks = [-4, -2, 0, 2, 4].map((v) => text(sx(v), H - B + 14, String(v), 'sv-tick', 'middle')).join('')
      + [0, 5, 10].map((v) => text(L - 6, sy(v) + 4, String(v), 'sv-tick', 'end')).join('');
    const body = line(L, H - B, W - R, H - B, 'sv-axis') + line(L, T, L, H - B, 'sv-axis') + ticks
      + line(sx(-cut), T, sx(-cut), H - B, 'sv-thr') + line(sx(cut), T, sx(cut), H - B, 'sv-thr') + line(L, sy(thr), W - R, sy(thr), 'sv-thr')
      + dots
      + text(L + 6, T + 10, 'Lower in group B', 'sv-label sv-down-t') + text(W - R - 4, T + 10, 'Higher in group B', 'sv-label sv-up-t', 'end')
      + text((L + W - R) / 2, H - 4, 'log2 fold change', 'sv-axis-label', 'middle')
      + text(12, (T + H - B) / 2, '−log10 p-value', 'sv-axis-label', 'middle', ` transform="rotate(-90 12 ${(T + H - B) / 2})"`);
    return {
      svg: svg(W, H, this.label, body),
      readout: `${up} genes significantly up, ${down} down, ${GENES.length - up - down} unchanged (of ${GENES.length}).`,
    };
  },
};

/* ---------- Seurat: single cells clustered on a UMAP-style map ---------- */

const CELLS = (() => {
  const r = rng(17);
  const blobs: [number, number, number, number, number, number][] = [
    [-2.6, 1.3, 1.1, 0.55, 0.5, 110], [1.9, 2.0, 0.65, 1.0, -0.3, 80], [2.2, -1.6, 1.0, 0.5, 0.9, 70], [-1.3, -2.1, 0.8, 0.45, 0.2, 60],
  ];
  return blobs.flatMap(([cx, cy, sxx, syy, rot, n], k) =>
    Array.from({ length: n }, () => {
      const a = gauss(r) * sxx, b = gauss(r) * syy;
      const x = cx + a * Math.cos(rot) - b * Math.sin(rot);
      const y = cy + a * Math.sin(rot) + b * Math.cos(rot);
      const m = k === 2 ? clamp(0.75 + gauss(r) * 0.15, 0, 1) : clamp(0.05 + Math.abs(gauss(r)) * 0.1, 0, 1);
      return { x, y, k, m };
    }),
  );
})();

const seurat: Viz = {
  label: 'Single cells on a two-dimensional map, grouped into clusters',
  controls: [{
    kind: 'choice', key: 'color', label: 'Color cells by', value: 'cluster',
    options: [{ value: 'cluster', label: 'Cluster' }, { value: 'marker', label: 'Marker gene' }],
  }],
  draw(s) {
    const W = 400, H = 280;
    const sx = (v: number) => 20 + ((v + 5) / 10) * 360;
    const sy = (v: number) => 260 - ((v + 4) / 8) * 240;
    const byMarker = s.color === 'marker';
    const dots = CELLS.map((c) =>
      byMarker
        ? dot(sx(c.x), sy(c.y), 3.2, 'sv-pt sv-marker', ` style="opacity:${(0.12 + 0.88 * c.m).toFixed(2)}"`)
        : dot(sx(c.x), sy(c.y), 3.2, `sv-pt ${kc(c.k)}`),
    ).join('');
    const labels = byMarker ? '' : [0, 1, 2, 3].map((k) => {
      const list = CELLS.filter((c) => c.k === k);
      const mx = list.reduce((a, c) => a + c.x, 0) / list.length;
      const my = Math.max(...list.map((c) => c.y));
      return text(sx(mx), sy(my) - 8, `Cluster ${k + 1}`, 'sv-label sv-strong', 'middle');
    }).join('');
    const legend = byMarker ? text(380, 270, 'darker = more of the marker gene', 'sv-tick', 'end') : '';
    const body = dots + labels + legend + text(20, 274, 'UMAP 1 →', 'sv-tick') + text(8, 20, 'UMAP 2 ↑', 'sv-tick');
    return {
      svg: svg(W, H, this.label, body),
      readout: byMarker
        ? 'The marker gene is switched on almost only in cluster 3, which hints at what kind of cell that cluster is.'
        : `${CELLS.length} cells grouped into 4 clusters by similar gene expression.`,
    };
  },
};

/* ---------- fgsea: running enrichment score ---------- */

const RANKED = 60;
const METRIC = (() => {
  const r = rng(29);
  return Array.from({ length: RANKED }, (_, i) => 2.6 - (5.2 * i) / (RANKED - 1) + gauss(r) * 0.15).sort((a, b) => b - a);
})();
const SETS: Record<string, number[]> = {
  up: [0, 2, 3, 5, 7, 8, 11, 14, 18, 23, 31, 44],
  down: [0, 2, 3, 5, 7, 8, 11, 14, 18, 23, 31, 44].map((i) => RANKED - 1 - i),
  none: [3, 9, 16, 21, 27, 30, 36, 41, 47, 50, 55, 58],
};
function walk(hits: Set<number>, n: number) {
  const up = 1 / hits.size, dn = 1 / (n - hits.size);
  let run = 0, es = 0;
  const pts = [0];
  for (let i = 0; i < n; i++) {
    run += hits.has(i) ? up : -dn;
    pts.push(run);
    if (Math.abs(run) > Math.abs(es)) es = run;
  }
  return { pts, es };
}

const fgsea: Viz = {
  label: 'Running enrichment score along a ranked gene list',
  controls: [{
    kind: 'choice', key: 'set', label: 'Pathway', value: 'up',
    options: [{ value: 'up', label: 'Pathway A' }, { value: 'down', label: 'Pathway B' }, { value: 'none', label: 'Pathway C' }],
  }],
  draw(s) {
    const W = 400, H = 280, x0 = 26, x1 = 384;
    const xr = (i: number) => x0 + (i / RANKED) * (x1 - x0);
    const members = new Set(SETS[String(s.set)] ?? SETS.up);
    const { pts, es } = walk(members, RANKED);
    const ey = (v: number) => 86 - v * 64;
    const curve = path(pts.map((v, i) => [xr(i), ey(v)]));
    const peak = pts.findIndex((v) => v === es);
    const bars = METRIC.map((m, i) => {
      const y = 236, h = m * 11;
      return `<rect class="${m >= 0 ? 'sv-up' : 'sv-down'} sv-bar" x="${f(xr(i) + 0.5)}" y="${f(h >= 0 ? y - h : y)}" width="${f((x1 - x0) / RANKED - 1)}" height="${f(Math.abs(h))}"/>`;
    }).join('');
    const code = [...members].map((i) => line(xr(i + 0.5), 164, xr(i + 0.5), 194, 'sv-hit')).join('');
    const body = text(x0, 16, 'Running enrichment score', 'sv-axis-label')
      + line(x0, ey(0), x1, ey(0), 'sv-axis') + `<path class="sv-curve" d="${curve}"/>`
      + dot(xr(peak), ey(es), 4.5, 'sv-peak') + text(xr(peak) + (peak > 40 ? -8 : 8), ey(es) + (es >= 0 ? -6 : 14), `ES ${signed(es)}`, 'sv-label sv-strong', peak > 40 ? 'end' : 'start')
      + text(x0, 158, 'Genes in the pathway', 'sv-axis-label') + `<rect class="sv-frame" x="${x0}" y="164" width="${x1 - x0}" height="30"/>` + code
      + bars + text(x0, 276, 'All genes, ranked from most up → most down', 'sv-axis-label');
    const verdict = es > 0.4 ? 'its genes bunch near the top, so the pathway as a whole is up.'
      : es < -0.4 ? 'its genes bunch near the bottom, so the pathway as a whole is down.'
      : 'its genes are spread out, so there is no clear shift.';
    return { svg: svg(W, H, this.label, body), readout: `Enrichment score ${signed(es)}: ${verdict}` };
  },
};

/* ---------- ssGSEA: one score per sample ---------- */

const SS = (() => {
  const r = rng(61);
  const nG = 100;
  const sets = { a: [0, 15], b: [15, 30], c: [30, 45] } as const;
  const samples = Array.from({ length: 12 }, (_, s) => {
    const tumor = s < 6;
    const expr = Array.from({ length: nG }, (_, g) => gauss(r) + (tumor && g < 15 ? 1.3 : 0) + (tumor && g >= 15 && g < 30 ? -1.3 : 0));
    const order = expr.map((v, i) => [v, i] as const).sort((a, b) => b[0] - a[0]).map(([, i]) => i);
    const score = (lo: number, hi: number) => {
      const hits = new Set(order.map((g, rank) => (g >= lo && g < hi ? rank : -1)).filter((x) => x >= 0));
      const { pts } = walk(hits, nG);
      return pts.reduce((a, v) => a + v, 0) / nG; // integrated running sum, as ssGSEA does
    };
    return { tumor, a: score(...sets.a), b: score(...sets.b), c: score(...sets.c) };
  });
  return samples;
})();

const ssgsea: Viz = {
  label: 'Pathway score for each of 12 samples',
  controls: [{
    kind: 'choice', key: 'set', label: 'Pathway', value: 'a',
    options: [{ value: 'a', label: 'Pathway A' }, { value: 'b', label: 'Pathway B' }, { value: 'c', label: 'Pathway C' }],
  }],
  draw(s) {
    const W = 400, H = 280, x0 = 44, zero = 132;
    const key = (['a', 'b', 'c'].includes(String(s.set)) ? s.set : 'a') as 'a' | 'b' | 'c';
    const max = Math.max(...SS.flatMap((x) => [Math.abs(x.a), Math.abs(x.b), Math.abs(x.c)]));
    const bw = 22, gap = 6, groupGap = 24;
    const bx = (i: number) => x0 + i * (bw + gap) + (i >= 6 ? groupGap : 0);
    const bars = SS.map((x, i) => {
      const v = x[key];
      const h = (v / max) * 100;
      return `<rect class="sv-bar ${x.tumor ? 'sv-tumor' : 'sv-control'}" x="${f(bx(i))}" y="${f(h >= 0 ? zero - h : zero)}" width="${bw}" height="${f(Math.abs(h))}" rx="2"/>`;
    }).join('');
    const mean = (t: boolean) => SS.filter((x) => x.tumor === t).reduce((a, x) => a + x[key], 0) / 6;
    const mt = mean(true), mc = mean(false);
    const endX = bx(11) + bw;
    const body = line(x0 - 6, zero, endX + 6, zero, 'sv-axis')
      + text(x0 - 10, zero - 96, 'higher', 'sv-tick', 'end') + text(x0 - 10, zero + 104, 'lower', 'sv-tick', 'end')
      + bars
      + text((bx(0) + bx(5) + bw) / 2, 262, 'Tumor samples', 'sv-label sv-strong sv-tumor-t', 'middle')
      + text((bx(6) + bx(11) + bw) / 2, 262, 'Control samples', 'sv-label sv-strong sv-control-t', 'middle')
      + text(14, zero, 'Pathway score', 'sv-axis-label', 'middle', ` transform="rotate(-90 14 ${zero})"`);
    const diff = mt - mc;
    const verdict = diff > 0.08 ? 'higher in tumors' : diff < -0.08 ? 'lower in tumors' : 'about the same in both groups';
    return {
      svg: svg(W, H, this.label, body),
      readout: `Average score: tumors ${signed(mt)}, controls ${signed(mc)}. This pathway is ${verdict}.`,
    };
  },
};

/* ---------- Spearman correlation ---------- */

const SP = (() => {
  const r = rng(73);
  return Array.from({ length: 32 }, (_, i) => ({ x: (i + 0.5) / 32 + gauss(r) * 0.01, e: gauss(r) }));
})();

const spearman: Viz = {
  label: 'Scatter plot of two genes with their correlation',
  controls: [
    { kind: 'range', key: 'k', label: 'How tightly gene B tracks gene A', min: 0, max: 100, step: 1, value: 80, fmt: (v) => `${v}%` },
    { kind: 'choice', key: 'out', label: 'Outlier', value: 'off', options: [{ value: 'off', label: 'None' }, { value: 'on', label: 'Add one' }] },
  ],
  draw(s) {
    const W = 400, H = 280, L = 42, R = 14, T = 16, B = 34;
    const k = N(s.k) / 100;
    const xs = SP.map((p) => p.x);
    const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
    const sd = Math.sqrt(xs.reduce((a, b) => a + (b - mx) ** 2, 0) / xs.length);
    const ys = SP.map((p, i) => Math.exp(0.9 * (k * ((xs[i] - mx) / sd) + Math.sqrt(1 - k * k) * p.e)));
    const all = [...SP.map((p, i) => ({ x: xs[i], y: ys[i], hot: false }))];
    if (s.out === 'on') all.push({ x: 0.04, y: Math.max(...ys) * 1.6, hot: true });
    const ymax = Math.max(...all.map((p) => p.y)) * 1.05;
    const sx = (v: number) => L + v * (W - L - R);
    const sy = (v: number) => H - B - (v / ymax) * (H - B - T);
    const rho = pearson(ranks(all.map((p) => p.x)), ranks(all.map((p) => p.y)));
    const r = pearson(all.map((p) => p.x), all.map((p) => p.y));
    const body = line(L, H - B, W - R, H - B, 'sv-axis') + line(L, T, L, H - B, 'sv-axis')
      + all.map((p) => dot(sx(p.x), sy(p.y), p.hot ? 6 : 4.2, p.hot ? 'sv-pt sv-hot' : 'sv-pt sv-k0')).join('')
      + (s.out === 'on' ? text(sx(0.04) + 10, sy(all[all.length - 1].y) + 4, 'outlier', 'sv-label sv-strong') : '')
      + text(W - R - 4, T + 12, `Spearman ρ = ${rho.toFixed(2)}`, 'sv-label sv-strong', 'end')
      + text(W - R - 4, T + 28, `Pearson r = ${r.toFixed(2)}`, 'sv-label', 'end')
      + text((L + W - R) / 2, H - 8, 'Gene A expression →', 'sv-axis-label', 'middle')
      + text(14, (T + H - B) / 2, 'Gene B expression →', 'sv-axis-label', 'middle', ` transform="rotate(-90 14 ${(T + H - B) / 2})"`);
    return { svg: svg(W, H, this.label, body), readout: `Spearman ρ = ${rho.toFixed(2)} (rank-based) · Pearson r = ${r.toFixed(2)} (raw values).` };
  },
};

/* ---------- PCA ---------- */

const PCA = (() => {
  const r = rng(91);
  const rot = (28 * Math.PI) / 180;
  const pts = Array.from({ length: 70 }, () => {
    const a = gauss(r) * 1.55, b = gauss(r) * 0.42;
    return [a * Math.cos(rot) - b * Math.sin(rot), a * Math.sin(rot) + b * Math.cos(rot)] as [number, number];
  });
  const mx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const my = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  const c = pts.map(([x, y]) => [x - mx, y - my] as [number, number]);
  const cxx = c.reduce((s, p) => s + p[0] * p[0], 0) / c.length;
  const cyy = c.reduce((s, p) => s + p[1] * p[1], 0) / c.length;
  const cxy = c.reduce((s, p) => s + p[0] * p[1], 0) / c.length;
  const along = (deg: number) => {
    const t = (deg * Math.PI) / 180;
    return cxx * Math.cos(t) ** 2 + 2 * cxy * Math.cos(t) * Math.sin(t) + cyy * Math.sin(t) ** 2;
  };
  const pc1 = Math.round((((0.5 * Math.atan2(2 * cxy, cxx - cyy) * 180) / Math.PI) + 180) % 180);
  return { pts: c, along, total: cxx + cyy, pc1 };
})();

const pca: Viz = {
  label: 'Points with a rotating line showing how much spread it captures',
  controls: [
    { kind: 'range', key: 'deg', label: 'Rotate the line', min: 0, max: 179, step: 1, value: 110, fmt: (v) => `${Math.round(v)}°` },
    { kind: 'snap', key: 'deg', label: 'Snap to PC1', value: PCA.pc1 },
  ],
  draw(s) {
    const W = 400, H = 280, cx = 200, cy = 128, k = 46;
    const deg = N(s.deg);
    const t = (deg * Math.PI) / 180;
    const ux = Math.cos(t), uy = Math.sin(t);
    const P = (x: number, y: number): [number, number] => [cx + x * k, cy - y * k];
    const proj = PCA.pts.map(([x, y]) => {
      const d = x * ux + y * uy;
      const [ax, ay] = P(x, y);
      const [bx, by] = P(d * ux, d * uy);
      return { ax, ay, bx, by };
    });
    const share = PCA.along(deg) / PCA.total;
    const best = PCA.along(PCA.pc1) / PCA.total;
    const isPc1 = Math.abs(((deg - PCA.pc1 + 270) % 180) - 90) < 1.5;
    const [l1x, l1y] = P(-6 * ux, -6 * uy);
    const [l2x, l2y] = P(6 * ux, 6 * uy);
    const body = proj.map((p) => line(p.ax, p.ay, p.bx, p.by, 'sv-proj')).join('')
      + line(l1x, l1y, l2x, l2y, isPc1 ? 'sv-pc sv-pc--best' : 'sv-pc')
      + proj.map((p) => dot(p.ax, p.ay, 3.6, 'sv-pt sv-k0')).join('')
      + proj.map((p) => dot(p.bx, p.by, 2.2, 'sv-foot')).join('')
      + text(16, 252, 'Spread captured by this line', 'sv-axis-label')
      + `<rect class="sv-track" x="16" y="258" width="200" height="10" rx="5"/><rect class="sv-fill" x="16" y="258" width="${f(200 * share)}" height="10" rx="5"/>`
      + text(224, 267, pct(share), 'sv-label sv-strong')
      + (isPc1 ? text(384, 20, 'This is PC1', 'sv-label sv-strong', 'end') : '');
    return {
      svg: svg(W, H, this.label, body),
      readout: `This line captures ${pct(share)} of the spread. The best possible line, PC1, captures ${pct(best)}.`,
    };
  },
};

/* ---------- Hierarchical clustering ---------- */

const HC = (() => {
  const r = rng(107);
  const centers: [number, number, number][] = [[0.22, 0.72, 5], [0.72, 0.78, 4], [0.58, 0.24, 3]];
  const pts = centers.flatMap(([x, y, n]) => Array.from({ length: n }, () => [clamp(x + gauss(r) * 0.07, 0.04, 0.96), clamp(y + gauss(r) * 0.07, 0.04, 0.96)] as [number, number]));
  const d = (a: number, b: number) => Math.hypot(pts[a][0] - pts[b][0], pts[a][1] - pts[b][1]);
  // Average linkage. Node ids: 0..n-1 leaves, n.. merges.
  const members = new Map<number, number[]>(pts.map((_, i) => [i, [i]]));
  const merges: { a: number; b: number; h: number; id: number }[] = [];
  let next = pts.length;
  while (members.size > 1) {
    let best: [number, number, number] = [-1, -1, Infinity];
    const ids = [...members.keys()];
    for (let i = 0; i < ids.length; i++)
      for (let j = i + 1; j < ids.length; j++) {
        const A = members.get(ids[i])!, B = members.get(ids[j])!;
        const avg = A.reduce((s, a) => s + B.reduce((t, b) => t + d(a, b), 0), 0) / (A.length * B.length);
        if (avg < best[2]) best = [ids[i], ids[j], avg];
      }
    const [a, b, h] = best;
    members.set(next, [...members.get(a)!, ...members.get(b)!]);
    members.delete(a);
    members.delete(b);
    merges.push({ a, b, h, id: next++ });
  }
  const byId = new Map(merges.map((m) => [m.id, m]));
  const order: number[] = [];
  const visit = (id: number): void => {
    if (id < pts.length) order.push(id);
    else (visit(byId.get(id)!.a), visit(byId.get(id)!.b));
  };
  visit(merges[merges.length - 1].id);
  const maxH = merges[merges.length - 1].h * 1.08;
  const hs = merges.map((m) => m.h).sort((a, b) => b - a);
  const def = Math.round((((hs[1] + hs[2]) / 2) / maxH) * 100);
  return { pts, merges, byId, order, maxH, def };
})();

const hclust: Viz = {
  label: 'Samples and the tree that groups them, with a cut line',
  controls: [{ kind: 'range', key: 'cut', label: 'Cut height', min: 2, max: 100, step: 1, value: HC.def, fmt: (v) => `${v}%` }],
  draw(s) {
    const W = 400, H = 280;
    const cutH = (N(s.cut) / 100) * HC.maxH;
    const n = HC.pts.length;
    // Clusters = merges at or below the cut.
    const parent = Array.from({ length: n + HC.merges.length }, (_, i) => i);
    const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
    const leavesOf = (id: number): number[] => (id < n ? [id] : [...leavesOf(HC.byId.get(id)!.a), ...leavesOf(HC.byId.get(id)!.b)]);
    for (const m of HC.merges.filter((x) => x.h <= cutH)) {
      const ls = leavesOf(m.id);
      ls.forEach((l) => (parent[find(l)] = find(ls[0])));
    }
    const rootOf = HC.order.map((l) => find(l));
    const colorOf = new Map<number, number>();
    rootOf.forEach((r) => colorOf.has(r) || colorOf.set(r, colorOf.size));
    const leafColor = (l: number) => colorOf.get(find(l))!;
    const k = colorOf.size;

    const sx = (v: number) => 16 + v * 168;
    const sy = (v: number) => 252 - v * 228;
    const scatter = `<rect class="sv-frame" x="12" y="18" width="176" height="240" rx="6"/>`
      + HC.pts.map((p, i) => dot(sx(p[0]), sy(p[1]), 5.5, `sv-pt ${kc(leafColor(i))}`)).join('');

    const dx0 = 214, dx1 = 388, base = 252, top = 26;
    const lx = new Map(HC.order.map((l, i) => [l, dx0 + (i / (n - 1)) * (dx1 - dx0)]));
    const hy = (h: number) => base - (h / HC.maxH) * (base - top);
    const pos = new Map<number, [number, number]>(HC.order.map((l) => [l, [lx.get(l)!, base]]));
    let segs = '';
    for (const m of HC.merges) {
      const [ax, ay] = pos.get(m.a)!, [bx, by] = pos.get(m.b)!;
      const y = hy(m.h);
      const cls = m.h <= cutH ? `sv-tree ${kc(leafColor(leavesOf(m.id)[0]))}-s` : 'sv-tree';
      segs += line(ax, ay, ax, y, cls) + line(bx, by, bx, y, cls) + line(ax, y, bx, y, cls);
      pos.set(m.id, [(ax + bx) / 2, y]);
    }
    const leaves = HC.order.map((l) => dot(lx.get(l)!, base, 4, `sv-pt ${kc(leafColor(l))}`)).join('');
    const cy = hy(cutH);
    const body = scatter + segs + leaves + line(dx0 - 8, cy, dx1 + 6, cy, 'sv-cut') + text(dx1 + 6, cy - 5, 'cut', 'sv-label sv-strong', 'end')
      + text(16, 12, 'Samples', 'sv-axis-label') + text(dx0 - 8, 12, 'Tree (dendrogram)', 'sv-axis-label')
      + text(dx0 - 8, 272, 'taller joins = less similar', 'sv-tick');
    return { svg: svg(W, H, this.label, body), readout: `Cutting the tree here gives ${k} cluster${k === 1 ? '' : 's'}.` };
  },
};

/* ---------- Machine learning: random forest ---------- */

type Tree = { f: number; t: number; lo: Tree; hi: Tree } | { p: number };
const RF = (() => {
  const r = rng(41);
  const pts = Array.from({ length: 80 }, () => {
    const x = r(), y = r();
    let c = (x - 0.62) ** 2 + ((y - 0.55) * 1.2) ** 2 < 0.075 ? 1 : 0;
    if (r() < 0.07) c = 1 - c;
    return { v: [x, y], c };
  });
  const grow = (idx: number[], depth: number): Tree => {
    const p = idx.reduce((s, i) => s + pts[i].c, 0) / idx.length;
    if (depth >= 4 || p === 0 || p === 1 || idx.length < 4) return { p };
    const feat = r() < 0.5 ? 0 : 1; // random feature at each split
    const sorted = [...idx].sort((a, b) => pts[a].v[feat] - pts[b].v[feat]);
    let best = { g: Infinity, t: 0, k: -1 };
    const tot = sorted.reduce((s, i) => s + pts[i].c, 0);
    let left = 0;
    for (let k = 1; k < sorted.length; k++) {
      left += pts[sorted[k - 1]].c;
      const a = pts[sorted[k - 1]].v[feat], b = pts[sorted[k]].v[feat];
      if (a === b) continue;
      const pl = left / k, pr = (tot - left) / (sorted.length - k);
      const g = k * pl * (1 - pl) + (sorted.length - k) * pr * (1 - pr);
      if (g < best.g) best = { g, t: (a + b) / 2, k };
    }
    if (best.k < 0) return { p };
    return { f: feat, t: best.t, lo: grow(sorted.slice(0, best.k), depth + 1), hi: grow(sorted.slice(best.k), depth + 1) };
  };
  const trees = Array.from({ length: 25 }, () => grow(Array.from({ length: pts.length }, () => Math.floor(r() * pts.length)), 0));
  const predict = (t: Tree, v: number[]): number => ('p' in t ? t.p : predict(v[t.f] <= t.t ? t.lo : t.hi, v));
  const vote = (v: number[], n: number) => trees.slice(0, n).reduce((s, t) => s + (predict(t, v) > 0.5 ? 1 : 0), 0) / n;
  return { pts, vote };
})();

const forest: Viz = {
  label: 'Decision regions of a random forest over two features',
  controls: [{ kind: 'range', key: 'n', label: 'Number of trees', min: 1, max: 25, step: 1, value: 1 }],
  draw(s) {
    const W = 400, H = 280, x0 = 20, y0 = 14, gw = 360, gh = 238, cols = 40, rows = 28;
    const n = N(s.n);
    const cw = gw / cols, ch = gh / rows;
    let cells = '';
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        const v = RF.vote([(i + 0.5) / cols, 1 - (j + 0.5) / rows], n);
        const o = 0.06 + Math.abs(v - 0.5) * 0.9;
        cells += `<rect class="${v > 0.5 ? 'sv-case' : 'sv-ctrl'}" x="${f(x0 + i * cw)}" y="${f(y0 + j * ch)}" width="${f(cw)}" height="${f(ch)}" shape-rendering="crispEdges" style="opacity:${o.toFixed(2)}"/>`;
      }
    const correct = RF.pts.filter((p) => (RF.vote(p.v, n) > 0.5 ? 1 : 0) === p.c).length;
    const dots = RF.pts.map((p) => dot(x0 + p.v[0] * gw, y0 + (1 - p.v[1]) * gh, 4, `sv-pt sv-rf ${p.c ? 'sv-case-pt' : 'sv-ctrl-pt'}`)).join('');
    const body = cells + dots + `<rect class="sv-frame" x="${x0}" y="${y0}" width="${gw}" height="${gh}"/>`
      + text(x0, 268, 'Feature 1 →', 'sv-tick') + text(x0 + gw, 268, `${n} tree${n === 1 ? '' : 's'} voting`, 'sv-label sv-strong', 'end');
    return {
      svg: svg(W, H, this.label, body),
      readout: `${n} tree${n === 1 ? '' : 's'}: ${Math.round((correct / RF.pts.length) * 100)}% of training points land in the right region. Deeper color = more trees agree.`,
    };
  },
};

/* ---------- Cross-validation ---------- */

const CV_SCORES = [0.84, 0.88, 0.81, 0.86, 0.85];
const cv: Viz = {
  label: 'Five-fold cross-validation, one round highlighted',
  controls: [{
    kind: 'choice', key: 'round', label: 'Round', value: '1',
    options: [1, 2, 3, 4, 5].map((i) => ({ value: String(i), label: String(i) })),
  }],
  draw(s) {
    const W = 400, H = 250;
    const cur = clamp(N(s.round) || 1, 1, 5);
    const sx = 84, sw = 46, gap = 4;
    let body = [1, 2, 3, 4, 5].map((k) => text(sx + (k - 1) * (sw + gap) + sw / 2, 18, `Fold ${k}`, 'sv-tick', 'middle')).join('') + text(356, 18, 'Score', 'sv-tick', 'middle');
    for (let r = 1; r <= 5; r++) {
      const y = 28 + (r - 1) * 36;
      const on = r === cur;
      body += `<g class="${on ? 'sv-row is-on' : 'sv-row'}">` + text(10, y + 19, `Round ${r}`, `sv-label${on ? ' sv-strong' : ''}`);
      for (let k = 1; k <= 5; k++)
        body += `<rect class="${k === r ? 'sv-test' : 'sv-train'}" x="${sx + (k - 1) * (sw + gap)}" y="${y}" width="${sw}" height="26" rx="4"/>`;
      body += r <= cur ? text(356, y + 18, CV_SCORES[r - 1].toFixed(2), `sv-label${on ? ' sv-strong' : ''}`, 'middle') : text(356, y + 18, '—', 'sv-tick', 'middle');
      body += '</g>';
    }
    const mean = CV_SCORES.reduce((a, b) => a + b, 0) / 5;
    body += `<rect class="sv-train" x="84" y="218" width="14" height="14" rx="3"/>` + text(104, 229, 'Train', 'sv-tick')
      + `<rect class="sv-test" x="150" y="218" width="14" height="14" rx="3"/>` + text(170, 229, 'Test', 'sv-tick')
      + (cur === 5 ? text(392, 229, `Average ${mean.toFixed(2)}`, 'sv-label sv-strong', 'end') : '');
    const train = [1, 2, 3, 4, 5].filter((k) => k !== cur).join(', ');
    return {
      svg: svg(W, H, this.label, body),
      readout: cur === 5
        ? `Every fold has been the test set once. The average of the 5 scores, ${mean.toFixed(2)}, is the honest estimate.`
        : `Round ${cur}: train on folds ${train}, test on fold ${cur} (data the model never saw).`,
    };
  },
};

/* ---------- AUC / ROC ---------- */

const auc: Viz = {
  label: 'Score distributions for cases and controls, with the ROC curve',
  controls: [
    { kind: 'range', key: 'cut', label: 'Cutoff', min: -2, max: 4, step: 0.1, value: 0.8, fmt: (v) => v.toFixed(1) },
    { kind: 'range', key: 'sep', label: 'How far apart the groups are', min: 0, max: 3, step: 0.1, value: 1.5, fmt: (v) => v.toFixed(1) },
  ],
  draw(s) {
    const W = 440, H = 250;
    const cut = N(s.cut), sep = N(s.sep);
    const x0 = 14, x1 = 252, base = 200, hpx = 140;
    const sx = (v: number) => x0 + ((v + 4) / 10) * (x1 - x0);
    const dens = (v: number, m: number) => Math.exp(-((v - m) ** 2) / 2) / Math.sqrt(2 * Math.PI);
    const curvePts = (m: number) => Array.from({ length: 121 }, (_, i) => -4 + i / 12).map((v) => [sx(v), base - (dens(v, m) / 0.4) * hpx] as [number, number]);
    const area = (m: number) => {
      const pts = Array.from({ length: 61 }, (_, i) => cut + (i / 60) * (6 - cut)).map((v) => [sx(v), base - (dens(v, m) / 0.4) * hpx] as [number, number]);
      return `M${f(sx(cut))} ${base}${pts.map(([x, y]) => `L${f(x)} ${f(y)}`).join('')}L${f(sx(6))} ${base}Z`;
    };
    const tpr = 1 - phi(cut - sep), fpr = 1 - phi(cut);
    const A = phi(sep / Math.SQRT2);
    const rx = 286, ry = 30, rs = 150;
    const R = (fp: number, tp: number): [number, number] => [rx + fp * rs, ry + rs - tp * rs];
    const roc = Array.from({ length: 81 }, (_, i) => -6 + i * 0.18).reverse().map((t) => R(1 - phi(t), 1 - phi(t - sep)));
    const rocPath = path([R(0, 0), ...roc, R(1, 1)]);
    const [px, py] = R(fpr, tpr);
    const body = `<path class="sv-area sv-ctrl" d="${area(0)}"/><path class="sv-area sv-case" d="${area(sep)}"/>`
      + `<path class="sv-dist sv-ctrl-s" d="${path(curvePts(0))}"/><path class="sv-dist sv-case-s" d="${path(curvePts(sep))}"/>`
      + line(x0, base, x1, base, 'sv-axis') + line(sx(cut), 24, sx(cut), base, 'sv-cut') + text(sx(cut), 18, 'cutoff', 'sv-label sv-strong', 'middle')
      + text(sx(0) - 6, base - hpx - 6, 'Controls', 'sv-label sv-strong sv-ctrl-t', 'end') + text(sx(sep) + 6, base - hpx - 6, 'Cases', 'sv-label sv-strong sv-case-t')
      + text(x0, 222, 'Model score →', 'sv-tick')
      + `<path class="sv-roc-area" d="${rocPath}L${f(rx + rs)} ${f(ry + rs)}Z"/>`
      + `<rect class="sv-frame" x="${rx}" y="${ry}" width="${rs}" height="${rs}"/>` + line(rx, ry + rs, rx + rs, ry, 'sv-thr')
      + `<path class="sv-curve" d="${rocPath}"/>` + dot(px, py, 5, 'sv-peak')
      + text(rx + rs - 6, ry + rs - 10, `AUC ${A.toFixed(2)}`, 'sv-label sv-strong', 'end')
      + text(rx, ry - 8, 'ROC curve', 'sv-axis-label') + text(rx + rs / 2, ry + rs + 16, 'false positive rate', 'sv-tick', 'middle')
      + text(rx - 6, ry + rs / 2, 'true positive rate', 'sv-tick', 'middle', ` transform="rotate(-90 ${rx - 6} ${ry + rs / 2})"`);
    return {
      svg: svg(W, H, this.label, body),
      readout: `This cutoff catches ${pct(tpr)} of cases and wrongly flags ${pct(fpr)} of controls. AUC = ${A.toFixed(2)} (0.5 is a coin flip, 1.0 is perfect).`,
    };
  },
};

export const SKILL_VIZ: Record<string, Viz> = { deseq2, seurat, fgsea, ssgsea, spearman, pca, hclust, forest, cv, auc };
