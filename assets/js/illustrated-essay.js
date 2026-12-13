import { poseActor, tableChoreography } from "./ink-actor.js";
import { setScenery } from "./ink-sets.js";
import { createReadingFocus } from "./essay-reading-focus.js";

const essay = document.querySelector(".illustrated-essay");
const stage = essay.querySelector(".ink-stage");
const reading = essay.querySelector(".essay-reading");
const prose = essay.querySelector(".essay-prose");
const lowerAnchor = essay.querySelector(".essay-lower-anchor");
const paragraphs = Array.from(prose.querySelectorAll(":scope > p"));
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (fraction) => Math.max(0, Math.min(1, fraction));
// An essay's stage may carry its own part for the figure and its own scenes.
const score = stage?.querySelector("[data-ink-choreography]");
const choreography = score ? JSON.parse(score.textContent) : tableChoreography;
const scenes = score ? { finale: choreography.finale, landscape: choreography.landscape, table: choreography.table } : undefined;

// With reduced motion each paragraph shows one still. None of them is the middle of his walk.
function still(position) {
  const [start, end] = choreography.finale;
  const step = Math.round(position);
  return step > start && step < end ? end : step;
}

if (stage && lowerAnchor && paragraphs.length > 1) {
  const focus = createReadingFocus(paragraphs);
  let stops = [];
  let readingPageBottom = 0;
  let readingBottom = 0;
  let lineHeight = 0;
  let tailSpace = 0;
  let fadeLimit = 0;
  let frame = 0;
  let needsLayout = true;

  // Each paragraph has a scroll coordinate at which its pose is fully drawn.
  // Read text geometry only on layout changes. The moving stage never sets these coordinates.
  function measureStops() {
    lineHeight = parseFloat(getComputedStyle(paragraphs[0]).lineHeight);
    fadeLimit = 1.3 * parseFloat(getComputedStyle(document.documentElement).fontSize);
    const lowerTop = lowerAnchor.getBoundingClientRect().top;
    // The picture rests in one place, at the foot of the screen, from the first line on.
    const stageTop = Math.round(lowerTop) + "px";
    if (essay.style.getPropertyValue("--essay-stage-top") !== stageTop) {
      essay.style.setProperty("--essay-stage-top", stageTop);
    }
    // Leave the last line at the lower edge of the reading area at full scroll.
    // In landscape, reserve the available height for the closing lines first.
    const navBottom = document.getElementById("navbar")?.getBoundingClientRect().bottom ?? 0;
    const closingMargin = Math.min(lineHeight * 0.75, Math.max(0, lowerTop - 18 - navBottom - 3.1 * lineHeight));
    const afterArticle = Math.max(0, document.documentElement.scrollHeight - (reading.getBoundingClientRect().bottom + window.scrollY));
    const tail = Math.max(0, Math.round(window.innerHeight - lowerTop + 18 + closingMargin - afterArticle));
    tailSpace = tail;
    if (reading.style.getPropertyValue("--essay-tail-space") !== tail + "px") {
      reading.style.setProperty("--essay-tail-space", tail + "px");
    }
    const y = window.scrollY;
    const limit = Math.max(0, document.documentElement.scrollHeight - document.documentElement.clientHeight);
    readingPageBottom = y + reading.getBoundingClientRect().bottom;
    const readingLine = lowerTop * 0.52;
    stops = paragraphs.map((paragraph, i) => {
      if (i === 0) return 0;
      const bounds = paragraph.getBoundingClientRect();
      const inset = i === paragraphs.length - 1 ? bounds.height * 0.8 : bounds.height * 0.35;
      return Math.max(0, Math.min(limit, y + bounds.top + inset - readingLine));
    });
    // An essay that closes on short paragraphs cannot bring them up to the reading line,
    // so several stops would fall on the last scroll position together. Its stage asks
    // for the stops to keep their spacing and end exactly there instead.
    if (choreography.closing === "spread") {
      const reach = paragraphs.map((paragraph, i) => {
        const bounds = paragraph.getBoundingClientRect();
        const inset = i === paragraphs.length - 1 ? bounds.height * 0.8 : bounds.height * 0.35;
        return Math.max(0, y + bounds.top + inset - readingLine);
      });
      const end = reach[reach.length - 1];
      if (end > limit && end > 0) stops = reach.map((stop, i) => (i === 0 ? 0 : (stop * limit) / end));
    }
    // The coffee scene holds while its paragraph is read, then the book scene begins.
    stops[0] = Math.min(stops[1] * 0.56, window.innerHeight * 0.6);
    focus.measure();
    needsLayout = false;
  }

  function draw() {
    frame = 0;
    if (needsLayout) measureStops();
    const y = window.scrollY;
    if (!stage.getBoundingClientRect().width) return;
    // Over that hold the grinder turns once and the finger levels the grounds.
    const opening = stops[0] > 0 ? clamp(y / stops[0]) : Number(y > 0);
    let i = 0;
    while (i < stops.length - 2 && y >= stops[i + 1]) i++;
    const distance = stops[i + 1] - stops[i];
    const fraction = distance > 0 ? clamp((y - stops[i]) / distance) : Number(y > 0);
    const position = i + fraction;
    const pose = reduced.matches ? still(position) : position;
    const gesture = reduced.matches ? 0 : opening < 1 ? opening : fraction;

    // The prose reads down to just above the picture.
    readingBottom = lowerAnchor.getBoundingClientRect().top - 18;
    const clipBottom = Math.max(0, readingPageBottom - y - readingBottom);
    // When only the bottom padding is clipped, the final line is fully inked.
    const fade = Math.max(0, Math.min(fadeLimit, clipBottom - tailSpace));
    reading.style.setProperty("--essay-clip-bottom", clipBottom + "px");
    reading.style.setProperty("--essay-fade-edge", clipBottom + fade + "px");
    setScenery(stage, pose, gesture, reduced.matches, scenes);
    poseActor(stage, pose, gesture, choreography);
    focus.draw(y, window.innerHeight, reduced.matches, readingBottom);
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function layoutChanged() {
    needsLayout = true;
    schedule();
  }

  function pageThroughText(event) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target !== document.body && event.target !== document.documentElement) return;
    if (!["PageDown", "PageUp", " "].includes(event.key)) return;
    const navBottom = document.getElementById("navbar")?.getBoundingClientRect().bottom ?? 0;
    // Keep one line in common so a page turn never skips the text above the art.
    const backwards = event.key === "PageUp" || (event.key === " " && event.shiftKey);
    const edge = backwards ? Math.min(readingBottom, stage.getBoundingClientRect().top - 18) : readingBottom;
    const step = Math.max(lineHeight, edge - Math.max(0, navBottom) - lineHeight);
    event.preventDefault();
    window.scrollBy({ top: backwards ? -step : step, behavior: "instant" });
  }

  essay.classList.add("essay-spread");
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("keydown", pageThroughText);
  window.addEventListener("resize", layoutChanged);
  window.addEventListener("pageshow", layoutChanged);
  reduced.addEventListener("change", schedule);
  if (window.ResizeObserver) {
    const observer = new ResizeObserver(layoutChanged);
    observer.observe(prose);
    observer.observe(reading);
    observer.observe(essay.querySelector(".essay-header"));
  }
  document.fonts?.ready.then(layoutChanged);
  draw();
}
