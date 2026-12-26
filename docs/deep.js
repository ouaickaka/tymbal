// The drawing of the journey, one shader in characters: the artery under the skin, the way in, the artery from inside
// and the heart. It holds no state of its own: it draws the moment it is given.
function deepInk(canvas) {
  const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false });
  if (!gl) return { fit() {}, draw() {}, clear() {}, frame() {} };
  const MARKS = ' .:-=+*oa#%@';
  // Less detail, a step at a time, for a graphics card that cannot keep up: size of a character, and pixels per point.
  const LEVELS_OF_DETAIL = [[7, 11, 1.5], [9, 14, 1], [12, 19, 0.75]];
  let detail = 0, slow = 0, last = 0;
  const VERT = `#version 300 es
in vec2 at; void main() { gl_Position = vec4(at, 0, 1); }`;
  const FRAG = `#version 300 es
precision highp float;
uniform vec2 res, cell, mouse, from, vp; uniform float dpr, T, flow, travel, mouseOn, pulseX, mid, hole, heart, squeeze, burst, dark, gentle, near, dent, veil;
uniform float waves[6], beats[8]; uniform vec4 quiet[10]; uniform sampler2D atlas; uniform int look;
out vec4 o;
float hash(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
// A red cell is a dish: bright at its rim.
float dish(float d) { return d > 1. ? 0. : d > .5 ? .9 : .55; }
float blood(vec2 q, float size, float lane) {
  float u = q.x - flow * size, n = floor(u / 74.), h = hash(vec2(n, lane));
  if (h < .3) return 0.;
  return dish(length(vec2(u - (n + .3 + .4 * h) * 74., q.y - (h - .65) * 34.) / vec2(24., 17.) / size));
}
// At rest: the artery under the skin, wall to wall.
float skin(vec2 p) {
  float swell = 0., seen = 0.;
  for (int i = 0; i < 6; i++) { float w = exp(-pow((p.x - waves[i]) / 70., 2.)); swell += w; }
  float c = mid + sin(p.x * .0042 + 1.2) * 62. + sin(p.x * .0117) * 16.;
  float R = 112. * (1. + .26 * swell), d = (p.y - c) / R, L = 0.;
  if (abs(d) < 1.) {
    L = abs(d) > .8 ? .62 + .2 * step(d, 0.) - .2 * (abs(d) - .8) : .13 + .06 * noise(p * .06 - vec2(flow * .03, 0));
    if (abs(d) < .78) for (int k = -1; k <= 1; k++) L = max(L, blood(vec2(p.x + float(k) * 31., (d - float(k) * .46) * R), .9 + .1 * float(k), float(k) + 2.));
  }
  // Thinner vessels leave it, up and down.
  for (int k = 0; k < 6; k++) {
    float x0 = res.x * (.08 + .17 * float(k)), dir = (k % 2 == 0) ? -1. : 1., t = p.x - x0;
    if (t > 0. && t < 330.) {
      float y = c + dir * (70. + t * .62 + sin(t * .03 + float(k)) * 14.), w = 17. * (1. - t / 380.) * (1. + .5 * swell), e = abs(p.y - y) / w;
      if (e < 1.) L = max(L, e > .55 ? .5 : .16 + blood(vec2(p.x, (p.y - y)), .5, float(k)) * .7);
    }
  }
  L += .2 * swell * step(.01, L);
  float ear = smoothstep(270., 90., length(p - mouse)) * mouseOn;
  float walk = exp(-pow((p.x - pulseX) / 170., 2.)) * (1. - mouseOn);
  float open = max(ear, walk * .8);
  // Coming close, on the way in, shows what is under the point held.
  float under = smoothstep(340., 80., length(p - from)) * near;
  float out_ = min(1., L * (.14 + max(1.25 * ear, max(.66 * walk, max(.83 * gentle, .9 * under)))));
  // Deeper down, smaller vessels that only the stethoscope finds.
  if (L == 0.) { float deep = noise(vec2(p.x * .012 - flow * .004, p.y * .03 + noise(p * .006) * 6.)); out_ = max(out_, smoothstep(.72, .82, deep) * .34 * max(ear * smoothstep(300., 130., abs(p.y - c)), under)); }
  // The rim of the stethoscope.
  if (mouseOn > 0. && abs(length(p - mouse) - 250.) < 4.) out_ = max(out_, .2 * step(.5, hash(floor(p / cell))));
  // Skin itself, a few dots that thin out where you listen.
  if (out_ == 0.) out_ = step(.965, hash(floor(p / cell))) * .08 * (1. - open);
  return out_;
}

// Inside the artery, going along it. Only depth moves: the view never turns.
float tunnel(vec2 p) {
  vec2 d = (p - vp) / (res.y * .5) * vec2(min(1., res.y / res.x * 1.45), 1.);
  float r = max(length(d), .02), a = atan(d.y, d.x) / 6.28318 + .5;
  float z0 = 1. / r, press = 0.;
  // Each beat comes down the tunnel as a squeeze.
  for (int i = 0; i < 8; i++) if (beats[i] >= 0.) press += exp(-pow((z0 - (7. - beats[i] * 7.)) * 1.5, 2.)) * exp(-beats[i] * .3);
  press = min(press, 1.);
  float z = (1. - .26 * press - .08 * squeeze) / r, u = z + travel;
  float bend = noise(vec2(a * 7., u * .6)) * 1.6;
  float fold = pow(.5 + .5 * sin(u * 3.2 + bend), 3.);
  float tissue = noise(vec2(a * 30., u * 3.)), streak = noise(vec2(a * 48., u * .35));
  float fog = smoothstep(5., .7, z); fog *= fog * .5 + .5;
  float L = (.04 + .44 * fold + .06 * tissue * tissue + .16 * smoothstep(.66, .92, streak)) * fog + press * .24 * fog;
  // A few large cells on three circles around the way.
  for (int k = 0; k < 3; k++) {
    float rho = k == 0 ? .24 : k == 1 ? .48 : .76;
    float zc = rho / r; if (zc > 5.) continue;
    float N = floor(4. + rho * 7.), cu = zc + travel * (1.3 - rho * .4), ai = floor(a * N), zi = floor(cu / 1.7), h = hash(vec2(ai + float(k) * 17., zi));
    if (h > .42) continue;
    vec2 off = vec2((fract(a * N) - .5 - (h - .2) * .6) * 6.28318 / N * rho, (fract(cu / 1.7) - .5 - (h - .2) * .8) * 1.7);
    float c = dish(length(off / vec2(.145, .23 + .05 * h))) * .78 * smoothstep(5., 1.6, zc);
    if (c > 0.) L = max(L * .5, c);
  }
  return clamp(L, 0., 1.);
}
float dot2(vec2 v) { return dot(v, v); }
float sdHeart(vec2 p) {
  p.x = abs(p.x);
  if (p.y + p.x > 1.) return sqrt(dot2(p - vec2(.25, .75))) - sqrt(2.) / 4.;
  return sqrt(min(dot2(p - vec2(0., 1.)), dot2(p - .5 * max(p.x + p.y, 0.)))) * sign(p.x - p.y);
}
// The heart, bigger than the window, closing and opening on the beat.
float chamber(vec2 p) {
  float S = min(res.x / 1.22, res.y / .86) * (1. - .12 * squeeze);
  vec2 q = vec2((p.x - res.x * .5) / S, (res.y * .5 - p.y) / S + .6);
  q += (vec2(noise(q * 7. + T * .12), noise(q * 7. + 9. - T * .1)) - .5) * .045;
  float sd = sdHeart(q), L;
  vec2 rad = q - vec2(0., .56);
  float a = atan(rad.y, rad.x), len = length(rad);
  if (sd > -.075) {
    // The wall: thick muscle, its fibres lying along it. Beyond it, the dark of the chest.
    float fibre = pow(.5 + .5 * sin(sd * 230. + noise(vec2(a * 9., sd * 20.)) * 7.), 3.);
    if (sd < -.058 || abs(sd - .045) < .008) L = .92;
    else if (sd < .045) L = .4 + .4 * fibre + .1 * noise(q * 60.);
    else L = (.1 + .12 * fibre) * smoothstep(.45, .05, sd);
  } else {
    float deep = smoothstep(.075, .4, -sd);
    L = .04 + .1 * (1. - deep);
    // Cords of muscle standing off the wall.
    float cord = noise(vec2(a * 30. + noise(q * 4.) * 3., len * 3.));
    L = max(L, smoothstep(.64, .84, cord) * (1. - smoothstep(.08, .22, -sd)) * .7);
    // Blood in it, drawn toward the way out at the top, in three depths.
    for (int k = 0; k < 3; k++) {
      float s = .042 + .024 * float(k);
      vec2 g = (q + vec2(sin(T * .5 + q.y * 5. + float(k)) * .02, -T * (.05 + .03 * float(k)))) / s;
      vec2 i = floor(g); float h = hash(i + float(k) * 31.);
      if (h < .22) L = max(L, dish(length((fract(g) - .5 - (vec2(h, fract(h * 17.)) - vec2(.11, .5)) * .5) / vec2(.32, .24))) * (.32 + .22 * float(k)));
    }
  }
  return clamp(L, 0., 1.);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, res.y * dpr - gl_FragCoord.y) / dpr;
  vec2 c = (floor(p / cell) + .5) * cell, in_ = fract(p / cell);
  float far = length(res) * 1.15, L = 0., solid = 0.;
  float wob = (noise(c * .02 + T * .5) - .5) * 60. * step(.001, hole);
  float dIn = length(c - from) + wob, rIn = hole * far;
  float dH = length(c - vp) + wob * step(.001, heart), rH = heart * heart * far * .75;
  if (burst > 0.) {
    // The heart in pieces, each thrown out from the middle at its own speed, with the page behind them.
    vec2 mid_ = res * .5, d = c - mid_;
    float out_ = burst * (2. - burst);
    float lit_ = 0.;
    for (int k = 0; k < 3; k++) {
      float speed = 1.6 + 2.6 * float(k);
      vec2 q = mid_ + d / (1. + out_ * speed);
      float h = hash(floor(q / 26.) + float(k) * 7.);
      if (h > .34 + burst * .66) lit_ = max(lit_, chamber(q) * (1.55 - burst * .5));
    }
    // And the shock of it, a ring of the brightest.
    float ring = abs(length(d) - out_ * far * .8) / (14. + 60. * burst);
    lit_ = max(lit_, (1. - ring) * (1. - burst));
    float v = clamp(lit_, 0., 1.);
    float id = floor(pow(v, .75) * 11.99), ink_ = texture(atlas, vec2((id + in_.x) / 12., in_.y)).a * smoothstep(.16, .34, v) * (1. - smoothstep(.55, 1., burst));
    vec3 hot = mix(vec3(.855, .133, .235), vec3(1., .84, .8), smoothstep(.55, 1., v));
    // One flash, red and short.
    float flash = .42 * (1. - smoothstep(.04, .3, burst));
    o = vec4(hot * ink_ + vec3(.55, .05, .12) * flash * (1. - ink_), ink_ + flash * (1. - ink_));
    return;
  }
  if (heart > 0. && dH < rH) { L = chamber(c); solid = 1.; }
  else if (hole > 0. && dIn < rIn) { L = tunnel(c); solid = 1.; }
  else {
    // The skin comes closer to the point held, and gives under it with each beat.
    vec2 away = c - from; float dist = max(length(away), 1.);
    vec2 q = from + away / (1. + .55 * near) + away / dist * dent * 44. * exp(-pow(dist / 190., 2.)) * smoothstep(0., 60., dist);
    L = skin(q);
    // Where it gives, it is darker in the middle and lit around.
    L = clamp(L * (1. - .5 * dent * exp(-pow(dist / 60., 2.))) + .22 * dent * exp(-pow((dist - 130.) / 36., 2.)) * step(.4, hash(floor(c / cell))), 0., 1.);
  }
  // The wall you pass through, at the edge of the hole.
  if (hole > 0. && hole < 1. && abs(dIn - rIn) < 8. + 22. * smoothstep(0., .25, hole)) { L = .5 + .45 * noise(c * .13); solid = 1.; }
  if (heart > 0. && heart < 1. && abs(dH - rH) < 22.) { L = .55 + .45 * noise(c * .13); solid = 1.; }
  // Behind words at rest the blood keeps down.
  if (hole <= 0.) for (int i = 0; i < 10; i++) {
    vec4 b = quiet[i]; if (b.z <= 0.) continue;
    vec2 e = max(max(b.xy - c, c - b.xy - b.zw), 0.);
    L *= mix(mix(.38, .8, near), 1., smoothstep(0., 40., length(e)));
  }
  L *= 1. - dark;
  float idx = floor(pow(clamp(L, 0., 1.), .75) * 11.99);
  float ink = texture(atlas, vec2((idx + in_.x) / 12., in_.y)).a;
  // Dried blood, fresh blood, and the light on it. Each set of sounds has a tint of its own.
  vec3 lit = look == 1 ? vec3(1., .72, .55) : look == 2 ? vec3(.93, .75, 1.) : vec3(1., .84, .8);
  vec3 col = L < .55 ? mix(vec3(.29, .03, .08), vec3(.855, .133, .235), L / .55) : mix(vec3(.855, .133, .235), lit, (L - .55) / .45);
  vec3 ground = solid > 0. ? mix(vec3(.028, .006, .012), col * .22, L) * (1. - dark) : vec3(.012, .004, .006);
  if (solid > 0.) o = vec4(mix(ground, col, ink), 1);
  // Outside, the page shows through, dimmed as you come close.
  else o = vec4(col * ink * mix(ink, 1., veil) + ground * veil * (1. - ink), ink + veil * (1. - ink));
}`;
  const make = (type, source) => { const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); return s; };
  const program = gl.createProgram();
  gl.attachShader(program, make(gl.VERTEX_SHADER, VERT)); gl.attachShader(program, make(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(program); gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const U = Object.fromEntries(['res', 'cell', 'mouse', 'from', 'vp', 'dpr', 'T', 'flow', 'travel', 'mouseOn', 'pulseX', 'mid', 'hole', 'heart', 'squeeze', 'burst', 'dark', 'gentle', 'near', 'dent', 'veil', 'waves', 'beats', 'quiet', 'look'].map(n => [n, gl.getUniformLocation(program, n)]));
  {
    const c = document.createElement('canvas'), w = 28, h = 44; c.width = MARKS.length * w; c.height = h;
    const g = c.getContext('2d'); g.font = `700 ${h * 0.98}px ui-monospace, Menlo, monospace`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
    [...MARKS].forEach((m, i) => g.fillText(m, (i + 0.5) * w, h / 2));
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  }
  function fit() {
    const scale = Math.min(devicePixelRatio || 1, LEVELS_OF_DETAIL[detail][2]);
    canvas.width = Math.round(innerWidth * scale); canvas.height = Math.round(innerHeight * scale); canvas.scale_ = scale;
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  /** Told how long each picture of the journey took to come round: too long for a while, and there is less detail. */
  function frame(now) {
    const took = now - last; last = now;
    if (took > 200) return;
    slow = took > 24 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 20 && detail < LEVELS_OF_DETAIL.length - 1) { detail++; slow = 0; fit(); }
  }
  function draw(s) {
    const [cw, ch] = LEVELS_OF_DETAIL[detail], fill = (a, n, other) => Float32Array.from({ length: n }, (_, i) => a[i] ?? other);
    gl.uniform2f(U.res, innerWidth, innerHeight); gl.uniform2f(U.cell, cw, ch); gl.uniform1f(U.dpr, canvas.scale_);
    for (const k of ['flow', 'pulseX', 'mid', 'hole', 'heart', 'squeeze', 'burst', 'dark', 'gentle', 'near', 'dent', 'veil']) gl.uniform1f(U[k], s[k]);
    gl.uniform1f(U.T, s.T % 1000); gl.uniform1f(U.travel, s.travel % 1000);
    gl.uniform2f(U.mouse, ...(s.mouse ?? [-999, -999])); gl.uniform1f(U.mouseOn, s.mouse ? 1 : 0);
    gl.uniform2f(U.from, ...s.from); gl.uniform2f(U.vp, ...s.vp);
    gl.uniform1fv(U.waves, fill(s.waves, 6, -9999)); gl.uniform1fv(U.beats, fill(s.beats, 8, -1));
    gl.uniform4fv(U.quiet, s.quiet); gl.uniform1i(U.look, s.look);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  fit();
  return { fit, draw, frame, clear: () => gl.clear(gl.COLOR_BUFFER_BIT), detail: () => detail };
}
