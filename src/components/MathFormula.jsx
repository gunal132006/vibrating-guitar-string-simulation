import { useMemo } from 'react';
import katex from 'katex';

export default function MathFormula({ latex, display = false, className = '' }) {
  const html = useMemo(() => {
    return katex.renderToString(latex, {
      displayMode: display,
      throwOnError: false,
      strict: false,
    });
  }, [latex, display]);

  return (
    <span
      className={className}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
