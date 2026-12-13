// Every drawing has one skeleton. Hands stay in stage coordinates at the table,
// then the same shoulders, elbows, wrists and ankles turn and walk the mountain path.
// A choreography is one essay's part for him: a pose at the table for each paragraph,
// how far each hand sways there, and the stretch of the essay over which he rises,
// turns and walks away. An essay's stage can carry its own; this one is the first essay's.
// With `drive: [x, y, size]` he does not walk: the view pulls back from the wheel to a car
// at that place on the stage, drawn that many times smaller, and he fades into it.
export const tableChoreography = {
  poses: [
    { lean: -6, nod: -10, far: [455, 486, -27, 572, 416, 0], near: [502, 491, -8, 719, 439, 0.8] },
    { lean: -8, nod: -11, far: [449, 454, -8, 584, 408, 0.3], near: [524, 476, 3, 715, 448, 0.6] },
    { lean: 3, nod: 4, far: [470, 503, -5, 591, 439, 0.5], near: [677, 226, 62, 762, 373, 0.2] },
    { lean: -8, nod: -12, far: [468, 458, 12, 577, 419, 0.7], near: [522, 483, 6, 707, 451, 0.75] },
  ],
  sway: {
    far: [
      [8, -2],
      [10, -11],
      [0, 0],
      [2, -5],
    ],
    near: [
      [0, 0],
      [0, -2],
      [1, -2],
      [-3, -1],
    ],
  },
  finale: [3, 4],
  // The pose in which his near hand holds the earpiece.
  ear: 2,
};
const actors = new WeakMap();
const radians = Math.PI / 180;
const lerp = (from, to, fraction) => from + (to - from) * fraction;
const clamp = (v, max = 1) => Math.max(0, Math.min(max, v));
function smooth(value, start = 0, end = 1) {
  const t = clamp((value - start) / (end - start));
  return t * t * (3 - 2 * t);
}
function rotate(x, y, cx, cy, angle) {
  const cos = Math.cos(angle * radians);
  const sin = Math.sin(angle * radians);
  return [cx + (x - cx) * cos - (y - cy) * sin, cy + (x - cx) * sin + (y - cy) * cos];
}

function bindActor(root) {
  const group = root.querySelector("[data-ink-actor]");
  const find = (name) => group.querySelector("[data-actor-" + name + "]");
  // Author both sides of each calligraphic mark with the same Bézier topology.
  const number = /-?(?:\d*\.)?\d+/g;
  const marks = Array.from(group.querySelectorAll("[data-back]"), (mark) => {
    const back = mark.dataset.back;
    const front = mark.getAttribute("d");
    return { mark, front, back, values: front.match(number).map(Number), target: back.match(number).map(Number), parts: front.split(number) };
  });
  const arms = Array.from(group.querySelectorAll("[data-actor-arm]"), (arm) => ({
    near: arm.dataset.actorArm === "near",
    upperInk: arm.querySelector("[data-upper-ink]"),
    lowerInk: arm.querySelector("[data-lower-ink]"),
    cloth: arm.querySelector("[data-cloth]"),
    wash: arm.querySelector("[data-wash]"),
    stroke: arm.querySelector("[data-stroke]"),
    cuff: arm.querySelector("[data-cuff]"),
    hand: arm.querySelector("[data-hand]"),
    palm: arm.querySelector("[data-palm]"),
    fingers: arm.querySelector("[data-fingers]"),
  }));
  const legs = Array.from(group.querySelectorAll("[data-actor-leg]"), (leg) => ({
    near: leg.dataset.actorLeg === "near",
    trouser: leg.querySelector("[data-trouser]"),
    seam: leg.querySelector("[data-seam]"),
    shoe: leg.querySelector("[data-shoe]"),
  }));
  return {
    group,
    torso: find("torso"),
    head: find("head"),
    hair: find("hair"),
    nape: find("nape"),
    collar: find("collar"),
    earpiece: find("earpiece"),
    face: group.querySelectorAll("[data-face-mark]"),
    marks,
    arms,
    legs,
  };
}

function turnBrushwork(actor, turn) {
  if (actor.lastTurn === turn) return;
  actor.lastTurn = turn;
  for (const brush of actor.marks) {
    let d = turn === 0 ? brush.front : brush.back;
    if (turn > 0 && turn < 1) {
      d = brush.parts[0];
      for (let i = 0; i < brush.values.length; i++) {
        d += lerp(brush.values[i], brush.target[i], turn).toFixed(1) + brush.parts[i + 1];
      }
    }
    brush.mark.setAttribute("d", d);
  }
  actor.nape.setAttribute("opacity", 0.1 + 0.87 * smooth(turn, 0.12, 0.86));
  actor.collar.setAttribute("transform", `translate(0 ${284 * 0.76 * turn}) scale(1 ${1 - 0.76 * turn})`);
  actor.hair.setAttribute("transform", `translate(${-0.8 * turn} ${-41 * turn}) scale(1 ${1 + 0.23 * turn})`);
  for (const mark of actor.face) {
    mark.setAttribute("transform", "translate(" + 642 * turn + " 0) scale(" + (1 - turn) + " 1)");
    mark.setAttribute("opacity", 1 - smooth(turn, 0.1, 0.85));
  }
}

// Each arm is a continuous run of ink, including the bend at the elbow. The
// width of the brush tapers at the wrist independently of the length of the reach.
function sleeve(arm, sx, sy, ex, ey, wx, wy) {
  const u = Math.max(1, Math.hypot(ex - sx, ey - sy));
  const f = Math.max(1, Math.hypot(wx - ex, wy - ey));
  const nx = (sy - ey) / u,
    ny = (ex - sx) / u;
  const fx = (ey - wy) / f,
    fy = (wx - ex) / f;
  const mix = Math.max(0.65, Math.hypot(nx + fx, ny + fy));
  const mx = (nx + fx) / mix,
    my = (ny + fy) / mix;
  const shoulder = arm.near ? 20 : 17;
  const elbow = arm.near ? 22 : 18;
  const wrist = arm.near ? 11 : 9;
  const pt = (x, y) => x.toFixed(1) + " " + y.toFixed(1);
  const start = (w) => pt(sx + nx * w, sy + ny * w);
  const bend = (w) => pt(ex + mx * w, ey + my * w);
  const end = (w) => pt(wx + fx * w, wy + fy * w);
  const upper = (t, w) => pt(lerp(sx, ex, t) + nx * w, lerp(sy, ey, t) + ny * w);
  const lower = (t, w) => pt(lerp(ex, wx, t) + fx * w, lerp(ey, wy, t) + fy * w);
  arm.upperInk.setAttribute("transform", `matrix(${(ex - sx) / 100} ${(ey - sy) / 100} ${nx} ${ny} ${sx} ${sy})`);
  arm.lowerInk.setAttribute("transform", `matrix(${(wx - ex) / 100} ${(wy - ey) / 100} ${fx} ${fy} ${ex} ${ey})`);
  arm.cloth.setAttribute(
    "d",
    `M${start(shoulder)}C${upper(0.19, shoulder + 13)} ${upper(0.62, shoulder + 9)} ${upper(0.86, elbow)}Q${bend(elbow + 4)} ${lower(0.18, elbow + 3)}Q${lower(0.67, wrist + 7)} ${end(wrist)}L${end(-wrist)}Q${lower(0.82, -wrist - 6)} ${lower(0.69, -wrist - 5)}Q${lower(0.38, -elbow - 5)} ${lower(0.17, -elbow - 2)}Q${bend(-elbow)} ${upper(0.83, -elbow - 1)}C${upper(0.7, -shoulder - 4)} ${upper(0.27, -shoulder - 7)} ${start(-shoulder)}Q${pt(sx + ny * 22, sy - nx * 22)} ${start(shoulder)}Z`
  );
  arm.wash.setAttribute(
    "d",
    `M${upper(0.25, shoulder - 2)}Q${upper(0.82, shoulder + 4)} ${bend(elbow)}Q${lower(0.38, elbow + 3)} ${lower(0.92, wrist)}Q${lower(0.64, 4)} ${lower(0.34, 9)}Q${lower(0.16, 12)} ${bend(7)}Q${upper(0.8, 4)} ${upper(0.25, shoulder - 2)}Z`
  );
  arm.stroke.setAttribute(
    "d",
    `M${upper(0.36, shoulder)}Q${upper(0.66, shoulder + 5)} ${bend(elbow)}L${lower(0.19, elbow + 2)}Q${lower(0.11, elbow - 3)} ${bend(elbow - 4)}Q${upper(0.75, shoulder - 5)} ${upper(0.36, shoulder)}Z M${lower(0.27, -elbow + 1)}Q${lower(0.59, -elbow + 2)} ${lower(0.85, -wrist - 1)}Q${lower(0.65, -elbow + 5)} ${lower(0.27, -elbow + 1)}Z`
  );
  arm.cuff.setAttribute(
    "d",
    `M${lower(0.97, wrist)}L${end(wrist)}Q${end(1)} ${end(-wrist)}L${lower(0.94, -wrist - 1)}Q${lower(0.98, 0)} ${lower(0.97, wrist)}Z`
  );
}

function drawHand(arm, wx, wy, angle, grip) {
  arm.hand.setAttribute("transform", `translate(${wx} ${wy}) rotate(${angle})`);
  const hook = 3 + 4 * grip;
  arm.palm.setAttribute("d", `M2-6Q-9-9 -16 -6L-25 -2L-34 0Q-36 3 -29 3L-21 2Q-23 ${hook} -18 ${hook + 1}Q-13 ${hook + 3} -9 7L2 6Z`);
  arm.fingers.setAttribute(
    "d",
    `M0 -6Q-13 -10 -18 -4Q-23 -1 -30 0L-34 2Q-28 2 -18 -2Q-11 -8 0 -6Z M-34 1Q-32 4 -21 1Q-28 5 -34 3Z M-22 4Q-19 ${hook + 3} -13 ${hook + 1}Q-19 ${hook + 5} -22 4Z`
  );
}

function gestureAt(sway, scene, near, wave) {
  const [x, y] = sway[near ? "near" : "far"][scene];
  return [x * wave, y * wave];
}

function pathX(walk) {
  return 674 - 244 * walk - 17 * Math.sin(Math.PI * walk);
}
function pathY(walk) {
  return 525 - 85 * walk - 8 * Math.sin(Math.PI * walk);
}
function distanceScale(walk) {
  return lerp(0.76, 0.245, walk);
}

// A planted shoe holds its place on the path for half a stride. Its partner
// swings past it, lifts at midstep and lands before taking the body weight.
function stepOnPath(walk, near) {
  const offset = near ? 1 : 0;
  const step = walk * 6 + offset;
  const cycle = Math.floor(step / 2) * 2 - offset;
  const start = clamp((cycle + 0.5) / 6);
  const end = clamp((cycle + 2.5) / 6);
  const swing = smooth(clamp(step - Math.floor(step / 2) * 2 - 1));
  const at = lerp(start, end, swing);
  const side = near ? 18 : -18;
  return [pathX(at) + side * distanceScale(at), pathY(at) - 22 * distanceScale(walk) * Math.sin(Math.PI * swing), Math.sin(Math.PI * swing)];
}

function drawLeg(leg, rise, walk, walkBlend, cx, cy, scale) {
  const side = leg.near ? 1 : -1;
  const hipX = 690 + side * 21,
    hipY = 492;
  const [footX, footY, swing] = stepOnPath(walk, leg.near);
  const stayX = 690 + side * 20,
    stayY = 506 + rise * 210;
  const x = lerp(stayX, 690 + (footX - cx) / scale, walkBlend);
  const y = lerp(stayY, 510 + (footY - cy) / scale, walkBlend);
  const kx = lerp(672 + side * 13, lerp(hipX, x, 0.52) - 7 - 27 * swing * walkBlend, rise);
  const ky = lerp(494, lerp(hipY, y, 0.54) - 16 * swing * walkBlend, rise);
  leg.trouser.setAttribute(
    "d",
    `M${hipX - 22} ${hipY}Q${kx - 18} ${ky - 19} ${kx - 20} ${ky}Q${kx - 19} ${ky + 24} ${x - 11} ${y - 8}L${x + 9} ${y - 7}Q${kx + 10} ${ky + 25} ${kx + 16} ${ky + 5}Q${kx + 21} ${ky - 19} ${hipX + 23} ${hipY + 1}Z`
  );
  leg.seam.setAttribute(
    "d",
    `M${hipX + 12} ${hipY + 9}Q${kx + 7} ${ky - 18} ${kx + 8} ${ky + 2}Q${kx + 4} ${ky + 26} ${x + 6} ${y - 13}L${x + 9} ${y - 8}Q${kx + 7} ${ky + 18} ${kx + 15} ${ky + 4}Q${kx + 16} ${ky - 9} ${hipX + 12} ${hipY + 9}Z`
  );
  leg.shoe.setAttribute(
    "d",
    `M${x - 11} ${y - 12}Q${x - 15} ${y - 6} ${x - 26} ${y - 3}Q${x - 29} ${y + 2} ${x - 17} ${y + 2}L${x + 11} ${y}L${x + 9} ${y - 9}Z`
  );
}

export function poseActor(root, position, movement = 0, choreography = tableChoreography) {
  let actor = actors.get(root);
  if (!actor) {
    actor = bindActor(root);
    actors.set(root, actor);
  }
  const { poses, sway: handSway, ear: earPose } = choreography;
  const [finaleStart, finaleEnd] = choreography.finale;
  const last = poses.length - 1;
  const p = clamp(position, finaleEnd);
  const finale = clamp((p - finaleStart) / (finaleEnd - finaleStart));
  const index = Math.min(last, Math.floor(p));
  const after = Math.min(last, index + 1);
  const t = Math.min(last, p) - index,
    blend = smooth(t),
    lift = Math.sin(Math.PI * t);
  const from = poses[index],
    to = poses[after];
  const drive = choreography.drive;
  const onFoot = drive ? 0 : finale;
  const rise = smooth(onFoot, 0.07, 0.42);
  const turn = smooth(onFoot, 0.15, 0.55);
  const walk = smooth(onFoot, 0.29, 1);
  const walkBlend = smooth(onFoot, 0.3, 0.46);
  const wave = Math.sin(clamp(movement) * Math.PI * 2) * (1 - smooth(finale, 0, 0.1));
  const scale = lerp(1, 0.76, rise) - 0.515 * walk;
  const centerX = lerp(690, 674, rise) + pathX(walk) - 674;
  const groundY = lerp(510, 525, rise) + pathY(walk) - 525;
  const sway = Math.sin(walk * 6 * Math.PI) * walkBlend;
  const centerY = groundY - (206 * rise + 3.2 * Math.abs(sway)) * scale;
  const lean = lerp(lerp(from.lean, to.lean, blend) + 0.65 * wave, 1.8 * sway, rise);
  const nod = lerp(lerp(from.nod, to.nod, blend) + wave, 12, smooth(onFoot, 0, 0.21)) - 10 * turn;
  let [placeX, placeY, size] = [centerX, centerY, scale];
  if (drive) {
    const pull = smooth(finale, 0.1, 0.46);
    placeX = lerp(placeX, drive[0], pull);
    placeY = lerp(placeY, drive[1], pull);
    size = lerp(size, drive[2], pull);
    actor.group.setAttribute("opacity", (1 - smooth(finale, 0.16, 0.4)).toFixed(3));
  }
  actor.group.setAttribute("transform", `translate(${placeX} ${placeY}) scale(${size}) translate(-690 -510)`);
  actor.torso.setAttribute("transform", `rotate(${lean} 690 510)`);
  actor.head.setAttribute("transform", `translate(${20 * turn} 0) rotate(${nod} 670 277)`);
  actor.earpiece.setAttribute("opacity", earPose == null ? 0 : clamp((0.85 - Math.abs(p - earPose)) * 2));
  turnBrushwork(actor, turn);
  for (const leg of actor.legs) drawLeg(leg, rise, walk, walkBlend, centerX, centerY, scale);
  for (const arm of actor.arms) {
    const near = arm.near;
    const side = near ? "near" : "far";
    const [sx, sy] = rotate(near ? 743 : 635, near ? 319 : 312, 690, 510, lean);
    let [tipX, tipY, angle, ex, ey, grip] = from[side].map((v, i) => lerp(v, to[side][i], blend));
    const here = gestureAt(handSway, index, near, wave),
      next = gestureAt(handSway, after, near, wave);
    tipX += lerp(here[0], next[0], blend);
    tipY += lerp(here[1], next[1], blend) - lift * (near ? 19 : 29);
    const contact = near && earPose != null ? Math.max(0, 1 - Math.abs(p - earPose)) : 0;
    const ear = rotate(677, 226, 670, 277, nod);
    const [earX, earY] = rotate(...ear, 690, 510, lean);
    tipX += (earX - 677) * contact;
    tipY += (earY - 226) * contact;
    angle -= lift * (near ? 5 : 11);
    ex += lift * (near ? 6 : 2);
    ey -= lift * 12;
    const release = smooth(onFoot, 0.055, 0.43);
    const stride = (near ? 1 : -1) * sway;
    tipX = lerp(tipX, near ? 763 + stride * 17 : 623 + stride * 18, release);
    tipY = lerp(tipY, near ? 519 - stride * 10 : 507 - stride * 14, release) - 42 * Math.sin(Math.PI * release);
    ex = lerp(ex, near ? 772 + stride * 8 : 609 + stride * 10, release);
    ey = lerp(ey, near ? 412 - stride * 6 : 405 - stride * 8, release);
    angle = lerp(angle, near ? -82 - stride * 11 : -89 - stride * 13, release);
    grip = lerp(grip, 0.85, release);
    const wx = tipX + 34 * Math.cos(angle * radians),
      wy = tipY + 34 * Math.sin(angle * radians);
    sleeve(arm, sx, sy, ex, ey, wx, wy);
    drawHand(arm, wx, wy, angle, grip);
  }
}
