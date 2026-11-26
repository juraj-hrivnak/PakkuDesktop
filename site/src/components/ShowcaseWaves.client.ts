import { createNoise2D } from 'simplex-noise';

// Sizes in --pakku-texel (same grid as the dolphin).
const WAVELENGTH = 96;
const TOP = 1;
const RANGE = 8;
const SPEED = 8; // texels / s
const FPS = 30;

const TAU = Math.PI * 2;

const VERTEX = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

// Crest line + solid fill below.
const FRAGMENT = `
precision mediump float;
uniform sampler2D uCrest;
uniform vec2 uSize;
uniform vec3 uFill;
uniform vec3 uLine;
void main() {
  vec2 p = floor(gl_FragCoord.xy);
  float row = uSize.y - 1.0 - p.y;
  float crest = floor(texture2D(uCrest, vec2((p.x + 0.5) / uSize.x, 0.5)).r * 255.0 + 0.5);
  if (row < crest) {
    gl_FragColor = vec4(0.0);
    return;
  }
  gl_FragColor = vec4(row == crest ? uLine : uFill, 1.0);
}
`;

const shots = document.querySelector<HTMLElement>('.shots');
const canvases = Array.from(document.querySelectorAll<HTMLCanvasElement>('canvas.shots-wave'));

const toRgb = (() => {
  const ctx = document.createElement('canvas').getContext('2d')!;
  return (css: string): [number, number, number] => {
    ctx.fillStyle = '#000';
    ctx.fillStyle = css;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
    return [r / 255, g / 255, b / 255];
  };
})();

const compile = (gl: WebGLRenderingContext) => {
  const program = gl.createProgram()!;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  gl.useProgram(program);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(program, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);

  const at = (name: string) => gl.getUniformLocation(program, name);
  return { size: at('uSize'), fill: at('uFill'), line: at('uLine') };
};

if (shots && canvases.length > 0) {
  const rows = parseInt(getComputedStyle(shots).getPropertyValue('--shots-wave-rows'), 10) || 16;
  let fill: [number, number, number] = [0, 0, 0];
  let line: [number, number, number] = [0, 0, 0];

  const waves = canvases.flatMap((canvas) => {
    const gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: true,
    });
    if (!gl) return [];
    return [{ canvas, gl, uniforms: compile(gl), noise: createNoise2D(), crest: new Uint8Array(0), visible: false }];
  });

  const draw = (t: number) => {
    for (const wave of waves) {
      if (!wave.visible) continue;
      const { canvas, gl, uniforms, noise, crest } = wave;
      for (let x = 0; x < crest.length; x++) {
        const u = x - SPEED * t;
        const phase = (TAU * u) / WAVELENGTH + 2 * noise(u / 160, t * 0.05);
        const amp = 0.7 + 0.3 * noise(u / 220 + 100, t * 0.04);
        crest[x] = TOP + Math.round((1 - (amp * (1 + Math.cos(phase))) / 2) * RANGE);
      }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, crest.length, 1, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, crest);
      gl.uniform2f(uniforms.size, canvas.width, canvas.height);
      gl.uniform3fv(uniforms.fill, fill);
      gl.uniform3fv(uniforms.line, line);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  };

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let raf = 0;
  let lastStep = -1;
  const frame = (now: number) => {
    raf = 0;
    const step = reduceMotion.matches ? 0 : Math.floor((now / 1000) * FPS);
    if (step !== lastStep) {
      lastStep = step;
      draw(step / FPS);
    }
    if (!reduceMotion.matches && waves.some((w) => w.visible)) raf = requestAnimationFrame(frame);
  };
  const redraw = () => {
    lastStep = -1;
    if (raf === 0) raf = requestAnimationFrame(frame);
  };

  const readColors = () => {
    const root = getComputedStyle(document.documentElement);
    fill = toRgb(root.getPropertyValue('--color-base-100').trim());
    line = toRgb(root.getPropertyValue('--shots-wave-line').trim());
  };

  const resize = () => {
    for (const wave of waves) {
      const texelPx = Math.max(0.5, wave.canvas.clientHeight / rows);
      wave.canvas.width = Math.max(1, Math.round(wave.canvas.clientWidth / texelPx));
      wave.canvas.height = rows;
      wave.gl.viewport(0, 0, wave.canvas.width, rows);
      wave.crest = new Uint8Array(wave.canvas.width);
    }
  };

  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const wave = waves.find((w) => w.canvas === entry.target);
        if (wave) wave.visible = entry.isIntersecting;
      }
      redraw();
    },
    { rootMargin: '100px 0px' },
  );
  waves.forEach(({ canvas }) => io.observe(canvas));

  new ResizeObserver(() => {
    resize();
    redraw();
  }).observe(shots);

  new MutationObserver(() => {
    readColors();
    redraw();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  readColors();
  resize();
}
