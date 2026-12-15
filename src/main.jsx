import React, { lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { initializePresentationBrand } from "./brand.js";
import "./style.css";
initializePresentationBrand();
const App = lazy(() => import('./app/App.jsx').then(module => ({ default: module.App })));
createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <Suspense fallback={<p role="status">Opening PDF Signal Check…</p>}><App /></Suspense>
  </React.StrictMode>,
);
