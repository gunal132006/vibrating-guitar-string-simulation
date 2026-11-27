import { useCallback, useEffect, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, Gauge, Layers } from 'lucide-react';
import SectionHeader from './SectionHeader';
import {
  evaluateInitialPluck,
  evaluateSingleMode,
  evaluateWaveDisplacement,
} from '../physics/waveMath';

const SPEED_PRESETS = [
  { label: '0.002×', value: 0.002 },
  { label: '0.005×', value: 0.005 },
  { label: '0.01×', value: 0.01 },
  { label: '0.02×', value: 0.02 },
  { label: '0.1×', value: 0.1 },
  { label: '1.0×', value: 1.0 },
];

const MODE_COLORS = [
  'rgba(59, 130, 246, 0.32)',
  'rgba(14, 165, 233, 0.32)',
  'rgba(99, 102, 241, 0.32)',
  'rgba(16, 185, 129, 0.32)',
  'rgba(245, 158, 11, 0.32)',
];

export default function LiveSimulation({ model, onChangeModes }) {
  const { params, modes, fundamentalPeriod } = model;

  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState(0.005);
  const [showInitialGuide, setShowInitialGuide] = useState(true);
  const [showIndividualModes, setShowIndividualModes] = useState(false);

  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const simTimeRef = useRef(0);
  const lastTimestampRef = useRef(null);
  const rafRef = useRef(null);

  // Refs for 60fps telemetry updates without triggering React re-renders
  const timeReadoutRef = useRef(null);
  const cycleReadoutRef = useRef(null);
  const peakReadoutRef = useRef(null);

  // Keep latest model & options accessible inside RAF loop
  const latestRef = useRef({
    model,
    isPlaying,
    speed,
    showInitialGuide,
    showIndividualModes,
  });

  useEffect(() => {
    latestRef.current = {
      model,
      isPlaying,
      speed,
      showInitialGuide,
      showIndividualModes,
    };
  }, [model, isPlaying, speed, showInitialGuide, showIndividualModes]);

  const drawFrame = useCallback((simTime) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const {
      model: curModel,
      showInitialGuide: showInit,
      showIndividualModes: showModes,
    } = latestRef.current;
    const { L, a, h } = curModel.params;
    const curModes = curModel.modes;
    const T1 = curModel.fundamentalPeriod;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.width / dpr;
    const height = canvas.height / dpr;
    if (width <= 0 || height <= 0) return;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    // Background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    const padLeft = 64;
    const padRight = 32;
    const padTop = 28;
    const padBottom = 42;
    const plotW = Math.max(100, width - padLeft - padRight);
    const plotH = Math.max(80, height - padTop - padBottom);
    const midY = padTop + plotH / 2;
    const yMax = Math.max(h * 1.25, 1e-6);

    const xToPx = (x) => padLeft + (x / L) * plotW;
    const uToPy = (u) => midY - (u / yMax) * (plotH / 2);

    // Subtle horizontal grid lines
    const yTicks = [h, h * 0.5, 0, -h * 0.5, -h];
    ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    yTicks.forEach((val) => {
      const py = uToPy(val);
      ctx.beginPath();
      ctx.moveTo(padLeft, py);
      ctx.lineTo(padLeft + plotW, py);
      if (val === 0) {
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.25;
        ctx.setLineDash([5, 4]);
      } else {
        ctx.strokeStyle = '#f1f5f9';
        ctx.lineWidth = 1;
        ctx.setLineDash([]);
      }
      ctx.stroke();

      ctx.fillStyle = val === 0 ? '#475569' : '#94a3b8';
      ctx.fillText(`${(val * 1000).toFixed(1)}mm`, padLeft - 8, py);
    });
    ctx.setLineDash([]);

    // Vertical grid & x-axis labels
    const numXTicks = 5;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let i = 0; i <= numXTicks; i += 1) {
      const xVal = (i / numXTicks) * L;
      const px = xToPx(xVal);
      ctx.beginPath();
      ctx.moveTo(px, padTop);
      ctx.lineTo(px, padTop + plotH);
      ctx.strokeStyle = '#f1f5f9';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = '#64748b';
      ctx.fillText(`${xVal.toFixed(2)} m`, px, padTop + plotH + 10);
    }

    // Plucking position vertical marker x = a
    const pluckPx = xToPx(a);
    ctx.beginPath();
    ctx.moveTo(pluckPx, padTop);
    ctx.lineTo(pluckPx, padTop + plotH);
    ctx.strokeStyle = 'rgba(37, 99, 235, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#2563eb';
    ctx.font = '600 11px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(`x = a (${a.toFixed(2)} m)`, pluckPx, padTop - 6);

    // Optional exact initial triangular pluck f(x) overlay
    if (showInit) {
      ctx.beginPath();
      ctx.moveTo(xToPx(0), uToPy(0));
      ctx.lineTo(xToPx(a), uToPy(h));
      ctx.lineTo(xToPx(L), uToPy(0));
      ctx.strokeStyle = 'rgba(100, 116, 139, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    const samples = 320;

    // Optional individual modes overlay (first up to 5 modes)
    if (showModes) {
      const limit = Math.min(curModes.length, 5);
      for (let mIdx = 0; mIdx < limit; mIdx += 1) {
        const mode = curModes[mIdx];
        ctx.beginPath();
        for (let i = 0; i <= samples; i += 1) {
          const xi = (i / samples) * L;
          const ui = evaluateSingleMode(xi, simTime, L, mode);
          const px = xToPx(xi);
          const py = uToPy(ui);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = MODE_COLORS[mIdx % MODE_COLORS.length];
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    // Main Fourier sine series vibrating string u(x, t)
    let peakDisplacement = 0;
    ctx.beginPath();
    for (let i = 0; i <= samples; i += 1) {
      const xi = (i / samples) * L;
      const ui =
        i === 0 || i === samples
          ? 0
          : evaluateWaveDisplacement(xi, simTime, L, curModes);
      const absUi = Math.abs(ui);
      if (absUi > peakDisplacement) peakDisplacement = absUi;

      const px = xToPx(xi);
      const py = uToPy(ui);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }

    // Subtle blue fill between string and equilibrium axis
    ctx.save();
    ctx.lineTo(xToPx(L), midY);
    ctx.lineTo(xToPx(0), midY);
    ctx.closePath();
    ctx.fillStyle = 'rgba(37, 99, 235, 0.08)';
    ctx.fill();
    ctx.restore();

    // Re-stroke crisp string line
    ctx.beginPath();
    for (let i = 0; i <= samples; i += 1) {
      const xi = (i / samples) * L;
      const ui =
        i === 0 || i === samples
          ? 0
          : evaluateWaveDisplacement(xi, simTime, L, curModes);
      const px = xToPx(xi);
      const py = uToPy(ui);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();

    // Fixed boundary anchor pins (Nut at x=0 and Bridge at x=L)
    const drawAnchor = (px, label) => {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(px - 4, midY - 14, 8, 28);

      ctx.beginPath();
      ctx.arc(px, midY, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#2563eb';
      ctx.stroke();

      ctx.fillStyle = '#334155';
      ctx.font = '600 10px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(label, px, midY - 18);
    };

    drawAnchor(xToPx(0), 'Nut (u=0)');
    drawAnchor(xToPx(L), 'Bridge (u=0)');

    // Update live telemetry refs
    if (timeReadoutRef.current) {
      timeReadoutRef.current.textContent = `${(simTime * 1000).toFixed(2)} ms`;
    }
    if (cycleReadoutRef.current) {
      cycleReadoutRef.current.textContent = `${(simTime / T1).toFixed(2)} T₁`;
    }
    if (peakReadoutRef.current) {
      peakReadoutRef.current.textContent = `${(peakDisplacement * 1000).toFixed(2)} mm`;
    }

    ctx.restore();
  }, []);

  // Resize canvas crisply with container
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const resizeCanvas = () => {
      const rect = container.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const cssW = Math.max(300, Math.floor(rect.width));
      const cssH = cssW < 540 ? 270 : 340;
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;
      canvas.width = Math.floor(cssW * dpr);
      canvas.height = Math.floor(cssH * dpr);
      drawFrame(simTimeRef.current);
    };

    resizeCanvas();
    const observer = new ResizeObserver(resizeCanvas);
    observer.observe(container);
    return () => observer.disconnect();
  }, [drawFrame]);

  // Redraw immediately when model or overlay options change
  useEffect(() => {
    drawFrame(simTimeRef.current);
  }, [model, showInitialGuide, showIndividualModes, drawFrame]);

  // Animation loop
  useEffect(() => {
    if (!isPlaying) {
      lastTimestampRef.current = null;
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      drawFrame(simTimeRef.current);
      return undefined;
    }

    const step = (timestamp) => {
      if (lastTimestampRef.current === null) {
        lastTimestampRef.current = timestamp;
      }
      const dtReal = Math.min(0.05, Math.max(0, (timestamp - lastTimestampRef.current) / 1000));
      lastTimestampRef.current = timestamp;

      simTimeRef.current += dtReal * latestRef.current.speed;
      drawFrame(simTimeRef.current);
      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [isPlaying, drawFrame]);

  const handleReset = () => {
    setIsPlaying(false);
    simTimeRef.current = 0;
    lastTimestampRef.current = null;
    drawFrame(0);
  };

  // Compute exact max initial pluck for label consistency
  const initialPluckPeakMm = (evaluateInitialPluck(params.a, params.L, params.a, params.h) * 1000).toFixed(2);

  return (
    <section
      id="section-simulation"
      className="scroll-mt-32 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs"
    >
      <SectionHeader
        number="04"
        title="Live Simulation"
        subtitle="Real-time HTML5 Canvas integration of the Fourier sine series wave solution u(x, t)."
        action={
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                isPlaying
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-slate-100 text-slate-600 border border-slate-200'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isPlaying ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                }`}
              />
              {isPlaying ? 'Running' : 'Paused'}
            </span>
          </div>
        }
      />

      {/* Simulation Controls Toolbar */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 mb-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPlaying((prev) => !prev)}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
              isPlaying
                ? 'bg-slate-800 text-white hover:bg-slate-900'
                : 'bg-blue-600 text-white hover:bg-blue-700'
            }`}
          >
            {isPlaying ? (
              <>
                <Pause className="w-4 h-4" />
                Pause
              </>
            ) : (
              <>
                <Play className="w-4 h-4" />
                Play
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-slate-500" />
            Reset
          </button>

          <div className="h-6 w-px bg-slate-200 mx-1 hidden sm:block" />

          {/* Quick Modes Control inside Simulation */}
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5">
            <Layers className="w-4 h-4 text-blue-600 shrink-0" />
            <label htmlFor="sim-modes-slider" className="text-xs font-medium text-slate-700 whitespace-nowrap">
              Modes (N):
            </label>
            <input
              id="sim-modes-slider"
              type="range"
              min={1}
              max={50}
              step={1}
              value={params.N}
              onChange={(e) => onChangeModes(parseInt(e.target.value, 10))}
              className="sci-slider w-24 sm:w-28"
            />
            <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums w-6 text-right">
              {params.N}
            </span>
          </div>
        </div>

        {/* Speed Control */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
            <Gauge className="w-4 h-4 text-blue-600" />
            <label htmlFor="sim-speed-slider">Speed:</label>
          </div>
          <input
            id="sim-speed-slider"
            type="range"
            min={-3}
            max={0}
            step={0.05}
            value={Math.log10(Math.max(0.001, speed))}
            onChange={(e) => {
              const nextSpeed = Number(Math.pow(10, parseFloat(e.target.value)).toFixed(4));
              setSpeed(nextSpeed);
            }}
            aria-label="Animation speed slider"
            className="sci-slider w-20 sm:w-24"
          />
          <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums w-14">
            {speed >= 0.1 ? `${speed.toFixed(2)}×` : `${speed.toFixed(3)}×`}
          </span>
          <div className="flex flex-wrap items-center gap-1">
            {SPEED_PRESETS.map((preset) => (
              <button
                key={preset.value}
                type="button"
                onClick={() => setSpeed(preset.value)}
                className={`rounded-md px-2 py-1 text-xs font-mono font-medium transition-colors cursor-pointer tabular-nums ${
                  Math.abs(speed - preset.value) < 1e-6
                    ? 'bg-blue-600 text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Canvas Container */}
      <div
        ref={containerRef}
        className="w-full rounded-xl border border-slate-200 bg-white overflow-hidden"
      >
        <canvas ref={canvasRef} className="block w-full" />
      </div>

      {/* Telemetry & Overlay Toggles */}
      <div className="mt-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-4 text-slate-600 tabular-nums">
          <div>
            <span className="text-slate-400">Sim Time t: </span>
            <span ref={timeReadoutRef} className="font-mono font-semibold text-slate-900">
              0.00 ms
            </span>
          </div>
          <div>
            <span className="text-slate-400">Phase: </span>
            <span ref={cycleReadoutRef} className="font-mono font-semibold text-slate-900">
              0.00 T₁
            </span>
          </div>
          <div>
            <span className="text-slate-400">Current Peak |u|: </span>
            <span ref={peakReadoutRef} className="font-mono font-semibold text-blue-700">
              {initialPluckPeakMm} mm
            </span>
          </div>
          <div>
            <span className="text-slate-400">T₁: </span>
            <span className="font-mono font-medium text-slate-700">
              {(fundamentalPeriod * 1000).toFixed(2)} ms
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showInitialGuide}
              onChange={(e) => setShowInitialGuide(e.target.checked)}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span>Initial triangular pluck f(x)</span>
          </label>
          <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showIndividualModes}
              onChange={(e) => setShowIndividualModes(e.target.checked)}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span>Overlay individual modes (1–{Math.min(modes.length, 5)})</span>
          </label>
        </div>
      </div>
    </section>
  );
}
