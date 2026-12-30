import React, { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { DEFAULT_MODEL, getSemanticModel } from '../engine/models.js';
import { Help } from '../help/Help.jsx';
import { CalibrationPanel } from '../calibration/CalibrationPanel.jsx';
import { createDevicePreferences, rateDevice } from '../calibration/preferences.js';
import { Button, Actions, Checkbox } from '../ui/react.jsx';
import { IMAGE_MODEL } from '../engine/image-model.js';
import './setup.css';

const model = getSemanticModel(DEFAULT_MODEL);
const textBytes = model.graphBytes + model.tokenizerBytes;
const megabytes = bytes => `${(bytes / 1e6).toFixed(2)} MB`;
export function Setup({ controller, calibrationRef, batchBusy, canCalibrate }) {
  const [step, setStep] = useState(1);
  const [receipt, setReceipt] = useState(null);
  const snapshot = controller.getSnapshot();
  const [textAI, setTextAI] = useState(true);
  const [remember, setRemember] = useState(snapshot.reuseSettings === true);
  const [imageAI, setImageAI] = useState(() => snapshot.setupComplete ? snapshot.imageAI : true);
  const [busy, setBusy] = useState(false);
  const [preferences] = useState(() => createDevicePreferences());
  useEffect(() => {
    document.getElementById(step === 1 ? 'setup-model-title' : 'setup-speed-title')?.focus({ preventScroll: true });
  }, [step]);
  const consentAndTest = () => {
    if (!textAI) {
      if (snapshot.pendingSetupLabel) controller.skipSetupForCurrentIntake();
      else controller.removeAIPermission();
      return;
    }
    const saved = preferences.load(model.key);
    flushSync(() => { setReceipt(saved?.receipt || null); setStep(2); });
    if (!saved) calibrationRef.current?.start();
  };
  return <div className="setup-screen">
    {step === 2 ? <>
      <h2 id="setup-speed-title" className="mg-u-sr-only" tabIndex={-1}>Device speed test</h2>
      <CalibrationPanel ref={calibrationRef} modelId={model.key} showStartAction={false} showHeading={false} disabled={batchBusy} canRun={canCalibrate}
        onResult={setReceipt} onBusy={value => { setBusy(value); controller.calibrationBusy(value); }} />
      <Actions>
        <Button variant="primary" disabled={busy || batchBusy} onClick={() => controller.completeSetup(model.key, { imageAI, remember })}>Start processing</Button>
        {!busy && snapshot.pendingSetupLabel && rateDevice(receipt).key === 'slow' && <Button disabled={batchBusy} onClick={() => controller.skipSetupForCurrentIntake()}>Continue without AI</Button>}
      </Actions>
    </> : <>
      <h2 id="setup-model-title" className="mg-u-sr-only" tabIndex={-1}>Add AI checks</h2>
      {snapshot.modelChanged && <p>We now use a different AI model for text checks, so your earlier download permission no longer applies. Please choose again.</p>}
      <div className="setup-check-option">
        <Checkbox id="setup-standard" name="setup-standard" checked disabled label="Standard checks (always on)" />
        <div className="setup-check-description">
          <p>Looks for missing document details, broken text structure, reading-order clues, missing image descriptions and inconsistent values. Uses fixed rules, with no AI download.</p>
          {snapshot.pendingSetupLabel && textAI && <Button disabled={batchBusy} onClick={() => controller.skipSetupForCurrentIntake()}>Use standard checks only</Button>}
        </div>
      </div>
      <div className="setup-check-option">
        <Checkbox id="setup-text-ai" name="setup-text-ai" checked={textAI} disabled={batchBusy}
          onChange={event => { setTextAI(event.target.checked); if (!event.target.checked) setImageAI(false); }} label="AI text checks" />
        <div className="setup-check-description">
          <p className="setup-check-meta">{model.label.split(' · ')[0]}, <Help topic="ai" label={`About ${model.languages.length} supported languages`} extraText={model.languages.map(code => new Intl.DisplayNames(['en'], { type: 'language' }).of(code)).join(', ')}>{model.languages.length} languages</Help>, better in some than others. <strong>{megabytes(textBytes)}</strong> download.</p>
          <p>AI can flag a heading that seems unrelated to the text below it. It compares <Help topic="excerptLimit" label="How much text AI compares">short excerpts</Help>. It may miss errors or raise false alarms.</p>
        </div>
      </div>
      <div className="setup-check-option">
        <Checkbox id="setup-image-ai" name="setup-image-ai" checked={imageAI} disabled={batchBusy}
          onChange={event => { setImageAI(event.target.checked); if (event.target.checked) setTextAI(true); }} label="AI image checks" />
        <div className="setup-check-description">
          <p className="setup-check-meta"><strong>{IMAGE_MODEL.download}</strong> download, plus <strong>{IMAGE_MODEL.descriptionDownload}</strong> for photo-description comparisons.</p>
          <p>Selecting image checks also selects AI text checks. Image checks classify some graphics and compare photo descriptions with pictures. They cannot read chart values or judge chart meaning, and can be wrong.</p>
        </div>
      </div>
      {textAI && <p className="model-note" role="status">
        Selected model files total <strong>{megabytes(textBytes + (imageAI ? IMAGE_MODEL.graphBytes + IMAGE_MODEL.textBytes : 0))}</strong>.
        {imageAI && ' Some files are only needed for photo comparisons.'} Your browser may reuse cached files. Additional software may download.
      </p>}
      {!textAI && !snapshot.pendingSetupLabel ? <p className="model-note">AI permission will be removed. Your next PDF will ask again.</p>
        : <Checkbox id="setup-remember" name="setup-remember" checked={remember} disabled={batchBusy || !textAI}
          onChange={event => setRemember(event.target.checked)} label="Use these settings each time" />}
      <Actions>
        <Button variant="primary" disabled={batchBusy} onClick={consentAndTest}>{textAI ? 'Allow AI downloads and continue' : 'Continue without AI'}</Button>
      </Actions>
    </>}
  </div>;
}
