import { useMemo, useState } from 'react';
import SectionHeader from './SectionHeader';
import PlotlyChart from './PlotlyChart';
import {
  sampleDisplacementOverTime,
  sampleIndividualModes,
  sampleSpatialComparison,
} from '../physics/waveMath';

const MODE_PALETTE = [
  '#2563eb',
  '#0284c7',
  '#4f46e5',
  '#059669',
  '#d97706',
  '#dc2626',
];

function MetricCard({ label, value, unit, sub }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
      <div className="text-xs font-medium text-slate-500">{label}</div>
      <div className="mt-1 flex items-baseline gap-1.5 tabular-nums">
        <span className="text-xl font-bold text-slate-900 font-mono">{value}</span>
        {unit && <span className="text-xs font-semibold text-blue-700">{unit}</span>}
      </div>
      {sub && <div className="mt-1 text-[11px] text-slate-400 tabular-nums">{sub}</div>}
    </div>
  );
}

export default function AnalysisSection({ model }) {
  const {
    params,
    waveVelocity,
    fundamentalFrequency,
    fundamentalPeriod,
    fundamentalAngularFrequency,
    modes,
  } = model;

  const [modeWindowStart, setModeWindowStart] = useState(1);

  // Keep mode window start valid if N decreases
  const safeModeStart = Math.min(modeWindowStart, Math.max(1, modes.length - 5));

  // 1 & 2. Spatial initial displacement & Fourier reconstruction
  const spatialData = useMemo(
    () =>
      sampleSpatialComparison({
        L: params.L,
        a: params.a,
        h: params.h,
        modes,
        numPoints: 241,
      }),
    [params.L, params.a, params.h, modes]
  );

  // 3. Individual modes
  const individualModesData = useMemo(
    () =>
      sampleIndividualModes({
        L: params.L,
        modes,
        startMode: safeModeStart,
        count: 6,
        numPoints: 201,
      }),
    [params.L, modes, safeModeStart]
  );

  // 4. Displacement over time at pluck point x = a and midpoint x = L / 2
  const timeData = useMemo(() => {
    const duration = 3 * fundamentalPeriod;
    return sampleDisplacementOverTime({
      L: params.L,
      modes,
      probePositions: [
        { label: `Pluck point x = a (${params.a.toFixed(2)} m)`, x: params.a },
        { label: `Midpoint x = L/2 (${(params.L / 2).toFixed(2)} m)`, x: params.L / 2 },
      ],
      duration,
      numPoints: 320,
    });
  }, [params.L, params.a, modes, fundamentalPeriod]);

  // Convert displacements to mm for readable engineering axes
  const fExactMm = useMemo(() => spatialData.fExact.map((v) => v * 1000), [spatialData.fExact]);
  const uFourierMm = useMemo(() => spatialData.uFourier.map((v) => v * 1000), [spatialData.uFourier]);

  // Graph 1: Initial string displacement
  const initialPlotData = useMemo(
    () => [
      {
        x: spatialData.x,
        y: fExactMm,
        type: 'scatter',
        mode: 'lines',
        name: 'f(x) Triangular Pluck',
        line: { color: '#2563eb', width: 2.5 },
        fill: 'tozeroy',
        fillcolor: 'rgba(37, 99, 235, 0.08)',
      },
      {
        x: [params.a],
        y: [params.h * 1000],
        type: 'scatter',
        mode: 'markers',
        name: `Pluck (a=${params.a.toFixed(2)} m, h=${(params.h * 1000).toFixed(1)} mm)`,
        marker: { color: '#1d4ed8', size: 8 },
      },
    ],
    [spatialData.x, fExactMm, params.a, params.h]
  );

  // Graph 2: Fourier series reconstruction
  const reconstructionPlotData = useMemo(
    () => [
      {
        x: spatialData.x,
        y: fExactMm,
        type: 'scatter',
        mode: 'lines',
        name: 'Exact f(x)',
        line: { color: '#94a3b8', width: 2, dash: 'dash' },
      },
      {
        x: spatialData.x,
        y: uFourierMm,
        type: 'scatter',
        mode: 'lines',
        name: `Fourier Sum (N=${params.N})`,
        line: { color: '#2563eb', width: 2.5 },
      },
    ],
    [spatialData.x, fExactMm, uFourierMm, params.N]
  );

  // Graph 3: Individual vibration modes
  const modesPlotData = useMemo(
    () =>
      individualModesData.series.map((s, idx) => ({
        x: individualModesData.x,
        y: s.y.map((v) => v * 1000),
        type: 'scatter',
        mode: 'lines',
        name: `n=${s.n} (${s.frequency.toFixed(1)} Hz)`,
        line: { color: MODE_PALETTE[idx % MODE_PALETTE.length], width: 2 },
      })),
    [individualModesData]
  );

  // Graph 4: String displacement over time
  const timePlotData = useMemo(() => {
    const tMs = timeData.t.map((v) => v * 1000);
    return [
      {
        x: tMs,
        y: timeData.traces[0].u.map((v) => v * 1000),
        type: 'scatter',
        mode: 'lines',
        name: timeData.traces[0].label,
        line: { color: '#2563eb', width: 2.2 },
      },
      {
        x: tMs,
        y: timeData.traces[1].u.map((v) => v * 1000),
        type: 'scatter',
        mode: 'lines',
        name: timeData.traces[1].label,
        line: { color: '#0ea5e9', width: 2, dash: 'dot' },
      },
    ];
  }, [timeData]);

  // Graph 5: Harmonic frequency spectrum
  const spectrumPlotData = useMemo(
    () => [
      {
        x: modes.map((m) => m.frequency),
        y: modes.map((m) => m.absBn * 1000),
        type: 'bar',
        name: '|bₙ| (mm)',
        marker: {
          color: modes.map((m) =>
            Math.abs(m.bn) < 1e-12 ? 'rgba(148, 163, 184, 0.35)' : '#2563eb'
          ),
          line: { color: '#1d4ed8', width: 1 },
        },
        customdata: modes.map((m) => [m.n, m.bn * 1000, m.omega]),
        hovertemplate:
          'Mode n=%{customdata[0]}<br>' +
          'Frequency fₙ = %{x:.2f} Hz<br>' +
          '|bₙ| = %{y:.4f} mm<br>' +
          'Signed bₙ = %{customdata[1]:.4f} mm<br>' +
          'ωₙ = %{customdata[2]:.2f} rad/s<extra></extra>',
      },
    ],
    [modes]
  );

  return (
    <section
      id="section-analysis"
      className="scroll-mt-32 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs"
    >
      <SectionHeader
        number="05"
        title="Graphs and Analysis"
        subtitle="Computed wave quantities, modal convergence, temporal evolution, and harmonic spectrum."
      />

      {/* Calculated Results Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-4">
        <MetricCard
          label="Wave Velocity (c)"
          value={waveVelocity.toFixed(2)}
          unit="m/s"
          sub="c = √(T / μ)"
        />
        <MetricCard
          label="Fundamental Frequency (f₁)"
          value={fundamentalFrequency.toFixed(2)}
          unit="Hz"
          sub="f₁ = c / (2L)"
        />
        <MetricCard
          label="Fundamental Period (T₁)"
          value={(fundamentalPeriod * 1000).toFixed(3)}
          unit="ms"
          sub={`${fundamentalPeriod.toFixed(5)} s`}
        />
        <MetricCard
          label="Angular Frequency (ω₁)"
          value={fundamentalAngularFrequency.toFixed(2)}
          unit="rad/s"
          sub="ω₁ = 2πf₁"
        />
        <MetricCard
          label="Number of Modes (N)"
          value={params.N}
          unit="modes"
          sub={`Up to f_${params.N} = ${(params.N * fundamentalFrequency).toFixed(1)} Hz`}
        />
      </div>

      {/* Harmonic Frequencies Strip */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 mb-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
            Harmonic Frequencies (fₙ = n · f₁)
          </span>
          <span className="text-xs text-slate-500 tabular-nums">
            Spacing Δf = {fundamentalFrequency.toFixed(2)} Hz
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
          {modes.map((m) => (
            <span
              key={m.n}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-mono tabular-nums ${
                Math.abs(m.bn) < 1e-12
                  ? 'bg-slate-100 border-slate-200 text-slate-400'
                  : 'bg-white border-blue-200 text-slate-800'
              }`}
              title={`Mode ${m.n}: ${m.frequency.toFixed(2)} Hz, b_${m.n} = ${m.bn.toExponential(3)} m`}
            >
              <span className="text-blue-700 font-semibold">f{m.n}:</span>
              {m.frequency.toFixed(2)} Hz
            </span>
          ))}
        </div>
      </div>

      {/* 5 Interactive Plotly Graphs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 1. Initial String Displacement */}
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="mb-1">
            <h3 className="text-sm font-semibold text-slate-900">
              1. Initial String Displacement f(x)
            </h3>
            <p className="text-xs text-slate-500">
              Exact piecewise-linear triangular pluck at x = {params.a.toFixed(2)} m
            </p>
          </div>
          <PlotlyChart
            data={initialPlotData}
            layout={{
              xaxis: { title: { text: 'Position x (m)' }, range: [0, params.L] },
              yaxis: { title: { text: 'Displacement (mm)' }, range: [-0.5, params.h * 1150] },
              showlegend: true,
              legend: { orientation: 'h', y: 1.04, yanchor: 'bottom', x: 0 },
            }}
          />
        </div>

        {/* 2. Fourier Series Reconstruction */}
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-start justify-between gap-2 mb-1">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                2. Fourier Series Reconstruction (t = 0)
              </h3>
              <p className="text-xs text-slate-500">
                {params.N}-term sine series approximation vs. exact triangular pluck
              </p>
            </div>
            <span className="shrink-0 rounded-md bg-blue-50 border border-blue-100 px-2 py-0.5 font-mono text-[11px] font-medium text-blue-700 tabular-nums">
              RMS err: {(spatialData.rmsError * 1000).toFixed(3)} mm
            </span>
          </div>
          <PlotlyChart
            data={reconstructionPlotData}
            layout={{
              xaxis: { title: { text: 'Position x (m)' }, range: [0, params.L] },
              yaxis: { title: { text: 'Displacement (mm)' }, range: [-0.5, params.h * 1150] },
              showlegend: true,
              legend: { orientation: 'h', y: 1.04, yanchor: 'bottom', x: 0 },
            }}
          />
        </div>

        {/* 3. Individual Vibration Modes */}
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-start justify-between gap-2 mb-1">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                3. Individual Vibration Modes uₙ(x, 0)
              </h3>
              <p className="text-xs text-slate-500">
                Weighted standing-wave shapes bₙ sin(nπx/L)
              </p>
            </div>
            {modes.length > 6 && (
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-slate-500">Modes:</span>
                <select
                  value={safeModeStart}
                  onChange={(e) => setModeWindowStart(Number(e.target.value))}
                  aria-label="Select mode range to display"
                  className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-mono text-slate-700"
                >
                  {Array.from({ length: Math.ceil(modes.length / 6) }, (_, idx) => {
                    const start = idx * 6 + 1;
                    const end = Math.min(modes.length, start + 5);
                    return (
                      <option key={start} value={start}>
                        {start}–{end}
                      </option>
                    );
                  })}
                </select>
              </div>
            )}
          </div>
          <PlotlyChart
            data={modesPlotData}
            layout={{
              xaxis: { title: { text: 'Position x (m)' }, range: [0, params.L] },
              yaxis: { title: { text: 'Modal Amplitude (mm)' } },
              showlegend: true,
              legend: { orientation: 'h', y: 1.04, yanchor: 'bottom', x: 0, font: { size: 10 } },
              margin: { t: 62 },
            }}
          />
        </div>

        {/* 4. String Displacement Over Time */}
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="mb-1">
            <h3 className="text-sm font-semibold text-slate-900">
              4. String Displacement Over Time u(x₀, t)
            </h3>
            <p className="text-xs text-slate-500">
              Time evolution across 3 fundamental periods (0 to {(3 * fundamentalPeriod * 1000).toFixed(2)} ms)
            </p>
          </div>
          <PlotlyChart
            data={timePlotData}
            layout={{
              xaxis: { title: { text: 'Time t (ms)' } },
              yaxis: { title: { text: 'Displacement (mm)' } },
              showlegend: true,
              legend: { orientation: 'h', y: 1.04, yanchor: 'bottom', x: 0 },
            }}
          />
        </div>

        {/* 5. Harmonic Frequency Spectrum */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 lg:col-span-2">
          <div className="mb-1">
            <h3 className="text-sm font-semibold text-slate-900">
              5. Harmonic Frequency Spectrum |bₙ| vs fₙ
            </h3>
            <p className="text-xs text-slate-500">
              Modal amplitude distribution across harmonic frequencies (zero bars indicate nodes at x = a)
            </p>
          </div>
          <PlotlyChart
            className="w-full h-76"
            data={spectrumPlotData}
            layout={{
              xaxis: { title: { text: 'Harmonic Frequency fₙ (Hz)' } },
              yaxis: { title: { text: 'Amplitude |bₙ| (mm)' }, rangemode: 'tozero' },
              bargap: 0.28,
            }}
          />
        </div>
      </div>
    </section>
  );
}
