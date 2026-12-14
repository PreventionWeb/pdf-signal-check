import { useEffect, useState } from 'react';
import { suggestionInput } from './summary-suggestions.js';

const startWorker = () => new Worker(new URL('./summary-suggestions.worker.js', import.meta.url), { type: 'module' });

export function requestSuggestions(input, publish, createWorker = startWorker) {
  let worker, timer, active = true;
  const stop = () => {
    if (!active) return;
    active = false;
    clearTimeout(timer);
    worker?.terminate();
  };
  const finish = results => {
    if (!active) return;
    stop();
    publish(results);
  };
  try {
    worker = createWorker();
    worker.onmessage = ({ data }) => finish(data);
    worker.onerror = worker.onmessageerror = () => finish(null);
    timer = setTimeout(() => finish(null), 15000);
    worker.postMessage(input);
  } catch {
    finish(null);
  }
  return stop;
}

// Never reuse a previous PDF's comparisons while a new review is starting.
export function useSummarySuggestions(report, choices, sourceKey) {
  const [snapshot, setSnapshot] = useState(null);
  useEffect(() => {
    const input = suggestionInput(report, choices);
    const publish = results => setSnapshot({ report, sourceKey, results });
    if (input) return requestSuggestions(input, publish);
    publish(null);
  }, [report, choices, sourceKey]);
  return snapshot?.report === report && snapshot.sourceKey === sourceKey ? snapshot.results : [];
}
