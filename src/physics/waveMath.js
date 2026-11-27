/**
 * Mathematical engine for the 1D vibrating guitar string modeled via
 * the Fourier sine series solution to the classical wave equation.
 */

export const DEFAULT_PARAMS = {
  L: 0.65,     // String length (m) - standard guitar scale length
  T: 75,       // String tension (N)
  mu: 0.0011,  // Linear mass density (kg/m)
  a: 0.16,     // Plucking position (m)
  h: 0.015,    // Initial displacement (m)
  N: 10,       // Number of Fourier modes
};

/**
 * Clamp and sanitize physical parameters into valid physical ranges.
 * Ensures L > 0, T > 0, mu > 0, 0 < a < L, h >= 0, and integer N >= 1.
 */
export function sanitizeParams(params) {
  const L = clampNumber(params.L, 0.1, 3.0, DEFAULT_PARAMS.L);
  const T = clampNumber(params.T, 1, 1000, DEFAULT_PARAMS.T);
  const mu = clampNumber(params.mu, 0.00005, 0.1, DEFAULT_PARAMS.mu);
  const minA = Math.min(0.01, L * 0.05);
  const maxA = Math.max(minA, L - minA);
  const a = clampNumber(params.a, minA, maxA, L * 0.25);
  const h = clampNumber(params.h, 0.0005, 0.25, DEFAULT_PARAMS.h);
  const N = Math.max(1, Math.min(100, Math.round(Number(params.N) || DEFAULT_PARAMS.N)));
  return { L, T, mu, a, h, N };
}

function clampNumber(value, min, max, fallback) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

/**
 * Compute wave velocity c = sqrt(T / mu) in m/s.
 */
export function computeWaveVelocity(T, mu) {
  return Math.sqrt(T / mu);
}

/**
 * Evaluate the exact triangular initial pluck displacement f(x) at position x in [0, L].
 */
export function evaluateInitialPluck(x, L, a, h) {
  if (x <= 0 || x >= L) return 0;
  if (x <= a) {
    return (h * x) / a;
  }
  return (h * (L - x)) / (L - a);
}

/**
 * Compute analytical Fourier sine coefficients and modal frequencies.
 *
 * For triangular pluck f(x):
 *   b_n = (2 / L) * integral_0^L f(x) sin(n * pi * x / L) dx
 *       = (2 * h * L^2) / (n^2 * pi^2 * a * (L - a)) * sin(n * pi * a / L)
 */
export function computeSimulationModel(rawParams) {
  const params = sanitizeParams(rawParams);
  const { L, T, mu, a, h, N } = params;

  const waveVelocity = computeWaveVelocity(T, mu); // c (m/s)
  const fundamentalFrequency = waveVelocity / (2 * L); // f_1 (Hz)
  const fundamentalPeriod = 1 / fundamentalFrequency; // T_1 (s)
  const fundamentalAngularFrequency = (Math.PI * waveVelocity) / L; // omega_1 (rad/s)

  const prefactor = (2 * h * L * L) / (Math.PI * Math.PI * a * (L - a));
  const modes = [];

  for (let n = 1; n <= N; n += 1) {
    const bn = (prefactor / (n * n)) * Math.sin((n * Math.PI * a) / L);
    const omega = n * fundamentalAngularFrequency;
    const frequency = n * fundamentalFrequency;
    modes.push({
      n,
      bn,
      absBn: Math.abs(bn),
      omega,
      frequency,
      k: (n * Math.PI) / L,
    });
  }

  return {
    params,
    waveVelocity,
    fundamentalFrequency,
    fundamentalPeriod,
    fundamentalAngularFrequency,
    modes,
  };
}

/**
 * Evaluate a single mode u_n(x, t) = b_n * sin(n * pi * x / L) * cos(omega_n * t).
 */
export function evaluateSingleMode(x, t, L, mode) {
  if (x <= 0 || x >= L) return 0;
  return mode.bn * Math.sin(mode.k * x) * Math.cos(mode.omega * t);
}

/**
 * Evaluate the Fourier sine series solution u(x, t) at position x and time t.
 * Boundary conditions u(0, t) = 0 and u(L, t) = 0 are strictly enforced.
 */
export function evaluateWaveDisplacement(x, t, L, modes) {
  if (x <= 0 || x >= L) return 0;
  let sum = 0;
  for (let i = 0; i < modes.length; i += 1) {
    const m = modes[i];
    sum += m.bn * Math.sin(m.k * x) * Math.cos(m.omega * t);
  }
  return sum;
}

/**
 * Sample spatial profile along [0, L] at t = 0 for both the exact triangular pluck
 * and the N-mode Fourier sine series reconstruction.
 */
export function sampleSpatialComparison({ L, a, h, modes, numPoints = 241 }) {
  const x = new Array(numPoints);
  const fExact = new Array(numPoints);
  const uFourier = new Array(numPoints);

  let sqErrorSum = 0;
  let maxError = 0;

  for (let i = 0; i < numPoints; i += 1) {
    const xi = (i / (numPoints - 1)) * L;
    const exact = evaluateInitialPluck(xi, L, a, h);
    const approx = evaluateWaveDisplacement(xi, 0, L, modes);
    const err = Math.abs(exact - approx);

    x[i] = xi;
    fExact[i] = exact;
    uFourier[i] = approx;
    sqErrorSum += err * err;
    if (err > maxError) maxError = err;
  }

  return {
    x,
    fExact,
    uFourier,
    rmsError: Math.sqrt(sqErrorSum / numPoints),
    maxError,
  };
}

/**
 * Sample individual mode spatial shapes b_n * sin(n * pi * x / L) at t = 0.
 */
export function sampleIndividualModes({ L, modes, startMode = 1, count = 6, numPoints = 201 }) {
  const x = new Array(numPoints);
  for (let i = 0; i < numPoints; i += 1) {
    x[i] = (i / (numPoints - 1)) * L;
  }

  const endMode = Math.min(modes.length, startMode + count - 1);
  const series = [];

  for (let idx = startMode - 1; idx < endMode; idx += 1) {
    const mode = modes[idx];
    const y = new Array(numPoints);
    for (let i = 0; i < numPoints; i += 1) {
      y[i] = evaluateSingleMode(x[i], 0, L, mode);
    }
    series.push({
      n: mode.n,
      bn: mode.bn,
      frequency: mode.frequency,
      y,
    });
  }

  return { x, series };
}

/**
 * Sample string displacement over time at specified spatial probe positions.
 */
export function sampleDisplacementOverTime({ L, modes, probePositions, duration, numPoints = 300 }) {
  const t = new Array(numPoints);
  const traces = probePositions.map((pos) => ({
    label: pos.label,
    xPos: pos.x,
    u: new Array(numPoints),
  }));

  for (let i = 0; i < numPoints; i += 1) {
    const ti = (i / (numPoints - 1)) * duration;
    t[i] = ti;
    for (let p = 0; p < traces.length; p += 1) {
      traces[p].u[i] = evaluateWaveDisplacement(traces[p].xPos, ti, L, modes);
    }
  }

  return { t, traces };
}
