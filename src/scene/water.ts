import { rasterShoreline } from '../world/terrain';
const vertex = 'attribute vec2 point;void main(){gl_Position=vec4(point,0.,1.);}';
// A tile of broken wave crests. Two offsets cross at different speeds.
// Both renderers sample the same data, at one texel per logical pixel.
const waves = new Uint8Array(512 * 128 * 4);
for (let y = 0; y < 128; y++)
  for (let x = 0; x < 512; x++) {
    const u = (x * Math.PI) / 256,
      v = (y * Math.PI) / 64;
    const swell = Math.sin(u * 3 + Math.sin(v * 2) * 1.7) + 0.6 * Math.cos(2 * u + 3 * v);
    const chop =
      Math.sin(u * 8 + v * 47 + Math.cos(6 * u + v * 29) * 2 + 3 * Math.sin(v * 11)) +
      0.75 * Math.sin(5 * u - 53 * v + Math.sin(13 * u + v * 17) + 4 * Math.cos(v * 18));
    const i = (y * 512 + x) * 4;
    waves[i] = Math.round(127 + 72 * swell);
    waves[i + 1] = Math.round(127 + 71 * chop);
    waves[i + 2] = Math.max(0, Math.round((255 * (chop - 1.48)) / 0.27));
    waves[i + 3] = 255;
  }

function waterColour(night: number, cover: number, golden: number) {
  return [30, 115, 167].map((v, i) => {
    const day = v + cover * [48, -7, -39][i] + golden * [80, -1, -38][i];
    return day + night * ([14, 39, 67][i] - day);
  });
}
const fragment = `
precision highp float;
uniform sampler2D picture;
uniform sampler2D banks;
uniform sampler2D waves;
uniform vec2 size;
uniform float scale;
uniform float bankSize;
uniform float clock;
uniform float origin;
uniform float night;
uniform float rain;
uniform float golden;
uniform float cover;
uniform vec3 deep;
void main(){
 float x=floor(gl_FragCoord.x/scale+origin-.0001);
 float y=size.y-gl_FragCoord.y;
 float column=x-floor(origin)+1.;
 vec4 a=texture2D(banks,vec2((column+.5)/bankSize,.5));
 float edge=(a.r*255.*256.+a.g*255.)/32.;
 if(y<floor(edge*scale+.5)){gl_FragColor=vec4(0.);return;}
 float d=max(0.,floor(y/scale)-edge);
 float row=floor(y/scale);
 vec3 w=texture2D(waves,(vec2(x+floor(clock*3.),row)+.5)/vec2(512.,128.)).rgb;
 vec3 z=texture2D(waves,(vec2(-x+floor(clock*5.),row+57.)+.5)/vec2(512.,128.)).rgb;
 float chop=w.g+z.g-1.;
 float distortion=min(1.,d*.055)*(1.+rain*.7);
 float dx=floor(chop*5.*distortion);
 float dy=floor((z.g-w.g)*4.*distortion);
 vec2 p=vec2(x+.5-origin+dx,edge-.5-d+dy);
 vec3 land=texture2D(picture,p*scale/size).rgb;
 float reflection=.62*exp(-d*.020)*(1.-rain*.44);
 float sheen=(w.r-.5)*.088+chop*(.036+.044*rain);
 float sparkle=(w.b*z.g+z.b*w.g)*(.08+.92*z.r*z.r);
 float light=exp(-abs(gl_FragCoord.x/size.x-.61)*16.);
 float glitter=sparkle*(.15+light*.86)*(1.-.86*cover);
 float value=sheen*(1.-night*.53)+glitter*(1.-night*.59);
 value+=.078*exp(-d*.43);
 vec3 tint=mix(vec3(.81,1.,1.),vec3(1.,.66,.31),golden);
 vec3 shallows=deep+vec3(.052,.208,.076)*exp(-d*.016)*(1.-night*.89)*(1.-cover*.74)*(1.-golden*.83);
 gl_FragColor=vec4(mix(shallows,land,reflection)+value*tint,1.);
}`;

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const message = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw Error(message ?? 'Water shader failed');
  }
  return shader;
}
export class Lake {
  readonly canvas = document.createElement('canvas');
  private gl: WebGLRenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private textures: WebGLTexture[] = [];
  private buffer: WebGLBuffer | null = null;
  private shoreData = new Uint8Array(0);
  private profileSeed = NaN;
  private profile = { keys: new Float64Array(0), values: new Uint16Array(0) };
  private edge(world: number, seed: number) {
    const { keys, values } = this.profile;
    const slot = ((world % keys.length) + keys.length) % keys.length;
    if (keys[slot] !== world) {
      keys[slot] = world;
      values[slot] = rasterShoreline(world, false, seed) * 32;
    }
    return values[slot];
  }
  private pixels: ImageData | null = null;
  private software: HTMLCanvasElement | null = null;
  private softwareFrame = '';
  private uniforms = new Map<string, WebGLUniformLocation | null>();
  constructor() {
    this.canvas.addEventListener('webglcontextlost', this.lost);
    this.canvas.addEventListener('webglcontextrestored', this.restore);
    this.restore();
  }
  get mode() {
    return this.gl ? 'webgl-water' : 'canvas-water';
  }
  private lost = (e: Event) => {
    e.preventDefault();
    this.gl = null;
  };
  private restore = () => {
    try {
      const gl = this.canvas.getContext('webgl', {
        alpha: true,
        antialias: false,
        premultipliedAlpha: false,
        powerPreference: 'low-power',
      });
      if (!gl) return;
      const debug = gl.getExtension('WEBGL_debug_renderer_info');
      const renderer = String(debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : '');
      if (/swiftshader|llvmpipe|software rasterizer/i.test(renderer)) {
        this.gl = null;
        return;
      }
      const program = gl.createProgram()!;
      const vs = compile(gl, gl.VERTEX_SHADER, vertex),
        fs = compile(gl, gl.FRAGMENT_SHADER, fragment);
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error('Water program failed');
      gl.useProgram(program);
      this.buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const attr = gl.getAttribLocation(program, 'point');
      gl.enableVertexAttribArray(attr);
      gl.vertexAttribPointer(attr, 2, gl.FLOAT, false, 0, 0);
      this.textures = [0, 1, 2].map((i) => {
        const texture = gl.createTexture()!;
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, i === 2 ? gl.REPEAT : gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, i === 2 ? gl.REPEAT : gl.CLAMP_TO_EDGE);
        return texture;
      });
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 512, 128, 0, gl.RGBA, gl.UNSIGNED_BYTE, waves);
      for (const name of [
        'waves',
        'cover',
        'golden',
        'deep',
        'picture',
        'banks',
        'size',
        'scale',
        'bankSize',
        'clock',
        'origin',
        'night',
        'rain',
      ])
        this.uniforms.set(name, gl.getUniformLocation(program, name));
      gl.uniform1i(this.uniforms.get('picture')!, 0);
      gl.uniform1i(this.uniforms.get('banks')!, 1);
      gl.uniform1i(this.uniforms.get('waves')!, 2);
      this.program = program;
      this.gl = gl;
    } catch {
      this.gl = null;
    }
  };
  draw(
    ctx: CanvasRenderingContext2D,
    source: HTMLCanvasElement,
    scale: number,
    farLeft: number,
    t: number,
    seed: number,
    night: number,
    rain: number,
    cover = rain,
    golden = 0,
    fog = 0,
  ) {
    const width = source.width,
      height = source.height;
    const gl = this.gl;
    const columns = Math.ceil(width / scale) + 3;
    if (this.shoreData.length !== columns * 4 || this.profileSeed !== seed) {
      this.shoreData = new Uint8Array(columns * 4);
      this.profileSeed = seed;
      this.profile.keys = new Float64Array(columns).fill(NaN);
      this.profile.values = new Uint16Array(columns);
    }
    const first = Math.floor(farLeft) - 1;
    for (let i = 0; i < columns; i++) {
      const far = this.edge(first + i, seed);
      const offset = i * 4;
      this.shoreData[offset] = far >> 8;
      this.shoreData[offset + 1] = far & 255;
    }
    const deep = waterColour(night, cover, golden);
    if (!gl) {
      this.fallback(ctx, source, scale, farLeft, t, night, rain, cover, golden, fog, deep);
      return;
    }
    // Even at the highest water level the far bank starts below row 300.
    // Fragment coordinates run up from the bottom, so only allocate and
    // shade the water strip. Sampling still uses the full landscape size.
    const top = Math.floor(300 * scale);
    if (this.canvas.width !== width || this.canvas.height !== height - top) {
      this.canvas.width = width;
      this.canvas.height = height - top;
    }
    gl.useProgram(this.program);
    gl.uniform3f(this.uniforms.get('deep')!, deep[0] / 255, deep[1] / 255, deep[2] / 255);
    gl.viewport(0, 0, width, height - top);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.textures[0]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.textures[1]);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      columns,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      this.shoreData,
    );
    gl.uniform2f(this.uniforms.get('size')!, width, height);
    for (const [key, value] of Object.entries({
      scale,
      bankSize: columns,
      clock: t,
      origin: farLeft,
      cover,
      golden,
      night,
      rain,
    }))
      gl.uniform1f(this.uniforms.get(key)!, value);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.canvas, 0, top);
    ctx.restore();
  }
  private fallback(
    ctx: CanvasRenderingContext2D,
    source: HTMLCanvasElement,
    scale: number,
    farLeft: number,
    t: number,
    night: number,
    rain: number,
    cover: number,
    golden: number,
    fog: number,
    deep: number[],
  ) {
    // Read only the strip that can still contribute to reflections. The
    // working bitmap and output live at logical resolution, even on Retina.
    this.software ??= document.createElement('canvas');
    const c = this.software;
    const w = this.shoreData.length / 4,
      first = Math.floor(farLeft) - 1;
    const top = 300,
      h = Math.ceil(source.height / scale) - top;
    const start = first - farLeft;
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
      this.pixels = null;
    }
    // A fractional camera step moves the last logical bitmap with the
    // bank. Repaint once a new column enters or either wave phase changes.
    const a = Math.floor(t * 3),
      b = Math.floor(t * 5);
    const key = [
      first,
      source.width,
      source.height,
      scale,
      this.profileSeed,
      a,
      b,
      night,
      rain,
      cover,
      golden,
      fog,
    ].join('/');
    if (this.pixels && key === this.softwareFrame) {
      this.blit(ctx, c, start, top, scale);
      return;
    }
    this.softwareFrame = key;
    const paint = c.getContext('2d', { willReadFrequently: true })!;
    paint.imageSmoothingEnabled = false;
    paint.clearRect(0, 0, w, h);
    paint.drawImage(source, -start, -191, source.width / scale, source.height / scale);
    const land = paint.getImageData(0, 0, w, 190).data;
    const result = (this.pixels ??= paint.createImageData(w, h));
    const data = result.data;
    const tint = [0.81 + 0.19 * golden, 1 - 0.34 * golden, 1 - 0.69 * golden];
    const shallowTint = [0.052, 0.208, 0.076].map(
      (c) => c * 255 * (1 - night * 0.89) * (1 - cover * 0.74) * (1 - golden * 0.83),
    );
    for (let x = 0; x < w; x++) {
      const edge = (this.shoreData[x * 4] * 256 + this.shoreData[x * 4 + 1]) / 32;
      const light = Math.exp(-Math.abs(((x + start + 0.5) * scale) / source.width - 0.61) * 16);
      let i = x * 4,
        shoal = 1,
        fade = 0.62 * (1 - rain * 0.44),
        lip = 0.078;
      for (let y = top; y < top + h; y++, i += 4 * w) {
        const d = y - edge;
        if (d < 0) {
          data[i + 3] = 0;
          continue;
        }
        const j = (((x + first + a) & 511) + 512 * (y & 127)) * 4,
          k = (((-x - first + b) & 511) + 512 * ((y + 57) & 127)) * 4;
        const wave = waves[j + 1] / 255,
          cross = waves[k + 1] / 255;
        const chop = wave + cross - 1;
        const strength = Math.min(1, d * 0.055) * (1 + rain * 0.7);
        const sx = Math.min(w - 3, Math.max(2, x + Math.floor(chop * 5 * strength)));
        const sy = Math.max(0, edge - 192 - d + Math.floor((cross - wave) * 4 * strength));
        const sample = (sy * w + sx) * 4;
        const glint =
          (waves[j + 2] * cross + waves[k + 2] * wave) *
          (0.08 + 0.92 * (waves[k] / 255) ** 2) *
          (0.15 + light * 0.86) *
          (1 - 0.86 * cover);
        const sheen = (waves[j] / 255 - 0.5) * 0.088 + chop * (0.036 + 0.044 * rain);
        const value = 255 * (sheen * (1 - night * 0.53) + lip) + glint * (1 - night * 0.59);
        for (let channel = 0; channel < 3; channel++)
          data[i + channel] =
            deep[channel] +
            (land[sample + channel] - deep[channel]) * fade +
            shallowTint[channel] * shoal * (1 - fade) +
            value * tint[channel];
        data[i + 3] = 255;
        fade *= 0.98019867;
        shoal *= 0.98412732;
        lip *= 0.650509;
      }
    }
    paint.putImageData(result, 0, 0);
    this.blit(ctx, c, start, top, scale);
  }
  private blit(
    ctx: CanvasRenderingContext2D,
    c: HTMLCanvasElement,
    start: number,
    top: number,
    scale: number,
  ) {
    ctx.save();
    ctx.resetTransform();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(c, start * scale, top * scale, c.width * scale, c.height * scale);
    ctx.restore();
  }

  dispose() {
    const gl = this.gl;
    if (gl) {
      for (const texture of this.textures) gl.deleteTexture(texture);
      gl.deleteBuffer(this.buffer);
      gl.deleteProgram(this.program);
    }
    this.canvas.removeEventListener('webglcontextlost', this.lost);
    this.canvas.removeEventListener('webglcontextrestored', this.restore);
    this.canvas.width = 1;
    this.shoreData = new Uint8Array(0);
    this.profile.keys = new Float64Array(0);
    this.profile.values = new Uint16Array(0);
    if (this.software) this.software.width = 1;
    this.pixels = null;
  }
}
