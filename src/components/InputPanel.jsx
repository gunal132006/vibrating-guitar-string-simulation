import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import SectionHeader from './SectionHeader';

function ParamControl({
  id,
  label,
  symbol,
  unit,
  value,
  min,
  max,
  step,
  decimals = 2,
  hint,
  onChange,
}) {
  const [draft, setDraft] = useState(String(value));
  const [isEditing, setIsEditing] = useState(false);

  const handleNumberChange = (e) => {
    const raw = e.target.value;
    setDraft(raw);
    const parsed = parseFloat(raw);
    if (Number.isFinite(parsed)) {
      const clamped = Math.min(max, Math.max(min, parsed));
      onChange(decimals === 0 ? Math.round(clamped) : clamped);
    }
  };

  const handleBlur = () => {
    setIsEditing(false);
    const parsed = parseFloat(draft);
    if (!Number.isFinite(parsed)) {
      setDraft(Number(value).toFixed(decimals));
      return;
    }
    const clamped = Math.min(max, Math.max(min, parsed));
    const finalVal = decimals === 0 ? Math.round(clamped) : clamped;
    onChange(finalVal);
    setDraft(finalVal.toFixed(decimals));
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 transition-colors hover:border-blue-200">
      <div className="flex items-start justify-between gap-2 mb-2.5">
        <label htmlFor={id} className="text-sm font-medium text-slate-800 leading-snug">
          {label}{' '}
          <span className="font-mono text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-100 px-1.5 py-0.5 rounded">
            {symbol}
          </span>
        </label>
        <div className="flex items-center gap-1.5 shrink-0">
          <input
            id={id}
            type="number"
            min={min}
            max={max}
            step={step}
            value={isEditing ? draft : Number(value).toFixed(decimals)}
            onFocus={() => {
              setIsEditing(true);
              setDraft(String(value));
            }}
            onChange={handleNumberChange}
            onBlur={handleBlur}
            aria-label={`${label} numeric input`}
            className="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-right font-mono text-sm font-medium text-slate-900 tabular-nums focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
          {unit && (
            <span className="text-xs font-medium text-slate-500 w-10">{unit}</span>
          )}
        </div>
      </div>

      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => {
          const val = parseFloat(e.target.value);
          onChange(decimals === 0 ? Math.round(val) : val);
        }}
        aria-label={`${label} slider`}
        className="sci-slider w-full"
      />

      <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1.5 tabular-nums">
        <span>{min.toFixed(decimals)} {unit}</span>
        {hint && <span className="text-slate-500 font-medium">{hint}</span>}
        <span>{max.toFixed(decimals)} {unit}</span>
      </div>
    </div>
  );
}

export default function InputPanel({ params, onChange, onResetDefaults }) {
  const minA = Math.min(0.01, Number((params.L * 0.05).toFixed(2)));
  const maxA = Number(Math.max(minA + 0.01, params.L - minA).toFixed(2));
  const pluckRatioPct = ((params.a / params.L) * 100).toFixed(1);

  return (
    <section
      id="section-inputs"
      className="scroll-mt-32 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs"
    >
      <SectionHeader
        number="01"
        title="Input Parameters"
        subtitle="Adjust physical string properties, pluck geometry, and Fourier truncation order."
        action={
          <button
            type="button"
            onClick={onResetDefaults}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
            Reset Defaults
          </button>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <ParamControl
          id="param-L"
          label="String Length"
          symbol="L"
          unit="m"
          value={params.L}
          min={0.2}
          max={1.5}
          step={0.01}
          decimals={2}
          hint="Nut to bridge"
          onChange={(L) => onChange({ L })}
        />

        <ParamControl
          id="param-T"
          label="String Tension"
          symbol="T"
          unit="N"
          value={params.T}
          min={10}
          max={250}
          step={1}
          decimals={0}
          hint="Restoring force"
          onChange={(T) => onChange({ T })}
        />

        <ParamControl
          id="param-mu"
          label="Linear Mass Density"
          symbol="μ"
          unit="kg/m"
          value={params.mu}
          min={0.0002}
          max={0.01}
          step={0.0001}
          decimals={4}
          hint={`${(params.mu * 1000).toFixed(2)} g/m`}
          onChange={(mu) => onChange({ mu })}
        />

        <ParamControl
          id="param-a"
          label="Plucking Position"
          symbol="a"
          unit="m"
          value={params.a}
          min={minA}
          max={maxA}
          step={0.01}
          decimals={2}
          hint={`${pluckRatioPct}% along L`}
          onChange={(a) => onChange({ a })}
        />

        <ParamControl
          id="param-h"
          label="Initial Displacement"
          symbol="h"
          unit="m"
          value={params.h}
          min={0.001}
          max={0.1}
          step={0.001}
          decimals={3}
          hint={`${(params.h * 1000).toFixed(1)} mm`}
          onChange={(h) => onChange({ h })}
        />

        <ParamControl
          id="param-N"
          label="Number of Fourier Modes"
          symbol="N"
          unit="modes"
          value={params.N}
          min={1}
          max={50}
          step={1}
          decimals={0}
          hint={`Harmonics 1–${params.N}`}
          onChange={(N) => onChange({ N })}
        />
      </div>
    </section>
  );
}
