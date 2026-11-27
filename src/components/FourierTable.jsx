import SectionHeader from './SectionHeader';
import MathFormula from './MathFormula';

function formatCoeff(val) {
  if (Math.abs(val) < 1e-12) return '0.000000';
  if (Math.abs(val) < 1e-4) return val.toExponential(3);
  return val.toFixed(6);
}

export default function FourierTable({ model }) {
  const { modes } = model;
  const maxAbsBn = modes.reduce((acc, m) => Math.max(acc, m.absBn), 0) || 1;

  return (
    <section
      id="section-fourier"
      className="scroll-mt-32 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs"
    >
      <SectionHeader
        number="03"
        title="Fourier Coefficients"
        subtitle="Analytical Fourier sine series modal amplitudes and harmonic frequencies."
        action={
          <span className="inline-flex items-center rounded-lg bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700 tabular-nums">
            {modes.length} {modes.length === 1 ? 'mode' : 'modes'} computed
          </span>
        }
      />

      <div className="mb-4 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div className="text-xs text-slate-600">
          Closed-form integral of <MathFormula latex="f(x)\sin(n\pi x/L)" /> over{' '}
          <MathFormula latex="[0, L]" />:
        </div>
        <div className="text-slate-900 text-sm">
          <MathFormula
            latex={String.raw`b_n = \frac{2 h L^2}{n^2 \pi^2 a(L - a)} \sin\!\left(\frac{n\pi a}{L}\right)`}
          />
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 max-h-96 overflow-y-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead className="sticky top-0 bg-slate-100/95 backdrop-blur-xs border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-600">
            <tr>
              <th className="py-3 px-4">Mode (n)</th>
              <th className="py-3 px-4">Fourier Coefficient bₙ (m)</th>
              <th className="py-3 px-4 hidden sm:table-cell w-44">Relative |bₙ|</th>
              <th className="py-3 px-4">Angular Frequency ωₙ (rad/s)</th>
              <th className="py-3 px-4">Frequency fₙ (Hz)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 tabular-nums">
            {modes.map((m) => {
              const pct = (m.absBn / maxAbsBn) * 100;
              const isSuppressed = Math.abs(m.bn) < 1e-12;
              return (
                <tr
                  key={m.n}
                  className="hover:bg-blue-50/40 transition-colors"
                >
                  <td className="py-2.5 px-4 font-mono font-semibold text-slate-800">
                    n = {m.n}
                  </td>
                  <td
                    className={`py-2.5 px-4 font-mono ${
                      isSuppressed ? 'text-slate-400' : 'text-slate-900'
                    }`}
                  >
                    {formatCoeff(m.bn)}
                    {isSuppressed && (
                      <span className="ml-2 text-[10px] font-sans uppercase tracking-wide text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">
                        node
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-4 hidden sm:table-cell">
                    <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-blue-600 transition-all duration-200"
                        style={{ width: `${Math.max(pct, isSuppressed ? 0 : 1.5)}%` }}
                      />
                    </div>
                  </td>
                  <td className="py-2.5 px-4 font-mono text-slate-700">
                    {m.omega.toFixed(2)}
                  </td>
                  <td className="py-2.5 px-4 font-mono font-medium text-blue-700">
                    {m.frequency.toFixed(2)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
