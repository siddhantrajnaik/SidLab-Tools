/**
 * Sample size and power for Student's t-test, equal group sizes.
 *
 * Two methods are given, because they differ by about one animal per group:
 *  - normal approximation: n = 2 (z_{1-α/2} + z_{1-β})² / d²  per group (two-sample), or
 *    n = (z_{1-α/2} + z_{1-β})² / d² (one-sample / paired). Rosner, Fundamentals of
 *    Biostatistics, sample-size formulas for the one- and two-sample t-test; Cohen (1988)
 *    Statistical Power Analysis for the Behavioral Sciences, 2nd ed., ch. 2.
 *  - exact: power from the noncentral t distribution, the method behind Cohen's tables.
 *      two-sample: df = 2n − 2, noncentrality δ = d √(n/2)
 *      one-sample or paired: df = n − 1, δ = d √n
 *    Power (two-sided) = P(T' > t_crit) + P(T' < −t_crit), T' ~ noncentral t(df, δ).
 *
 * d is Cohen's d: the difference in means divided by the common SD (the SD of the
 * differences for a paired design).
 * Checked against scipy 1.x / statsmodels TTestIndPower and TTestPower, and Cohen's Table 2.4.1
 * (d = 0.5 → 64 per group, d = 0.8 → 26, α = 0.05 two-sided, power 0.80).
 */

// ---- special functions (Numerical Recipes 3rd ed. §6.1-6.4, double precision) ----
const lgamma = (x: number): number => {
  const c = [57.1562356658629235, -59.5979603554754912, 14.1360979747417471, -0.491913816097620199,
    0.339946499848118887e-4, 0.465236289270485756e-4, -0.983744753048795646e-4,
    0.158088703224912494e-3, -0.210264441724104883e-3, 0.217439618115212643e-3,
    -0.164318106536763890e-3, 0.844182239838527433e-4, -0.261908384015814087e-4,
    0.368991826595316234e-5];
  let y = x, t = x + 5.24218750000000000;
  t = (x + 0.5) * Math.log(t) - t;
  let s = 0.999999999999997092;
  for (let j = 0; j < 14; j++) s += c[j] / ++y;
  return t + Math.log(2.5066282746310005 * s / x);
};

/** Regularised lower incomplete gamma P(a, x). */
const gammaP = (a: number, x: number): number => {
  if (x <= 0) return 0;
  const gln = lgamma(a);
  if (x < a + 1) {
    let ap = a, del = 1 / a, sum = del;
    for (let n = 0; n < 1000; n++) { ap++; del *= x / ap; sum += del; if (Math.abs(del) < Math.abs(sum) * 1e-16) break; }
    return sum * Math.exp(-x + a * Math.log(x) - gln);
  }
  const tiny = 1e-300;
  let b = x + 1 - a, c = 1 / tiny, d = 1 / b, h = d;
  for (let i = 1; i < 1000; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b; if (Math.abs(d) < tiny) d = tiny;
    c = b + an / c; if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-16) break;
  }
  return 1 - Math.exp(-x + a * Math.log(x) - gln) * h;
};

const betaCf = (a: number, b: number, x: number): number => {
  const tiny = 1e-300;
  const qab = a + b, qap = a + 1, qam = a - 1;
  let c = 1, d = 1 - qab * x / qap;
  if (Math.abs(d) < tiny) d = tiny;
  d = 1 / d;
  let h = d;
  for (let m = 1; m < 1000; m++) {
    const m2 = 2 * m;
    let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
    d = 1 + aa * d; if (Math.abs(d) < tiny) d = tiny;
    c = 1 + aa / c; if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d; h *= d * c;
    aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
    d = 1 + aa * d; if (Math.abs(d) < tiny) d = tiny;
    c = 1 + aa / c; if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-16) break;
  }
  return h;
};

/** Regularised incomplete beta I_x(a, b). */
const betaI = (a: number, b: number, x: number): number => {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  return x < (a + 1) / (a + b + 2) ? bt * betaCf(a, b, x) / a : 1 - bt * betaCf(b, a, 1 - x) / b;
};

/** Standard normal CDF. */
export const normCdf = (x: number): number => {
  const p = gammaP(0.5, x * x / 2);
  return x >= 0 ? 0.5 * (1 + p) : 0.5 * (1 - p);
};

/** Standard normal quantile, by bisection on normCdf. */
export const normQuantile = (p: number): number => {
  if (!(p > 0 && p < 1)) return NaN;
  let lo = -40, hi = 40;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (normCdf(mid) < p) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
};

/** Central Student t CDF. */
export const tCdf = (t: number, df: number): number => {
  const x = df / (df + t * t);
  const tail = 0.5 * betaI(df / 2, 0.5, x);
  return t > 0 ? 1 - tail : tail;
};

/** Central Student t quantile, by bisection on tCdf. */
export const tQuantile = (p: number, df: number): number => {
  if (!(p > 0 && p < 1) || !(df > 0)) return NaN;
  let lo = -1e4, hi = 1e4;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (tCdf(mid, df) < p) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
};

export type Design = 'two-sample' | 'paired';
export type Tails = 'two-sided' | 'one-sided';

const dfAndNcp = (design: Design, n: number, d: number) =>
  design === 'two-sample' ? { df: 2 * n - 2, ncp: d * Math.sqrt(n / 2) } : { df: n - 1, ncp: d * Math.sqrt(n) };

/**
 * Exact power of the t-test, from the noncentral t distribution. Conditioning on the
 * sample SD s* = sqrt(χ²_df / df): T' = (Z + δ)/s*, so
 * power = E[ Φ(δ − t_c s*) (+ Φ(−δ − t_c s*) when two-sided) ], integrated by Simpson's rule
 * against the density of s*.
 */
export const powerExact = (design: Design, n: number, d: number, alpha: number, tails: Tails): number => {
  const { df, ncp } = dfAndNcp(design, n, d);
  if (!(df >= 1) || !(alpha > 0 && alpha < 1) || !isFinite(d)) return NaN;
  const dir = tails === 'two-sided' ? 1 - alpha / 2 : 1 - alpha;
  const tc = tQuantile(dir, df);
  const sMax = Math.sqrt((df + 12 * Math.sqrt(2 * df) + 60) / df);
  const logC = Math.log(2) + (df / 2) * Math.log(df / 2) - lgamma(df / 2);
  const f = (s: number) => {
    if (s <= 0) return 0;
    const dens = Math.exp(logC + (df - 1) * Math.log(s) - df * s * s / 2);
    let pw = normCdf(ncp - tc * s);
    if (tails === 'two-sided') pw += normCdf(-ncp - tc * s);
    return dens * pw;
  };
  const N = 4000; // even
  const h = sMax / N;
  let sum = f(0) + f(sMax);
  for (let i = 1; i < N; i++) sum += f(i * h) * (i % 2 ? 4 : 2);
  return Math.min(1, sum * h / 3);
};

/** Power from the normal approximation (same formula as the sample-size equation, solved for power). */
export const powerNormal = (design: Design, n: number, d: number, alpha: number, tails: Tails): number => {
  const ncp = dfAndNcp(design, n, d).ncp;
  const za = normQuantile(tails === 'two-sided' ? 1 - alpha / 2 : 1 - alpha);
  return normCdf(ncp - za) + (tails === 'two-sided' ? normCdf(-ncp - za) : 0);
};

/** Normal-approximation sample size per group (unrounded). */
export const nNormalRaw = (design: Design, d: number, alpha: number, power: number, tails: Tails): number => {
  const za = normQuantile(tails === 'two-sided' ? 1 - alpha / 2 : 1 - alpha);
  const zb = normQuantile(power);
  const base = ((za + zb) / Math.abs(d)) ** 2;
  return design === 'two-sample' ? 2 * base : base;
};

export interface PowerResult {
  nNormal: number; nNormalRaw: number; nExact: number; powerAtExact: number; powerAtNormal: number;
}

const MAX_N = 100000;

/** Smallest n whose exact power reaches the target. Returns null if it passes MAX_N. */
const searchExact = (design: Design, d: number, alpha: number, power: number, tails: Tails, start: number): number | null => {
  const min = design === 'two-sample' ? 2 : 2;
  let n = Math.max(min, start);
  // step back while the previous n still reaches the target, then forward
  while (n > min && powerExact(design, n - 1, d, alpha, tails) >= power) n--;
  while (powerExact(design, n, d, alpha, tails) < power) { n++; if (n > MAX_N) return null; }
  return n;
};

export const sampleSize = (design: Design, d: number, alpha: number, power: number, tails: Tails): PowerResult | { error: string } => {
  if (!(d !== 0) || !isFinite(d)) return { error: 'Effect size must be non-zero.' };
  if (!(alpha > 0 && alpha < 1)) return { error: 'Alpha must be between 0 and 1.' };
  if (!(power > 0 && power < 1)) return { error: 'Power must be between 0 and 1.' };
  const raw = nNormalRaw(design, d, alpha, power, tails);
  if (raw > MAX_N) return { error: 'The sample size is over 100,000 per group; check the effect size.' };
  const nExact = searchExact(design, Math.abs(d), alpha, power, tails, Math.floor(raw));
  if (nExact === null) return { error: 'The sample size is over 100,000 per group; check the effect size.' };
  const nNormal = Math.max(2, Math.ceil(raw - 1e-9));
  return {
    nNormal, nNormalRaw: raw, nExact,
    powerAtExact: powerExact(design, nExact, Math.abs(d), alpha, tails),
    powerAtNormal: powerExact(design, nNormal, Math.abs(d), alpha, tails),
  };
};

/** Cohen's d from a raw difference and the SD (pooled SD, or SD of paired differences). */
export const cohenD = (difference: number, sd: number): number => (sd > 0 ? difference / sd : NaN);
