import SectionHeader from './SectionHeader';
import MathFormula from './MathFormula';

export default function MathematicalModel({ model }) {
  const { waveVelocity, params } = model;

  return (
    <section
      id="section-model"
      className="scroll-mt-32 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs"
    >
      <SectionHeader
        number="02"
        title="Mathematical Model"
        subtitle="Governing partial differential equation, boundary conditions, and analytical solution."
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-blue-700 mb-2">
            1D Wave Equation
          </div>
          <div className="rounded-lg bg-white border border-slate-200/80 px-3 py-2.5 text-slate-900">
            <MathFormula
              display
              latex={String.raw`\frac{\partial^2 u}{\partial t^2} = c^2 \frac{\partial^2 u}{\partial x^2}`}
            />
          </div>
          <p className="text-xs text-slate-600 leading-relaxed mt-2.5">
            Describes transverse string displacement <MathFormula latex="u(x,t)" /> at position{' '}
            <MathFormula latex="x" /> and time <MathFormula latex="t" /> under uniform tension with
            zero damping.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-blue-700">
              Wave Velocity
            </span>
            <span className="font-mono text-xs font-medium text-slate-600 tabular-nums">
              c = {waveVelocity.toFixed(2)} m/s
            </span>
          </div>
          <div className="rounded-lg bg-white border border-slate-200/80 px-3 py-2.5 text-slate-900">
            <MathFormula display latex={String.raw`c = \sqrt{\frac{T}{\mu}}`} />
          </div>
          <p className="text-xs text-slate-600 leading-relaxed mt-2.5">
            Transverse propagation speed determined by tension <MathFormula latex="T" /> and linear
            mass density <MathFormula latex="\mu" />. Higher tension or lighter strings produce higher
            frequencies.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-blue-700 mb-2">
            Fixed Boundary Conditions
          </div>
          <div className="rounded-lg bg-white border border-slate-200/80 px-3 py-2.5 text-slate-900">
            <MathFormula
              display
              latex={String.raw`u(0, t) = 0, \qquad u(L, t) = 0`}
            />
          </div>
          <p className="text-xs text-slate-600 leading-relaxed mt-2.5">
            Both ends of the string (nut at <MathFormula latex="x = 0" /> and bridge at{' '}
            <MathFormula latex={`x = ${params.L.toFixed(2)}\\text{ m}`} />) remain strictly fixed at
            zero displacement for all <MathFormula latex="t \ge 0" />.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-blue-700 mb-2">
            Initial Displacement (Triangular Pluck)
          </div>
          <div className="rounded-lg bg-white border border-slate-200/80 px-3 py-2 text-slate-900 text-sm">
            <MathFormula
              display
              latex={String.raw`f(x) = \begin{cases} \dfrac{hx}{a}, & 0 \le x \le a \\[6pt] \dfrac{h(L-x)}{L-a}, & a < x \le L \end{cases}`}
            />
          </div>
          <p className="text-xs text-slate-600 leading-relaxed mt-2.5">
            Piecewise-linear pluck profile of peak height <MathFormula latex="h" /> at{' '}
            <MathFormula latex="x = a" />, released from rest with{' '}
            <MathFormula latex="\partial u/\partial t(x,0) = 0" />.
          </p>
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50/60 p-4">
        <div className="text-xs font-semibold uppercase tracking-wider text-blue-800 mb-1.5">
          Fourier Sine Series Solution
        </div>
        <div className="rounded-lg bg-white border border-blue-100 px-3 py-2.5 text-slate-900">
          <MathFormula
            display
            latex={String.raw`u(x, t) = \sum_{n=1}^{N} b_n \sin\!\left(\frac{n\pi x}{L}\right) \cos\!\left(\frac{n\pi c t}{L}\right), \qquad b_n = \frac{2}{L}\int_0^L f(x)\sin\!\left(\frac{n\pi x}{L}\right)dx`}
          />
        </div>
        <p className="text-xs text-slate-600 leading-relaxed mt-2">
          By separation of variables, each normal mode <MathFormula latex="n" /> oscillates at
          angular frequency <MathFormula latex="\omega_n = n\pi c/L" /> with constant modal amplitude{' '}
          <MathFormula latex="b_n" /> fixed by the initial triangular pluck.
        </p>
      </div>
    </section>
  );
}
