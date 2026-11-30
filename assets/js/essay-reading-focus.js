const focusSteps = 7;
const highlightName = (level) => `essay-focus-${level}`;

// Keep ranges on the original text nodes so the browser still owns line breaking,
// italics, text selection and find-in-page in both languages.
function measureTextLines(text, scrollY, lines) {
  let start = 0;
  while (start < text.length) {
    const range = new Range();
    range.setStart(text, start);
    range.setEnd(text, start + 1);
    const first = range.getBoundingClientRect();
    if (!first.height) {
      start++;
      continue;
    }

    let end = start + 1;
    let upper = text.length;
    while (end < upper) {
      const probe = Math.ceil((end + upper) / 2);
      range.setEnd(text, probe);
      if (range.getBoundingClientRect().bottom <= first.bottom + 1) end = probe;
      else upper = probe - 1;
    }
    range.setEnd(text, end);
    lines.push({ range, center: scrollY + first.top + first.height / 2, level: 0 });
    start = end;
  }
}

export function createReadingFocus(paragraphs) {
  const registry = window.CSS?.highlights;
  const available = registry && typeof Highlight === "function";
  let lines = [];
  let maxScroll = 0;
  let lineHeight = 0;
  let readingTop = 0;
  let needsMeasure = true;

  function measure() {
    needsMeasure = true;
  }

  function clear() {
    if (!lines.length) return;
    for (let level = 1; level <= focusSteps; level++) registry.delete(highlightName(level));
    lines = [];
    needsMeasure = true;
  }

  function measureWindow(y) {
    clear();
    for (const paragraph of paragraphs) {
      const nodes = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT);
      while (nodes.nextNode()) measureTextLines(nodes.currentNode, y, lines);
    }
    lineHeight = parseFloat(getComputedStyle(paragraphs[0]).lineHeight);
    readingTop = Math.max(0, document.querySelector(".navbar")?.getBoundingClientRect().bottom ?? 0);
    maxScroll = Math.max(0, document.documentElement.scrollHeight - document.documentElement.clientHeight);
    needsMeasure = false;
  }

  function draw(scrollY, height, reduced, readingBottom) {
    if (!available) return;
    if (reduced || readingBottom == null || height <= 0) {
      clear();
      return;
    }
    if (needsMeasure) measureWindow(scrollY);
    if (!lines.length) return;
    const changed = new Set();
    const bottom = Math.min(height, readingBottom);
    const visibleTop = Math.max(readingTop, lines[0].center - scrollY - lineHeight / 2);
    const usable = Math.max(0, bottom - visibleTop);
    // Keep at least four fifths of the reading pane sharp. If the title takes up
    // most of the opening screen, also give the first two lines full clarity.
    const band = Math.min(usable * 0.2, lineHeight * 2.5);
    const entrance = Math.max(0, Math.min(1, (usable / lineHeight - 2) / 2));
    // At the foot of the document, the last lines also get their turn in focus.
    const endFade = Math.min(1, Math.max(0, (maxScroll - scrollY) / (height * 0.22)));
    for (const line of lines) {
      const center = line.center - scrollY;
      const inBand = band > 0 && center > bottom - band && center < bottom + lineHeight / 2;
      const amount = inBand ? Math.min(1, (center - bottom + band) / band) : 0;
      const level = Math.round(focusSteps * amount * entrance * endFade);
      if (level === line.level) continue;
      changed.add(line.level);
      changed.add(level);
      line.level = level;
    }
    for (const level of changed) {
      if (!level) continue;
      const ranges = lines.filter((line) => line.level === level).map((line) => line.range);
      if (ranges.length) registry.set(highlightName(level), new Highlight(...ranges));
      else registry.delete(highlightName(level));
    }
  }

  return { measure, draw };
}
