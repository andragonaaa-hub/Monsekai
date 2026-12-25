/**
 * WebGL2 sprite batch renderer (GPU).
 * - Batches textured quads into a single draw call per texture/flush.
 * - Uses a dynamic vertex buffer (pos + uv + color) -> reduces draw calls.
 * - Falls back to null when WebGL2 is unavailable.
 */
export function createGLBatch(canvas) {
  // Skip in non-browser/mock environments (smoke tests) and when WebGL2 unavailable.
  if (typeof WebGL2RenderingContext === 'undefined') return null;
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, premultipliedAlpha: false });
  if (!gl || !(gl instanceof WebGL2RenderingContext)) return null;

  const VERT = `#version 300 es
  layout(location=0) in vec2 a_pos;
  layout(location=1) in vec2 a_uv;
  layout(location=2) in vec4 a_color;
  uniform vec2 u_res;
  out vec2 v_uv;
  out vec4 v_color;
  void main(){
    vec2 clip = (a_pos / u_res) * 2.0 - 1.0;
    gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
    v_uv = a_uv;
    v_color = a_color;
  }`;
  const FRAG = `#version 300 es
  precision mediump float;
  in vec2 v_uv;
  in vec4 v_color;
  uniform sampler2D u_tex;
  uniform int u_useTex;
  out vec4 outColor;
  void main(){
    vec4 base = (u_useTex == 1) ? texture(u_tex, v_uv) : vec4(1.0);
    outColor = base * v_color;
    if(outColor.a < 0.01) discard;
  }`;

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); }
    return s;
  }
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) console.error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);

  const uRes = gl.getUniformLocation(prog, 'u_res');
  const uTex = gl.getUniformLocation(prog, 'u_tex');
  const uUseTex = gl.getUniformLocation(prog, 'u_useTex');

  // Quad buffer: 6 verts per quad, 8 floats per vert (x,y,u,v,r,g,b,a)
  const MAX_QUADS = 8000;
  const VERTS = MAX_QUADS * 6;
  const STRIDE = 8;
  const data = new Float32Array(VERTS * STRIDE);
  const vbo = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const B = STRIDE * 4;
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, B, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, B, 8);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, B, 16);

  gl.uniform1i(uTex, 0);
  gl.disable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  let count = 0; // vertices
  let currentTex = null;
  let mode = 1; // 1 = textured, 0 = solid
  let dpr = 1;
  let W = canvas.width, H = canvas.height;

  function resize(w, h, _dpr = 1) {
    dpr = _dpr;
    W = Math.round(w * dpr); H = Math.round(h * dpr);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    gl.viewport(0, 0, W, H);
    gl.uniform2f(uRes, W, H);
  }

  function flush() {
    if (count === 0) return;
    if (mode === 1) gl.bindTexture(gl.TEXTURE_2D, currentTex);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, count * STRIDE));
    gl.uniform1i(uUseTex, mode);
    gl.drawArrays(gl.TRIANGLES, 0, count);
    count = 0;
  }

  function switchMode(newMode, tex) {
    if (count > 0 && (newMode !== mode || (newMode === 1 && tex !== currentTex))) flush();
    mode = newMode;
    if (mode === 1) { currentTex = tex; gl.bindTexture(gl.TEXTURE_2D, tex); }
    else currentTex = null;
  }

  function ensureSpace() { if (count + 6 > VERTS) flush(); }

  function pushVert(x, y, u, v, r, g, b, a) {
    const i = count * STRIDE;
    data[i] = x * dpr; data[i + 1] = y * dpr; data[i + 2] = u; data[i + 3] = v;
    data[i + 4] = r; data[i + 5] = g; data[i + 6] = b; data[i + 7] = a;
    count++;
  }

  // draw textured quad (x,y,w,h in CSS pixels), uv in 0..1
  function draw(tex, x, y, w, h, u0 = 0, v0 = 0, u1 = 1, v1 = 1, tint = [1, 1, 1, 1]) {
    switchMode(1, tex); ensureSpace();
    const [r, g, b, a] = tint;
    const x2 = x + w, y2 = y + h;
    pushVert(x, y, u0, v0, r, g, b, a);
    pushVert(x2, y, u1, v0, r, g, b, a);
    pushVert(x, y2, u0, v1, r, g, b, a);
    pushVert(x, y2, u0, v1, r, g, b, a);
    pushVert(x2, y, u1, v0, r, g, b, a);
    pushVert(x2, y2, u1, v1, r, g, b, a);
  }

  function drawSolid(x, y, w, h, r, g, b, a) {
    switchMode(0, null); ensureSpace();
    const x2 = x + w, y2 = y + h;
    pushVert(x, y, 0, 0, r, g, b, a); pushVert(x2, y, 1, 0, r, g, b, a); pushVert(x, y2, 0, 1, r, g, b, a);
    pushVert(x, y2, 0, 1, r, g, b, a); pushVert(x2, y, 1, 0, r, g, b, a); pushVert(x2, y2, 1, 1, r, g, b, a);
  }

  function createTexture(source) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    return tex;
  }

  function updateTexture(tex, source) {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  }

  function clear(r = 0.15, g = 0.27, b = 0.24, a = 1) {
    gl.clearColor(r, g, b, a);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  function begin(w, h, _dpr) { resize(w, h, _dpr); }
  function end() { flush(); }

  return { gl, canvas, resize, begin, end, flush, draw, drawSolid, createTexture, updateTexture, clear };
}
