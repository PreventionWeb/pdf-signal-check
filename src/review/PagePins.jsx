import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { EvidenceCropService } from "../evidence/crops.js";
import { Button } from "../ui/react.jsx";
import { SegmentedControl } from "@undrr/undrr-mangrove/components/SegmentedControl.js";
import { fixCard } from "./workspace.js";
import { excerptZoom, highlightScrollOffset, mostVisiblePage } from "./page-pin-layout.js";
import { pagePins } from "./page-pins.js";
import { GutterMarkers } from './PagePinMarkers.jsx';
import { readingOrderPlacement } from "../evidence/reading-order-placement.js";
import { DocumentProperties } from "./DocumentProperties.jsx";

const PAGE_BATCH = 20;
const ZOOMS = [1, 1.25, 1.5, 2];
const BUCKETS = { fix: ["Fix", "Problems found in this PDF."], check: ["Check", "Possible problems. Look at each one and decide."] };
const mobile = () => window.matchMedia("(max-width: 820px)").matches;

/**
 * The fix list placed on the PDF pages. The grouped legend is the accessible equivalent of the page images; pins
 * are buttons. Numbers match the PDF download. The side panel shows the selected item's detail (passed in as `detail`).
 */
export function PagePins({ hasSuggestions = false, entries, tips = [], unknown = [], travel = [], travelIntro = "", limits = [], report, file, selectedId, onSelect: select, detail, focus = null, onPageChange = () => {},
  onReviewMenu, renderLead, summaryCount = 0, special = null, onSpecial = () => {}, technical = null, summaryLeads = false }) {
  const workspaceNode = useRef(null);
  // Docked panes must fit below the header before the document itself scrolls.
  // A full-viewport cap leaves their bottom clipped, sometimes without overflow.
  useEffect(() => {
    const node = workspaceNode.current;
    let frame = 0;
    const update = () => {
      frame = 0;
      if (window.innerWidth < 1200) { node.style.removeProperty('--review-pane-height'); return; }
      const top = Math.max(0, node.getBoundingClientRect().top);
      node.style.setProperty('--review-pane-height', `${Math.max(160, window.innerHeight - top - 16)}px`);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    const observer = new ResizeObserver(schedule);
    observer.observe(document.body);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);
  // On narrow screens the list and detail live in a bottom sheet; choosing anything opens it.
  const [sheetOpen, setSheetOpen] = useState(false);
  const panelRef = useRef(null), opener = useRef(null), toggle = useRef(null);
  const openSheet = () => {
    if (!mobile() || sheetOpen) return;
    opener.current = document.activeElement;
    setSheetOpen(true);
  };
  const closeSheet = () => {
    setSheetOpen(false);
    const target = opener.current;
    (target?.getClientRects().length && target !== document.body ? target : toggle.current)?.focus();
  };
  const onSelect = (item, moveFocus) => { openSheet(); select(item, moveFocus); };
  // Inbox-style entries above and below the issues: the overview and the technical record.
  const canSearch = useMemo(() => report.pages.some(page => page.blocks?.some(b => b.text?.trim())), [report]);
  const chooseSpecial = (kind, result) => { openSheet(); onSpecial(kind, result); };
  const specialEntry = (kind, title, where) => <button type="button" className={`page-pins-entry page-pins-special ${special === kind ? "is-selected" : ""}`}
    aria-current={special === kind ? "true" : undefined} aria-controls="selected-item-analysis" onClick={() => chooseSpecial(kind)}>
    <span className={`page-pin page-pin--${kind}`} aria-hidden="true">{{ overview: "★", properties: "≡", claims: "⌕", summary: "§", revision: "↻" }[kind] || "i"}</span>
    <span><span className="fix-card-title">{title}</span><span className="fix-card-where">{where}</span></span>
  </button>;
  useLayoutEffect(() => {
    if (!sheetOpen) return;
    const panel = panelRef.current;
    const narrow = window.matchMedia("(max-width: 820px)");
    const reset = () => { if (!narrow.matches) setSheetOpen(false); };
    panel.querySelector("button")?.focus({ preventScroll: true });
    const handleKey = event => {
      if (event.defaultPrevented || event.target.closest?.("dialog")) return;
      if (event.key === "Escape") return closeSheet();
      if (event.key !== "Tab") return;
      const controls = Array.from(panel.querySelectorAll("button, a[href], input, select, textarea, summary, [tabindex]"))
        .filter(node => node.tabIndex >= 0 && !node.matches(":disabled") && node.getClientRects().length);
      const first = controls[0], last = controls.at(-1);
      if (!panel.contains(event.target) || event.target === (event.shiftKey ? first : last)) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
      }
    };
    narrow.addEventListener("change", reset);
    document.addEventListener("keydown", handleKey);
    return () => {
      narrow.removeEventListener("change", reset);
      document.removeEventListener("keydown", handleKey);
    };
  }, [sheetOpen]);
  const { pages: pinnedPages, unlocated } = useMemo(() => pagePins(entries, report), [entries, report]);
  // The viewer: which pages, what to draw over them, and how large.
  const [mode, setMode] = useState("issues"), [zoomIndex, setZoomIndex] = useState(0);
  // Only tagged text gives a reading order to show; without it the option is unavailable and says why.
  const hasOrder = useMemo(() => (report.pages || []).some(page => page.logicalBlocks?.some(block => block.text?.trim())), [report]);
  const pages = useMemo(() => {
    const pinsByPage = new Map(pinnedPages.map(page => [page.page, page.pins]));
    // Reserve the rotated page footprint before lazy rendering so earlier pages
    // loading during a long jump cannot push the destination off screen.
    const numbers = (report.pages || []).map(({ number, view, rotation }) => {
      const [x, y, right, top] = view || [];
      const width = right - x, height = top - y;
      const ratio = width > 0 && height > 0 ? (rotation % 180 ? height / width : width / height) : undefined;
      return { page: number, ratio };
    });
    return numbers.map(({ page, ratio }) => ({ page, ratio, pins: mode === "issues" ? pinsByPage.get(page) || [] : [],
      order: mode === "order" && hasOrder ? readingOrderPlacement(report, page).regions : [] }));
  }, [pinnedPages, mode, hasOrder, report]);
  const [shown, setShown] = useState(PAGE_BATCH);
  const service = useRef(null);
  const pageRefs = useRef(new Map());
  useEffect(() => {
    const abort = new AbortController();
    service.current = new EvidenceCropService(file, report, { signal: abort.signal });
    return () => { abort.abort(); service.current?.destroy(); service.current = null; };
  }, [file, report]);
  const selected = special ? null : entries.find(entry => entry.item.id === selectedId)?.number ?? null;
  const scrollTo = (key, moveFocus = false) => requestAnimationFrame(() => requestAnimationFrame(() => {
    const node = pageRefs.current.get(key);
    if (moveFocus) node?.focus({ preventScroll: true });
    node?.scrollIntoView({ block: "start", behavior: "smooth" });
  }));
  /** Bring a page into the rendered list (switching to all pages if needed) and scroll to it. */
  const jump = (page, moveFocus = false) => {
    if (!page) return;
    let index = pages.findIndex(item => item.page === page);
    if (index >= shown) setShown(index + PAGE_BATCH);
    scrollTo(page, moveFocus);
  };
  // "Show on page" from the detail or the drawer: scroll here and highlight the spot, instead of opening a modal.
  // Without a spot to highlight (a whole-document issue), go to the top of the page. With a spot, the page places it
  // once its highlight is drawn; this only brings an unrendered page close enough to load.
  useEffect(() => {
    if (!focus) return;
    setSheetOpen(false);
    if (focus.target?.overlay === "order" && hasOrder) setMode("order");
    else if (focus.target) setMode("issues");
    const node = pageRefs.current.get(focus.page), rect = node?.getBoundingClientRect();
    // Pages redraw (with the highlight) only near the screen, so a far-away page is brought close first.
    const far = !rect || rect.bottom < -600 || rect.top > window.innerHeight + 600;
    if (!focus.quads?.length || !node?.querySelector("img") || far) jump(focus.page, focus.target?.overlay === "order" || mobile());
  }, [focus?.key]);
  const [current, setCurrent] = useState(pages[0]?.page || 1);
  useEffect(() => onPageChange(current), [current]);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const top = workspaceNode.current?.querySelector(".viewer-toolbar")?.getBoundingClientRect().bottom ?? 0;
      const rects = Array.from(pageRefs.current, ([number, node]) => [number, node.getBoundingClientRect()]);
      const page = mostVisiblePage(rects, top, window.innerHeight - (mobile() ? 68 : 0));
      if (page != null) setCurrent(page);
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    const observer = new ResizeObserver(onScroll);
    observer.observe(workspaceNode.current);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);
  const sentinel = useRef(null);
  useEffect(() => {
    const node = sentinel.current;
    if (!node) return undefined;
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) setShown(value => value + PAGE_BATCH); }, { rootMargin: "800px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [shown, pages.length]);
  const [pageInput, setPageInput] = useState("");
  const [enlarge, setEnlarge] = useState(false);
  const excerpt = (special === "claims" || special === "summary") && mode === "issues" && !!focus?.quads?.length;
  // Keep surrounding lines in view until the reader asks to enlarge an excerpt.
  const enlarged = excerpt && enlarge;
  const [fitZoom, setFitZoom] = useState(1);
  const total = (report.pages || []).length;
  const zoom = enlarged ? fitZoom : ZOOMS[zoomIndex];
  const smaller = ZOOMS.findLastIndex(value => value < zoom);
  const larger = ZOOMS.findIndex(value => value > zoom);
  // Every preceding sheet resizes too. Keep the same point under the
  // viewport centre, even when the editor has scrolled away from a highlight.
  const zoomAnchor = useRef(null);
  const changeZoom = index => {
    if (ZOOMS[index] === zoom && !enlarged) return;
    setEnlarge(false);
    const sheet = pageRefs.current.get(current)?.querySelector(".page-pins-sheet");
    const toolbar = workspaceNode.current?.querySelector(".viewer-toolbar");
    if (sheet && toolbar) {
      const rect = sheet.getBoundingClientRect();
      const clip = sheet.parentElement.getBoundingClientRect();
      const top = toolbar.getBoundingClientRect().bottom;
      const bottom = window.innerHeight - (mobile() ? 68 : 0);
      const left = Math.max(rect.left, clip.left), right = Math.min(rect.right, clip.right);
      if (Math.min(bottom, rect.bottom) > Math.max(top, rect.top) && right > left) {
        const x = (left + right) / 2, y = (top + bottom) / 2;
        const v = Math.max(0, Math.min(1, (y - rect.top) / rect.height));
        zoomAnchor.current = { sheet, x, y, u: (x - rect.left) / rect.width, v };
      }
    }
    setZoomIndex(index);
  };
  useLayoutEffect(() => {
    const anchor = zoomAnchor.current;
    zoomAnchor.current = null;
    if (!anchor?.sheet.isConnected) return;
    const { sheet, x, y, u, v } = anchor;
    const rect = sheet.getBoundingClientRect();
    sheet.parentElement.scrollLeft += rect.left + rect.width * u - x;
    window.scrollTo({ top: window.scrollY + rect.top + rect.height * v - y, behavior: "instant" });
  }, [zoom]);
  const position = pages.findIndex(item => item.page === current);
  const toolbar = <div className="viewer-toolbar" role="toolbar" aria-label="Page viewer">
    <div className="viewer-group viewer-pages">
      <button type="button" className="viewer-button" aria-label="Previous page" disabled={position <= 0} onClick={() => jump(pages[position - 1]?.page)}>‹</button>
      <label className="viewer-page-input"><span className="viewer-page-word">Page</span> <input type="number" min="1" max={total} inputMode="numeric" value={pageInput || current}
        onChange={event => setPageInput(event.target.value)} onBlur={() => setPageInput("")}
        onKeyDown={event => { if (event.key === "Enter") { const page = Math.min(total, Math.max(1, Number(pageInput) || current)); setPageInput(""); jump(page); } }} /> <span className="viewer-page-of">of</span><span className="viewer-page-slash" aria-hidden="true">/</span> {total}</label>
      <button type="button" className="viewer-button" aria-label="Next page" disabled={position < 0 || position >= pages.length - 1} onClick={() => jump(pages[position + 1]?.page)}>›</button>
    </div>
    <SegmentedControl legend="Show on the pages" hideLegend name="viewer-mode" size="small" value={mode} onChange={event => setMode(event.target.value)}
      options={[{ value: "issues", label: "Issues" }, { value: "order", label: "Reading order", disabled: !hasOrder }, { value: "none", label: "Page only" }]} />
    {excerpt && <button type="button" className="viewer-button" onClick={() => setEnlarge(!enlarged)}>
      {enlarged ? "Restore view" : "Enlarge excerpt"}
    </button>}
    <div className="viewer-group viewer-zoom">
      <button type="button" className="viewer-button" aria-label="Zoom out" disabled={smaller < 0} onClick={() => changeZoom(smaller)}>−</button>
      <button type="button" className="viewer-button viewer-zoom-value" aria-label={`Zoom ${Math.round(zoom * 100)}%, reset to fit width`} onClick={() => changeZoom(0)}>{zoom === 1 ? "Fit" : `${Math.round(zoom * 100)}%`}</button>
      <button type="button" className="viewer-button" aria-label="Zoom in" disabled={larger < 0} onClick={() => changeZoom(larger)}>+</button>
    </div>
  </div>;
  // Legend selection also brings the item's page into view; on narrow screens the detail comes first instead.
  const choose = (entry, scroll) => {
    onSelect(entry.item, scroll && mobile());
    if (!scroll || mobile()) return;
    const index = pages.findIndex(page => page.pins.some(pin => pin.number === entry.number));
    if (index >= 0) {
      if (index >= shown) setShown(index + PAGE_BATCH);
      return scrollTo(pages[index].page);
    }
  };
  const byNumber = number => entries.find(entry => entry.number === number);
  const legendEntry = entry => {
    const located = !unlocated.includes(entry), current = entry.number === selected;
    return <li key={entry.number}>
      <button type="button" className={`page-pins-entry ${current ? "is-selected" : ""}`} aria-current={current ? "true" : undefined}
        aria-controls="selected-item-analysis" onClick={() => choose(entry, true)}>
        <span className={`page-pin page-pin--${entry.bucket}`} aria-hidden="true">{entry.number}</span>
        <span><span className="fix-card-title">{entry.title}{entry.ai && <span className="fix-ai-tag" title="The on-device AI decided this item"> AI</span>}</span><span className="fix-card-where">{located ? entry.where : unplacedLabel(entry)}</span><span className="review-task-state">{entry.bucket === "fix" ? "Needs fixing" : "Needs review"}</span></span>
      </button>
    </li>;
  };
  return <div className="page-pins" ref={workspaceNode}>
    <aside ref={panelRef} role={sheetOpen ? "dialog" : undefined} aria-modal={sheetOpen || undefined} id="page-pins-panel" className={`page-pins-panel ${sheetOpen ? "is-open" : ""}`} aria-label="Issues and details">
      <div className="page-pins-sheet-header"><Button onClick={onReviewMenu}>Review menu</Button><Button onClick={closeSheet}>Close</Button></div>
      <nav className="page-pins-legend" aria-labelledby="page-pins-title">
        <h2 id="page-pins-title" className="mg-u-sr-only">Issues in this PDF</h2>
        {!summaryLeads && specialEntry("overview", "Overview", "Summary and downloads")}
        {specialEntry("properties", "Document properties", "Title, author, language and other saved details")}
        {summaryCount > 0 && specialEntry("summary", "Review summary claims", "Compare selected statements with other pages")}
        {canSearch && specialEntry("claims", "Check a claim", hasSuggestions ? "Review AI suggestions and build a designer handoff" : "Compare passages and build a designer handoff")}
        {specialEntry("revision", "Check a revision", "Compare this PDF with earlier decisions")}
        {!entries.length && <p className="fix-bucket-empty">Nothing to fix or check was found automatically.</p>}
        {["fix", "check"].map(bucket => {
          const items = entries.filter(entry => entry.bucket === bucket);
          return items.length > 0 && <section key={bucket} className={`fix-bucket fix-bucket--${bucket}`} aria-labelledby={`page-pins-${bucket}`}>
            <h3 id={`page-pins-${bucket}`}>{BUCKETS[bucket][0]} <span className="fix-bucket-count">({items.length})</span></h3>
            <p className="fix-bucket-intro">{BUCKETS[bucket][1]}</p>
            <ol className="page-pins-list">{items.map(legendEntry)}</ol>
          </section>;
        })}
        {/* Opportunities, not problems: collapsed and unnumbered, so the default view stays a fix list. */}
        {travel.length > 0 && <details className="fix-bucket fix-bucket--travel" open={travel.some(item => item.id === selectedId) || undefined}>
          <summary className="fix-bucket-summary">Make it travel further <span className="fix-bucket-count">({travel.length})</span></summary>
          <p className="fix-bucket-intro">{travelIntro}</p>
          <ul className="page-pins-list">{travel.map(item => {
            const current = !special && item.id === selectedId, card = fixCard(item, report);
            return <li key={item.id}><button type="button" className={`page-pins-entry ${current ? "is-selected" : ""}`} aria-current={current ? "true" : undefined}
              aria-controls="selected-item-analysis" onClick={() => onSelect(item, mobile())}>
              <span className="page-pin page-pin--travel" aria-hidden="true">+</span>
              <span><span className="fix-card-title">{card.title}</span>{card.where && <span className="fix-card-where">{card.where}</span>}</span>
            </button></li>;
          })}</ul>
        </details>}
        {(unknown.length > 0 || limits.length > 0) && <details className="fix-bucket fix-bucket--unknown" open={unknown.some(item => item.id === selectedId) || undefined}>
          <summary className="fix-bucket-summary">Couldn’t check {unknown.length > 0 && <span className="fix-bucket-count">({unknown.length})</span>}</summary>
          <p className="fix-bucket-intro">The tool could not decide these. They are limits of this tool, not problems found in your PDF.</p>
          <ul className="page-pins-list">{unknown.map(item => {
            const current = !special && item.id === selectedId, card = fixCard(item, report);
            return <li key={item.id}><button type="button" className={`page-pins-entry ${current ? "is-selected" : ""}`} aria-current={current ? "true" : undefined}
              aria-controls="selected-item-analysis" onClick={() => onSelect(item, mobile())}>
              <span className="page-pin page-pin--unknown" aria-hidden="true">?</span>
              <span><span className="fix-card-title">{card.title}</span>{card.where && <span className="fix-card-where">{card.where}</span>}</span>
            </button></li>;
          })}</ul>
          {limits.length > 0 && <><h4 className="fix-limits-title">Not checked by this tool</h4><ul className="fix-limits">{limits.map(text => <li key={text}>{text}</li>)}</ul></>}
        </details>}
        {tips.map(item => <p key={item.id} className="fix-tip"><strong>Tip:</strong> the reading order looks right to this tool, but only a person can confirm it. Listen to a page with a screen reader, or <button type="button" className="fix-tip-link" onClick={() => onSelect(item, mobile())}>see the reading order</button>.</p>)}
        {specialEntry("technical", "Technical details", "How this PDF was checked")}
        <p className="fix-list-note">This tool doesn’t change your PDF. If changes are needed, edit the source document, export again and check the new PDF.</p>
      </nav>
      {detail}
    </aside>
    <div className="page-pins-main">
    {summaryLeads && renderLead?.(chooseSpecial)}
    {special === "technical" ? <section className="page-pins-technical" aria-label="Technical details">{technical}</section> : <div className="page-pins-pages">
      {toolbar}
      {!hasOrder && <p className="model-note viewer-note">Reading order isn’t available: this PDF has no tags, so screen readers and AI tools have no reading order to follow. Adding tags (the first fix) gives it one.</p>}
      {mode === "order" && <p className="model-note viewer-note">Blue numbers show the order in the PDF’s tags. Screen readers may follow this order. Compare it with the order you expect.</p>}
      {pages.slice(0, shown).map(({ page, ratio, pins, order }) => <PinnedPage ratio={ratio} key={page} page={page} pins={pins} order={order} service={service} selected={selected} zoom={zoom} excerpt={excerpt} enlarged={enlarged} setFitZoom={setFitZoom}
        focus={mode === "issues" && focus?.target?.overlay !== "order" && focus?.page === page ? focus : null} orderText={mode === "order" ? (report.pages[page - 1]?.logicalBlocks || []).map(block => block.text).filter(Boolean) : null}
        onSelect={number => onSelect(byNumber(number).item, mobile())} describe={number => byNumber(number)?.summary}
        pageRef={element => element ? pageRefs.current.set(page, element) : pageRefs.current.delete(page)} />)}
      {shown < pages.length && <div ref={sentinel} className="model-note viewer-more">Loading more pages…</div>}
    </div>}
    </div>
    {/* Narrow screens: a persistent bar opens the list and the selected item's detail as a bottom sheet. */}
    <div className="page-pins-sheet-toggle">
      <button type="button" aria-controls="page-pins-panel" aria-expanded={sheetOpen} ref={toggle} onClick={sheetOpen ? closeSheet : openSheet}>
        Issues ({entries.length}) <span aria-hidden="true">{sheetOpen ? "▾" : "▴"}</span>
      </button>
      {canSearch && <button type="button" aria-controls="selected-item-analysis" onClick={() => chooseSpecial("claims")}>Check a claim{hasSuggestions && " · AI"}</button>}
    </div>
  </div>;
}

/** Which saved property an issue is about, so its pin can sit beside that row. */
const PROPERTY_KINDS = { title: "Title", "title-language": "Title", keywords: "Keywords", "subject-link": "Description (Subject)", language: "Language" };
/** Every saved property an issue is about: publishing details cover four fields. */
export const propertyLabels = item => item.source?.path === "machineMetadata" ? ["Publisher", "Publication date", "Licence", "Identifier"] : [propertyFor(item)].filter(Boolean);
const propertyFor = item => {
  const path = item.source?.path || "", check = item.source?.checkId;
  // Consistency findings about saved values: a title compared with the saved title, or a placeholder or language mismatch.
  const consistency = [item, ...(item.members || [])].map(member => member.comparison?.consistency).filter(Boolean);
  if (consistency.some(found => found.left?.role === "saved" || found.right?.role === "saved")) return "Title";
  const kind = consistency.map(found => PROPERTY_KINDS[found.kind]).find(Boolean);
  if (kind) return kind;
  if (/^(metadataConsistency|deterministicTitle)$/.test(path) || check === "title" || /^semantic\.(title|titleAI)$/.test(path)) return "Title";
  if (path === "authorConsistency") return "Author";
  if (path === "machineMetadata") return "Publisher";
  if (check === "language") return "Language";
  if (path === "semantic.subject") return "Description (Subject)";
  if (path.startsWith("semantic.keyword")) return "Keywords";
  return null;
};

/** Issues with pages but no reliable position say so; others name where they apply instead of a page. */
const unplacedLabel = entry => /^Pages? /.test(entry.where || "") ? `${entry.where}, exact position unknown` : entry.where || "Whole document";

/** Renders one page only when it scrolls near the viewport, then keeps the image until unmount. */
const TOOLTIP_BUCKET = { fix: "Fix", check: "Check" };
/** A numbered pin outside the page images (document properties, whole-document sheet) with the same hover/focus tooltip. */
function TippedPin({ entry, selected, onSelect }) {
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState(null);
  const button = useRef(null);
  const show = () => {
    const rect = button.current?.getBoundingClientRect();
    if (rect) setPlace({ top: rect.bottom + 8, left: Math.max(8, Math.min(rect.right - 300, window.innerWidth - 308)) });
    setOpen(true);
  };
  useEffect(() => {
    if (!open) return undefined;
    const hide = event => { if (event.key === "Escape") setOpen(false); };
    const close = () => setOpen(false);
    document.addEventListener("keydown", hide);
    window.addEventListener("scroll", close, true);
    return () => { document.removeEventListener("keydown", hide); window.removeEventListener("scroll", close, true); };
  }, [open]);
  const id = `pin-tip-doc-${entry.number}`;
  return <span className="page-pins-tipped" onMouseEnter={show} onMouseLeave={() => setOpen(false)}>
    <button ref={button} type="button" className={`page-pin page-pin--${entry.bucket} page-pins-docpin ${selected ? "is-selected" : ""}`} aria-label={`${entry.number}: ${entry.title}`}
      aria-pressed={selected} aria-describedby={open ? id : undefined} onFocus={show} onBlur={() => setOpen(false)} onClick={onSelect}>{entry.number}</button>
    {open && <span role="tooltip" id={id} className="page-pins-tooltip page-pins-tooltip--fixed" style={place || undefined}>
      <span className="page-pins-tooltip-eyebrow">{entry.number}, {TOOLTIP_BUCKET[entry.bucket] || entry.bucket}</span>
      <strong>{entry.title}</strong>
      {entry.summary && <span>{brief(entry.summary)}</span>}
      <span className="page-pins-tooltip-hint">Click for details</span>
    </span>}
  </span>;
}
const brief = text => { const value = String(text || "").trim(); if (value.length <= 160) return value; const cut = value.slice(0, 159); return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), 120))}…`; };
function PinnedPage({ page, ratio, pins, order, service, selected, onSelect, pageRef, describe = () => null, zoom = 1, excerpt = false, enlarged = false, setFitZoom, focus = null, orderText = null }) {
  const element = useRef(null);
  const sheetNode = useRef(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const node = sheetNode.current;
    const observer = new ResizeObserver(() => {
      const width = node.clientWidth, height = node.clientHeight;
      setSize(previous => previous.width === width && previous.height === height ? previous : { width, height });
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  // Hover or keyboard focus on a pin or its outline explains the issue in one line; Escape hides it.
  const [tip, setTip] = useState(null);
  useEffect(() => {
    if (tip == null) return undefined;
    const hide = event => { if (event.key === "Escape") setTip(null); };
    document.addEventListener("keydown", hide);
    return () => document.removeEventListener("keydown", hide);
  }, [tip]);
  const [image, setImage] = useState(null);
  // Rendered once it first comes near the screen; after that it re-renders (for a new mode, zoom or highlight) only
  // while near the screen, so switching to Reading order doesn't queue every page already scrolled past ahead of this one.
  const [visible, setVisible] = useState(false), [near, setNear] = useState(false);
  useEffect(() => {
    const node = element.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => { setNear(entry.isIntersecting); if (entry.isIntersecting) setVisible(true); }, { rootMargin: "600px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const rendered = useRef(null);
  useEffect(() => {
    if (!visible || !near || !service.current) return;
    const wanted = { pins, order, zoom, focusKey: focus?.key };
    const last = rendered.current;
    if (last && last.pins === pins && last.order === order && last.zoom === zoom && last.focusKey === wanted.focusKey) return;
    let url, active = true;
    // Re-render at the zoomed width so text stays sharp; the "Show on page" spot is the last group.
    service.current.renderPage(page, [...pins.map(pin => pin.quads), ...order.map(region => [region.quad]), ...(focus?.quads?.length ? [focus.quads] : [])], Math.round(900 * zoom), () => active).then(result => {
      if (!active || !result) return;
      rendered.current = wanted;
      url = URL.createObjectURL(result.blob);
      setImage({ ...result, url, ...wanted });
    }).catch(() => { if (active) setImage({ failed: true }); });
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [visible, near, page, pins, order, service, zoom, focus?.key]);
  // Pin and order boxes share one array. Never use indexes from a different overlay.
  const boxes = image?.pins === pins && image.order === order ? image.boxes : null;
  // Only a render made for this highlight has its box; an older render would place it in the wrong spot.
  const focusBox = focus?.quads?.length && boxes && image.focusKey === focus.key ? boxes[pins.length + order.length] : null;
  // Once the highlight is drawn, place it at about 40% of the visible height below the sticky toolbar.
  // A box taller than the space starts just below the toolbar.
  const focusRef = useRef(null);
  useLayoutEffect(() => {
    if (!enlarged || !focusBox) return;
    // Observe the available width, independent of the zoomed sheet.
    const pane = sheetNode.current.parentElement;
    const observer = new ResizeObserver(([entry]) => {
      setFitZoom(excerptZoom(focusBox.width, entry.contentRect.width, pane.clientWidth));
    });
    observer.observe(pane);
    return () => observer.disconnect();
  }, [enlarged, focusBox?.width, setFitZoom]);
  useEffect(() => {
    const rect = focusRef.current?.getBoundingClientRect();
    if (!rect) return;
    if (enlarged) {
      // Keep short lines centred, or start at the left edge of a long line.
      const pane = sheetNode.current.parentElement;
      const inset = Math.max(12, (pane.clientWidth - rect.width) / 2);
      pane.scrollLeft += rect.left - pane.getBoundingClientRect().left - inset;
    }
    if (mobile()) element.current?.focus({ preventScroll: true });
    const toolbarHeight = document.querySelector(".viewer-toolbar")?.getBoundingClientRect().height ?? 0;
    const offset = highlightScrollOffset(rect, toolbarHeight, window.innerHeight - (mobile() ? 68 : 0));
    if (Math.abs(offset) > 24) window.scrollTo({ top: window.scrollY + offset, behavior: "smooth" });
  }, [focus?.key, focusBox?.x, focusBox?.y, enlarged, enlarged && zoom]);
  return <section className="page-pins-page" tabIndex={-1} ref={node => { element.current = node; pageRef(node); }} aria-label={`Page ${page}`}>
    <div className="page-pins-page-header"><h3>Page {page}</h3></div>
    {focusBox && focus.info?.statement && <p className="heading-review-excerpt" role="note">“{focus.info.statement}”</p>}
    <div className={`page-pins-zoom${pins.length ? ' has-issue-gutter' : ''}`}>
    <div ref={sheetNode} className="page-pins-sheet" style={{ aspectRatio: image?.width ? image.width / image.height : ratio, width: `${zoom * 100}%` }}>
      {focusBox && <span key={focus.key} ref={focusRef} className={excerpt ? "page-pins-focus excerpt-focus" : "page-pins-focus"} aria-hidden="true" style={{ left: `${focusBox.x * 100}%`, top: `${focusBox.y * 100}%`, width: `${focusBox.width * 100}%`, height: `${focusBox.height * 100}%` }} />}
      {focus && !focus.quads?.length && focus.info && image?.url &&
        <span key={`page-${focus.key}`} className="page-pins-focus-page" aria-hidden="true" />}
      {image?.url && <img src={image.url} alt={`Page ${page} of the PDF`} />}
      {image?.failed && <p className="model-note">This page could not be shown.</p>}
      {!image && <p className="model-note">Loading page {page}…</p>}
      {boxes && order.map((region, index) => {
        // A page rendered before the toggle has no boxes for the order regions until it re-renders.
        const box = boxes[pins.length + index];
        if (!box) return null;
        return <React.Fragment key={`order-${index}`}>
          <span className="page-pins-order-box" aria-hidden="true" style={{ left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.width * 100}%`, height: `${box.height * 100}%` }} />
          {region.label && <span className="page-pins-order-number" aria-hidden="true" style={{ left: `${box.x * 100}%`, top: `${box.y * 100}%` }}>{region.number}</span>}
        </React.Fragment>;
      })}
      {boxes && pins.map((pin, index) => {
        const box = boxes[index];
        if (!box) return null;
        const isSelected = pin.number === selected;
        return <React.Fragment key={pin.number}>
          <span className={`page-pins-box page-pins-box--${pin.bucket} ${isSelected ? "is-selected" : ""}`} aria-hidden="true"
            style={{ left: `${box.x * 100}%`, top: `${box.y * 100}%`, width: `${box.width * 100}%`, height: `${box.height * 100}%` }}
            onMouseEnter={() => setTip(pin.number)} onMouseLeave={() => setTip(null)} onClick={() => onSelect(pin.number)} />
          {tip === pin.number && (() => {
            const above = box.y > 0.7 || (box.y + box.height > 0.85 && box.y > 0.2);
            const top = above ? box.y : Math.min(box.y + box.height, 0.82);
            return <span role="tooltip" id={`pin-tip-${page}-${pin.number}`} className={`page-pins-tooltip ${above ? "is-above" : ""}`}
              style={{ left: `${Math.min(box.x, 0.55) * 100}%`, top: `${top * 100}%` }}>
              <span className="page-pins-tooltip-eyebrow">{pin.number}, {TOOLTIP_BUCKET[pin.bucket] || pin.bucket}</span>
              <strong>{pin.title}</strong>
              {describe(pin.number) && <span>{brief(describe(pin.number))}</span>}
              <span className="page-pins-tooltip-hint">Click for details</span>
            </span>;
          })()}
        </React.Fragment>;
      })}
      {boxes && <GutterMarkers pins={pins} boxes={boxes} size={size} page={page} selected={selected} onSelect={onSelect} tip={tip} setTip={setTip} />}
    </div>
    </div>
    {focus?.info && !focus.info.statement && image?.url && (focusBox || !focus.quads?.length) &&
      <div className="page-pins-focus-info" role="note">
        <strong>{focus.info.eyebrow} · {focus.info.title}</strong>
        {focus.info.text && <span>{focus.info.text}</span>}
        {!focusBox && <span>Check the whole page. The exact location is unavailable.</span>}
      </div>}
    {orderText?.length > 0 && <details className="viewer-order-text"><summary>Text in reading order ({orderText.length})</summary>
      <ol>{orderText.map((text, index) => <li key={index}>{text}</li>)}</ol></details>}
  </section>;
}

/** What the pages themselves show, beside the saved values: the cover title and the language the text reads as. */
export const foundOnPages = report => {
  const cover = report.consistency?.names?.cover?.text, language = report.consistency?.language;
  return { Title: cover ? `On the cover: “${cover}”` : null,
    Language: report.consistency ? (language?.name ? `The text reads as ${language.name}` : "The text’s language couldn’t be worked out") : null };
};
/** Document properties in the detail pane: every saved value, with pins for the issues about each one. */
export function PropertiesPanel({ report, entries, onSelect }) {
  return <article className="properties-panel">
    <p className="fix-detail-eyebrow">Document properties</p>
    <h2 className="review-detail-title" tabIndex={-1}>What is saved in this PDF</h2>
    <p className="properties-intro">This information is saved inside the PDF, not printed on its pages. Search engines, screen readers and AI tools use it to identify the document. The designer can change it in the source document’s file properties.</p>
    <DocumentProperties metadata={report.metadata} title={null} found={foundOnPages(report)} annotate={label => {
      const related = entries.filter(entry => propertyFor(entry.item) === label);
      return related.length > 0 && <span className="page-pins-property-pins">{related.map(entry =>
        <TippedPin key={entry.number} entry={entry} onSelect={() => onSelect(entry.item)} />)}</span>;
    }} />
  </article>;
}
