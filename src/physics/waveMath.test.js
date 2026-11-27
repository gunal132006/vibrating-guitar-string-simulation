import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PARAMS,
  computeSimulationModel,
  computeWaveVelocity,
  evaluateInitialPluck,
  evaluateWaveDisplacement,
  sampleSpatialComparison,
} from './waveMath.js';

/**
 * Numerical Simpson/trapezoidal quadrature of (2/L) * integral_0^L f(x) sin(n*pi*x/L) dx
 * split at the kink x = a so integration is exact to high precision.
 */
function numericalFourierCoefficient(L, a, h, n, subSteps = 2000) {
  const integrateSegment = (x0, x1) => {
    const dx = (x1 - x0) / subSteps;
    let sum = 0;
    for (let i = 0; i <= subSteps; i += 1) {
      const x = x0 + i * dx;
      const weight = i === 0 || i === subSteps ? 0.5 : 1;
      const integrand = evaluateInitialPluck(x, L, a, h) * Math.sin((n * Math.PI * x) / L);
      sum += weight * integrand;
    }
    return sum * dx;
  };
  return (2 / L) * (integrateSegment(0, a) + integrateSegment(a, L));
}

test('wave velocity and frequencies follow physics formulas', () => {
  const model = computeSimulationModel({
    L: 0.65,
    T: 80,
    mu: 0.0008,
    a: 0.2,
    h: 0.01,
    N: 5,
  });

  const expectedC = Math.sqrt(80 / 0.0008); // sqrt(100000) = 316.227766...
  assert.ok(Math.abs(model.waveVelocity - expectedC) < 1e-12);
  assert.ok(Math.abs(computeWaveVelocity(80, 0.0008) - expectedC) < 1e-12);

  const expectedF1 = expectedC / (2 * 0.65);
  assert.ok(Math.abs(model.fundamentalFrequency - expectedF1) < 1e-12);
  assert.ok(Math.abs(model.fundamentalPeriod - 1 / expectedF1) < 1e-12);
  assert.ok(Math.abs(model.fundamentalAngularFrequency - 2 * Math.PI * expectedF1) < 1e-11);

  for (let i = 0; i < model.modes.length; i += 1) {
    const m = model.modes[i];
    assert.equal(m.n, i + 1);
    assert.ok(Math.abs(m.frequency - (i + 1) * expectedF1) < 1e-11);
    assert.ok(Math.abs(m.omega - (i + 1) * model.fundamentalAngularFrequency) < 1e-10);
  }
});

test('analytical Fourier sine coefficients match numerical integration', () => {
  const testCases = [
    DEFAULT_PARAMS,
    { L: 1.0, T: 100, mu: 0.002, a: 0.37, h: 0.025, N: 12 },
    { L: 0.8, T: 50, mu: 0.0015, a: 0.6, h: 0.01, N: 8 },
  ];

  for (const params of testCases) {
    const model = computeSimulationModel(params);
    for (const mode of model.modes) {
      const numericBn = numericalFourierCoefficient(params.L, params.a, params.h, mode.n);
      assert.ok(
        Math.abs(mode.bn - numericBn) < 1e-8,
        `Mode ${mode.n} mismatch: analytical=${mode.bn}, numeric=${numericBn}`
      );
    }
  }
});

test('even modes vanish when plucked at midpoint a = L/2', () => {
  const model = computeSimulationModel({
    L: 0.8,
    T: 70,
    mu: 0.001,
    a: 0.4,
    h: 0.02,
    N: 10,
  });

  for (const mode of model.modes) {
    if (mode.n % 2 === 0) {
      assert.ok(Math.abs(mode.bn) < 1e-15, `Even mode ${mode.n} should be 0, got ${mode.bn}`);
    } else {
      assert.ok(Math.abs(mode.bn) > 1e-6);
    }
  }
});

test('every 3rd mode vanishes when plucked at a = L/3', () => {
  const model = computeSimulationModel({
    L: 0.9,
    T: 70,
    mu: 0.001,
    a: 0.3,
    h: 0.02,
    N: 9,
  });

  for (const mode of model.modes) {
    if (mode.n % 3 === 0) {
      assert.ok(Math.abs(mode.bn) < 1e-15, `Mode ${mode.n} should be 0, got ${mode.bn}`);
    }
  }
});

test('fixed boundary conditions u(0,t)=0 and u(L,t)=0 hold for all times', () => {
  const model = computeSimulationModel(DEFAULT_PARAMS);
  const { L } = model.params;
  for (const t of [0, 0.0005, 0.0023, 0.01, 0.123]) {
    assert.equal(evaluateWaveDisplacement(0, t, L, model.modes), 0);
    assert.equal(evaluateWaveDisplacement(L, t, L, model.modes), 0);
  }
});

test('Fourier series solution satisfies 1D wave equation u_tt = c^2 u_xx', () => {
  const model = computeSimulationModel({ ...DEFAULT_PARAMS, N: 12 });
  const { L } = model.params;
  const c = model.waveVelocity;

  const dx = 1e-5;
  const dt = 1e-7;
  const xTest = 0.27;
  const tTest = 0.0019;

  const uCenter = evaluateWaveDisplacement(xTest, tTest, L, model.modes);
  const uxx =
    (evaluateWaveDisplacement(xTest + dx, tTest, L, model.modes) -
      2 * uCenter +
      evaluateWaveDisplacement(xTest - dx, tTest, L, model.modes)) /
    (dx * dx);
  const utt =
    (evaluateWaveDisplacement(xTest, tTest + dt, L, model.modes) -
      2 * uCenter +
      evaluateWaveDisplacement(xTest, tTest - dt, L, model.modes)) /
    (dt * dt);

  const rhs = c * c * uxx;
  const relError = Math.abs(utt - rhs) / Math.max(1, Math.abs(rhs));
  assert.ok(relError < 1e-4, `Wave equation residual too large: utt=${utt}, c^2 uxx=${rhs}`);
});

test('Fourier reconstruction converges toward triangular pluck as N increases', () => {
  const lowN = computeSimulationModel({ ...DEFAULT_PARAMS, N: 3 });
  const highN = computeSimulationModel({ ...DEFAULT_PARAMS, N: 40 });

  const compLow = sampleSpatialComparison({
    L: lowN.params.L,
    a: lowN.params.a,
    h: lowN.params.h,
    modes: lowN.modes,
  });
  const compHigh = sampleSpatialComparison({
    L: highN.params.L,
    a: highN.params.a,
    h: highN.params.h,
    modes: highN.modes,
  });

  assert.ok(compHigh.rmsError < compLow.rmsError);
  assert.ok(compHigh.rmsError < 0.0002);
});
