// Each object has a separate entrance cue, fly direction, and dry-brush edge.
// The actor has its own choreography, independent of these scenic pieces.
const stageCache = new WeakMap();
let stageCount = 0;

const raggedEdge = [
  "M-2 -.05H.07L-.04 .06L.08 .095L-.07 .14L.03 .20L-.02 .24L.11 .27L-.06 .30",
  "L.06 .36L-.09 .39L.04 .44L-.01 .49L.09 .52L-.04 .59L.02 .65L-.08 .69",
  "L.07 .73L-.05 .78L.1 .84L-.02 .88L.03 .92L-.07 1.05H-2Z",
  "M.08 .12l.1 -.018l-.047 .036Z M.05 .29l.11 -.02l-.04 .039Z",
  "M.11 .48l.067 -.021l-.036 .043Z M.05 .67l.11 -.03l-.052 .042Z M.11 .79l.08 -.02l-.039 .035Z",
].join(" ");

function prepareStage(root) {
  const stageID = ++stageCount;
  const pieces = Array.from(root.querySelectorAll("[data-set]"), (node, index) => ({
    node,
    scene: Number(node.dataset.set),
    lastScene: Number(node.dataset.thru ?? node.dataset.set),
    cue: Number(node.dataset.cue),
    fly: node.dataset.fly,
    fragments: Array.from(node.querySelectorAll("[data-shard]")),
    clipID: `ink-edge-${stageID}-${index}`,
    edge: null,
    lastState: "",
  }));
  const gestures = pieces.flatMap((piece) =>
    Array.from(piece.node.querySelectorAll("[data-gesture]"), (node) => ({
      node,
      name: node.dataset.gesture,
      scene: piece.scene,
    }))
  );
  // A part of an object can also move by its own attributes while the object is on stage:
  // data-drift="x y turn" carries it that far, data-stream="span laps phase" runs it across
  // the stage again and again, data-bob="height beats" lifts it, data-sway="angle" rocks it,
  // data-scale="size" brings it to that size. data-pivot="x y" is the point it turns and
  // scales about. A part of the last landscape moves over his leaving instead, and
  // data-from="fraction" holds it still until that much of the leaving has passed.
  const list = (text) =>
    text
      ? text
          .trim()
          .split(/[\s,]+/)
          .map(Number)
      : null;
  const movers = pieces.flatMap((piece) =>
    Array.from(piece.node.querySelectorAll("[data-drift], [data-stream], [data-bob], [data-sway]"), (node) => ({
      node,
      piece,
      drift: list(node.dataset.drift),
      stream: list(node.dataset.stream),
      bob: list(node.dataset.bob),
      sway: list(node.dataset.sway),
      scale: list(node.dataset.scale),
      from: Number(node.dataset.from || 0),
      pivot: list(node.dataset.pivot) || [0, 0],
      last: "",
    }))
  );
  const stage = { pieces, gestures, movers };
  stageCache.set(root, stage);
  return stage;
}

// Allocate an edge only when its object first moves. A static pose needs none.
function addBrushEdge(piece) {
  const svg = piece.node.ownerSVGElement;
  const namespace = svg.namespaceURI;
  const clip = svg.ownerDocument.createElementNS(namespace, "clipPath");
  clip.setAttribute("id", piece.clipID);
  clip.setAttribute("clipPathUnits", "objectBoundingBox");
  piece.edge = svg.ownerDocument.createElementNS(namespace, "path");
  piece.edge.setAttribute("d", raggedEdge);
  clip.append(piece.edge);
  svg.querySelector("defs").append(clip);
}

function ease(value) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

function flyPiece(piece, relative, amount) {
  const { node, fragments } = piece;
  const state = amount <= 0 ? "off" : amount >= 1 ? "on" : `${relative < 0 ? "in" : "out"}${amount.toFixed(3)}`;
  if (state === piece.lastState) return;
  piece.lastState = state;

  node.setAttribute("visibility", amount > 0 ? "visible" : "hidden");
  if (amount === 0) return;
  if (amount === 1) {
    node.removeAttribute("transform");
    node.removeAttribute("clip-path");
    for (const fragment of fragments) fragment.removeAttribute("transform");
    return;
  }

  const travel = 1 - amount;
  const arriving = relative < 0;
  let x = -235;
  let y = arriving ? -10 : 33;
  let angle = -4;
  if (piece.fly === "loft") {
    x = arriving ? 42 : -34;
    y = -178;
    angle = 7;
  } else if (piece.fly === "floor") {
    x = arriving ? 79 : -74;
    y = 116;
    angle = arriving ? 5 : -7;
  } else if (piece.fly === "desk") {
    x = -256;
    y = 93;
    angle = -2;
  } else if (piece.fly === "landscape") {
    x = -32;
    y = 26;
    angle = 0;
  }
  node.setAttribute("transform", `translate(${x * travel} ${y * travel}) rotate(${angle * travel} 438 485)`);
  if (!piece.edge) addBrushEdge(piece);
  node.setAttribute("clip-path", `url(#${piece.clipID})`);
  piece.edge.setAttribute("transform", `translate(${1.42 * amount - 0.21} 0)`);

  // The separate brush-shapes slip off their registration before the flat clears.
  fragments.forEach((fragment, index) => {
    const drift = index % 2 ? -1 : 1;
    fragment.setAttribute("transform", `translate(${drift * travel * 42} ${-travel * (20 + 12 * index)})`);
  });
}

// `finale` is the stretch of the essay over which he leaves the table. `landscape` is the
// scene he walks into, and `table` the last scene whose objects wait for him to turn.
export function setScenery(root, position, movement, reduced = false, { finale = [3, 4], landscape = 4, table = 3 } = {}) {
  const { pieces, gestures, movers } = stageCache.get(root) || prepareStage(root);
  const cuePosition = reduced ? Math.round(position) : position;
  const leaving = (cuePosition - finale[0]) / (finale[1] - finale[0]);
  for (const piece of pieces) {
    const relative = cuePosition < piece.scene ? cuePosition - piece.scene : Math.max(0, cuePosition - piece.lastScene);
    let amount = 0;
    if (piece.scene === landscape) {
      // The pass opens as he looks up. The trail settles under his first step.
      amount = ease((leaving - 0.08 - piece.cue * 0.16) / 0.44);
    } else if (piece.lastScene === table && relative > 0) {
      // Keep the workplace legible until he turns, then clear his legs to walk.
      amount = 1 - ease((leaving - 0.14 - piece.cue * 0.1) / 0.24);
    } else if (relative > -1 && relative < 1) {
      amount = relative < 0 ? ease((relative + 0.69 - piece.cue * 0.18) / 0.47) : 1 - ease((relative - 0.035 - piece.cue * 0.18) / 0.52);
    }
    flyPiece(piece, relative, amount);
  }

  const phase = reduced ? 0 : Math.max(0, Math.min(1, movement)) * Math.PI * 2;
  for (const { node, name, scene } of gestures) {
    if (Math.abs(cuePosition - scene) >= 1) continue;
    const swing = Math.sin(phase);
    if (name === "crank") node.setAttribute("transform", `rotate(${swing * 4} 181 419)`);
    if (name === "page") node.setAttribute("transform", `rotate(${(1 - Math.cos(phase)) * -12} 477 506)`);
    if (name === "speaker-left") node.setAttribute("transform", `rotate(${swing * 2.5} 147 430)`);
    if (name === "speaker-right") node.setAttribute("transform", `rotate(${-swing * 2} 289 427)`);
  }

  const swing = Math.sin(phase);
  for (const mover of movers) {
    const { scene, lastScene } = mover.piece;
    let along;
    if (scene === landscape) {
      if (leaving <= 0) continue;
      along = ease((leaving - mover.from) / (1 - mover.from));
    } else {
      if (cuePosition <= scene - 1 || cuePosition >= lastScene + 1) continue;
      // From half a scene before the object's first scene to half a scene after its last.
      along = Math.max(0, Math.min(1, (cuePosition - scene + 0.5) / (lastScene - scene + 1)));
    }
    let x = 0;
    let y = 0;
    let turn = 0;
    if (mover.drift) {
      x += mover.drift[0] * along;
      y += mover.drift[1] * along;
      turn += (mover.drift[2] || 0) * along;
    }
    if (mover.stream) {
      const [span, laps, lead = 0] = mover.stream;
      x += ((along * laps + lead) % 1) * span;
    }
    if (mover.bob) y -= mover.bob[0] * Math.abs(Math.sin(along * Math.PI * mover.bob[1]));
    if (mover.sway) turn += mover.sway[0] * swing;
    const [pivotX, pivotY] = mover.pivot;
    let transform = `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn.toFixed(2)} ${pivotX} ${pivotY})`;
    if (mover.scale) {
      const size = 1 + (mover.scale[0] - 1) * along;
      transform += ` translate(${pivotX} ${pivotY}) scale(${size.toFixed(3)}) translate(${-pivotX} ${-pivotY})`;
    }
    if (transform === mover.last) continue;
    mover.last = transform;
    mover.node.setAttribute("transform", transform);
  }
}
