import { useCallback, useMemo, useState } from 'react';
import { Waves } from 'lucide-react';
import {
  DEFAULT_PARAMS,
  computeSimulationModel,
  sanitizeParams,
} from './physics/waveMath';
import InputPanel from './components/InputPanel';
import MathematicalModel from './components/MathematicalModel';
import FourierTable from './components/FourierTable';
import LiveSimulation from './components/LiveSimulation';
import AnalysisSection from './components/AnalysisSection';

const NAV_ITEMS = [
  { href: '#section-inputs', label: '1. Input Parameters' },
  { href: '#section-model', label: '2. Mathematical Model' },
  { href: '#section-fourier', label: '3. Fourier Coefficients' },
  { href: '#section-simulation', label: '4. Live Simulation' },
  { href: '#section-analysis', label: '5. Graphs and Analysis' },
];

export default function App() {
  const [params, setParams] = useState(DEFAULT_PARAMS);

  const handleParamChange = useCallback((patch) => {
    setParams((prev) => sanitizeParams({ ...prev, ...patch }));
  }, []);

  const handleResetDefaults = useCallback(() => {
    setParams(DEFAULT_PARAMS);
  }, []);

  const model = useMemo(() => computeSimulationModel(params), [params]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Scientific Dashboard Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-3.5">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
                <Waves className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 leading-tight">
                  Vibrating Guitar String Simulation
                </h1>
                <h3 className="text-xs sm:text-sm font-medium text-blue-700">
                  Using Fourier Sine Series
                </h3>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
              <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-slate-700">
                c = <strong className="text-slate-900">{model.waveVelocity.toFixed(1)}</strong> m/s
              </span>
              <span className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 font-mono text-blue-800">
                f₁ = <strong>{model.fundamentalFrequency.toFixed(2)}</strong> Hz
              </span>
              <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-slate-700">
                N = <strong className="text-slate-900">{model.params.N}</strong>
              </span>
            </div>
          </div>

          <nav
            aria-label="Dashboard sections"
            className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-0.5"
          >
            {NAV_ITEMS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="shrink-0 rounded-lg border border-transparent px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-blue-700 transition-colors"
              >
                {item.label}
              </a>
            ))}
          </nav>
        </div>
      </header>

      {/* Main Single-Page Dashboard Content */}
      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        <InputPanel
          params={model.params}
          onChange={handleParamChange}
          onResetDefaults={handleResetDefaults}
        />

        <MathematicalModel model={model} />

        <FourierTable model={model} />

        <LiveSimulation
          model={model}
          onChangeModes={(N) => handleParamChange({ N })}
        />

        <AnalysisSection model={model} />
      </main>
    </div>
  );
}
