import { useEffect, useRef } from 'react';
import Plotly from 'plotly.js-dist-min';

const BASE_CONFIG = {
  responsive: true,
  displaylogo: false,
  modeBarButtonsToRemove: ['lasso2d', 'select2d', 'autoScale2d'],
};

export default function PlotlyChart({ data, layout, className = 'w-full h-72' }) {
  const plotRef = useRef(null);

  useEffect(() => {
    const el = plotRef.current;
    if (!el) return undefined;

    const mergedLayout = {
      font: {
        family: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        size: 11,
        color: '#334155',
      },
      paper_bgcolor: '#ffffff',
      plot_bgcolor: '#ffffff',
      margin: { l: 56, r: 20, t: 54, b: 44 },
      hovermode: 'closest',
      ...layout,
      xaxis: {
        gridcolor: '#f1f5f9',
        zerolinecolor: '#cbd5e1',
        linecolor: '#e2e8f0',
        ...layout?.xaxis,
      },
      yaxis: {
        gridcolor: '#f1f5f9',
        zerolinecolor: '#cbd5e1',
        linecolor: '#e2e8f0',
        ...layout?.yaxis,
      },
    };

    Plotly.react(el, data, mergedLayout, BASE_CONFIG);
    return undefined;
  }, [data, layout]);

  useEffect(() => {
    const el = plotRef.current;
    if (!el) return undefined;

    let rafId = null;
    const observer = new ResizeObserver(() => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        if (el) {
          Plotly.Plots.resize(el);
        }
      });
    });
    observer.observe(el);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      observer.disconnect();
      Plotly.purge(el);
    };
  }, []);

  return <div ref={plotRef} className={className} />;
}
