import { summarySuggestions } from './summary-suggestions.js';

self.onmessage = ({ data }) => self.postMessage(summarySuggestions(data));
