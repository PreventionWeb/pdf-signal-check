import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
vi.mock('../src/help/Help.jsx', () => ({ Help: ({ children }) => children || null }));
import { Setup } from '../src/app/Setup.jsx';
import { CalibrationPanel } from '../src/calibration/CalibrationPanel.jsx';
import { Checks } from '../src/app/Checks.jsx';

it('renders consent for the one current text model with visible costs and image opt-in before any action', () => {
  const controller = { getSnapshot: () => ({ checks: [], pendingSetupLabel: 'report.pdf' }), completeSetup: vi.fn(), skipSetupForCurrentIntake: vi.fn() };
  const ref = { current: { start: vi.fn() } };
  const html = renderToStaticMarkup(React.createElement(Setup, { controller, calibrationRef: ref }));
  expect(html).toContain('164.46 MB');
  expect(html).toContain('89.12 MB');
  expect(html).toContain('64.50 MB');
  expect(html).toContain('52 languages');
  expect(html).toMatch(/id="setup-image-ai"[^>]*checked=""/);
  expect(html).toMatch(/<button[^>]*>[^<]*allow[^<]*downloads[^<]*<\/button>/i);
  expect(html).not.toMatch(/MiniLM|compact model|type="radio"|Expected · not benchmarked/);
  expect(ref.current.start).not.toHaveBeenCalled();
  expect(controller.completeSetup).not.toHaveBeenCalled();
});

it('does not invent a speed rating when no device receipt exists', () => {
  const html = renderToStaticMarkup(React.createElement(CalibrationPanel, { modelId: 'bekko-a8m', showStartAction: false }));
  expect(html).toContain('Test speed on your device');
  expect(html).not.toContain('Your device:');
  expect(html).not.toContain('Measured benchmark times');
});

it('retains real AI retry controls without suggesting a compact model', () => {
  const html = renderToStaticMarkup(React.createElement(Checks, { state: {
    report: { analysisComplete: true, metadata: { language: 'en', subject: 'Flood preparation' }, pages: [{ number: 1, blocks: [{ text: 'Flood preparation helps local responders protect communities with timely warnings and planning.' }] }] },
    checks: ['subject'], selectedModel: 'bekko-a8m', aiEnabled: true,
    screeningAttempt: { status: 'error', message: 'Worker failed', code: 'WORKER_ERROR' },
  }, controller: {}, showSettings: false }));
  expect(html).toContain('Try AI checks again');
  expect(html).toContain('another device');
  expect(html).not.toContain('compact model');
});
