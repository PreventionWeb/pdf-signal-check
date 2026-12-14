import { useEffect, useState } from 'react';
import { suggestionInput } from './summary-suggestions.js';

// Never reuse a previous PDF's comparisons while a new review is starting.
export function useSummarySuggestions(report, choices, sourceKey) {
  const [snapshot, setSnapshot] = useState(null);
  useEffect(() => {
    const input = suggestionInput(report, choices);
    if (!input) return;
    let worker, timer, active = true;
    const stop = () => {
      active = false;
      clearTimeout(timer);
      worker?.terminate();
    };
    try {
      worker = new Worker(new URL('./summary-suggestions.worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }) => {
        if (active) setSnapshot({ report, sourceKey, results:data });
        stop();
      };
      worker.onerror = stop;
      timer = setTimeout(stop, 15000);
      worker.postMessage(input);
    } catch {
      // Manual comparison works even when the optional worker cannot start.
      stop();
    }
    return stop;
  }, [report, choices, sourceKey]);
  return snapshot?.report === report && snapshot.sourceKey === sourceKey ? snapshot.results : [];
}
