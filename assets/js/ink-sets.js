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
  const stage = { pieces, gestures };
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

export function setScenery(root, position, movement, reduced = false) {
  const { pieces, gestures } = stageCache.get(root) || prepareStage(root);
  const cuePosition = reduced ? Math.round(position) : position;
  for (const piece of pieces) {
    const relative = cuePosition < piece.scene ? cuePosition - piece.scene : Math.max(0, cuePosition - piece.lastScene);
    let amount = 0;
    if (piece.scene === 4) {
      // The pass opens as he looks up. The trail settles under his first step.
      amount = ease((cuePosition - 3.08 - piece.cue * 0.16) / 0.44);
    } else if (piece.lastScene === 3 && relative > 0) {
      // Keep the workplace legible until he turns, then clear his legs to walk.
      amount = 1 - ease((relative - 0.14 - piece.cue * 0.1) / 0.24);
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
}
