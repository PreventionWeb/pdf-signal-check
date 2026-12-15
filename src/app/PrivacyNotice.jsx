import React, { useEffect, useImperativeHandle, useRef, useState } from "react";
import { Button, Checkbox } from "../ui/react.jsx";
const KEY = "pdf-input-check.hide-ai-notice.v1";

/** Choose a connected, non-hidden focus target when the privacy dialog closes. */
export function pickPrivacyCloseTarget(returnFocus, opener, doc = document) {
  const visible = (el) => Boolean(el?.isConnected && !el.closest?.("[hidden]"));
  if (visible(returnFocus) && returnFocus !== doc.body) return returnFocus;
  const preferred = doc.location?.hash === "#about-video"
    ? ["about-video-title", "about-title", "flow-title", "main"]
    : ["about-title", "flow-title", "main"];
  for (const id of preferred) {
    const el = doc.getElementById(id);
    if (visible(el)) return el;
  }
  return visible(opener) ? opener : null;
}

/** Native dialog owns the focus trap/top layer; preferences never contain PDF data. */
export function PrivacyNotice({ openerRef, onStorageFailure = () => {}, ref }) {
  const read = () => {
    try {
      return localStorage.getItem(KEY) === "1";
    } catch {
      return false;
    }
  };
  const [open, setOpen] = useState(() => !read()),
    [suppressed, setSuppressed] = useState(read),
    [storageMessage, setStorageMessage] = useState(""),
    dialog = useRef(null),
    understand = useRef(null),
    returnFocus = useRef(null);
  useImperativeHandle(
    ref,
    () => ({
      open(opener) {
        returnFocus.current = opener || document.activeElement;
        setSuppressed(read());
        setOpen(true);
      },
    }),
    [],
  );
  useEffect(() => {
    if (open && !dialog.current.open) {
      if (!returnFocus.current) returnFocus.current = document.activeElement;
      dialog.current.showModal();
      understand.current?.focus({ preventScroll: true });
    } else if (!open && dialog.current.open) dialog.current.close();
    return () => {
      if (dialog.current?.open) dialog.current.close();
    };
  }, [open]);
  const close = () => {
    try {
      suppressed
        ? localStorage.setItem(KEY, "1")
        : localStorage.removeItem(KEY);
      setStorageMessage("");
    } catch {
      const message = "Notice preference could not be saved. You can continue; this notice may appear again.";
      setStorageMessage(message);
      onStorageFailure(message);
    }
    setOpen(false);
    dialog.current.close();
    const target = pickPrivacyCloseTarget(returnFocus.current, openerRef.current);
    returnFocus.current = null;
    target?.focus({ preventScroll: true });
  };
  return (
    <>
    {storageMessage && <p role="status" className="mg-container mg-container--slim model-note">{storageMessage}</p>}
    <dialog
      ref={dialog}
      id="ai-info-dialog"
      closedby="none"
      aria-labelledby="ai-info-title"
      aria-describedby="ai-info-description"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          close();
        }
      }}
    >
      <div className="ai-info-content">
        <p className="eyebrow">Before you begin</p>
        <h2 id="ai-info-title">About AI and your PDF</h2>
        <div id="ai-info-description">
          <p>
            This tool checks PDFs in your browser. Optional artificial intelligence (AI) checks also run on your device. Your PDF contents stay on
            this device and are not uploaded for analysis.
          </p>
          <p>
            If you enable an AI model in setup, screening runs locally for each PDF. With your consent, it downloads model and
            tokenizer assets from external hosts; those requests do not include
            your PDF text. The app loads from the site hosting this tool, and its
            styles, fonts and logo load from the UNDRR asset library
            (assets.undrr.org). Those requests never include your PDF.
          </p>
          <p>
            AI can make mistakes. This tool was built with AI assistance, and
            its rules and models can miss issues or flag legitimate content.
            Review the evidence before relying on a result.
          </p>
        </div>
        <Checkbox
          id="ai-info-suppress"
          label="Don’t show again"
          checked={suppressed}
          onChange={(e) => setSuppressed(e.target.checked)}
        />
        <p id="ai-info-preference-note" className="model-note">
          This notice preference, your model and check settings, download consent and synthetic device benchmark results are saved in your browser. No PDF data are saved in local storage. You can reopen this information using “About AI &amp;
          privacy” in the footer.
        </p>
        <div className="ai-info-actions">
          <Button variant="primary" id="ai-info-understand" ref={understand} onClick={close}>Continue</Button>
        </div>
      </div>
    </dialog>
    </>
  );
}
