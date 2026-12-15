import { rasterShoreline } from '../world/terrain';
const vertex = 'attribute vec2 point;void main(){gl_Position=vec4(point,0.,1.);}';
const fragment = `
precision highp float;
uniform sampler2D picture;
uniform sampler2D banks;
uniform vec2 size;
uniform float scale;
uniform float bankSize;
uniform float clock;
uniform float origin;
uniform float night;
uniform float rain;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
vec2 shore(float x){
 float column=floor(x*size.x/scale+origin)-floor(origin)+1.;
 vec4 a=texture2D(banks,vec2((column+.5)/bankSize,.5));
 return vec2(a.r*255.*256.+a.g*255.,a.b*255.*256.+a.a*255.)/32.;
}
void main(){
 vec2 uv=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y)/size;
 vec2 p=uv*size/scale;
 p=vec2(floor(p.x+origin-.0001)+.5-origin,floor(p.y)+.5);
 uv.x=p.x*scale/size.x;
 vec2 edge=shore(uv.x);
 if(uv.y*size.y<floor(edge.x*scale+.5) || uv.y*size.y>floor(edge.y*scale+.5)){gl_FragColor=vec4(0.);return;}
 float distance=p.y-edge.x;
 vec2 world=vec2(p.x+origin,p.y);
 vec2 cells=floor(world/vec2(2.,1.));
 float broad=noise(world*vec2(.004,.014)+vec2(clock*.004,-clock*.003));
 float fine=noise(cells*vec2(.09,.23)+vec2(clock*.03,-clock*.022));
 float phase=sin(cells.y*.66+noise(world*.016)*6.+clock*.42);
 float broken=smoothstep(.64,.86,fine)*smoothstep(.88,.998,phase);
 float strength=min(1.,distance/36.);
 float dx=strength*(sin(world.y*.19+clock*.38+world.x*.007)*1.6+sin(world.y*.47-clock*.51)*1.1);
 float dy=strength*(sin(world.y*.23+clock*.32+world.x*.005)*1.1);
 float sampleY=max(0.,edge.x-distance*1.34+dy);
 vec3 reflected=texture2D(picture,vec2(clamp(uv.x+dx*scale/size.x,0.,1.),sampleY*scale/size.y)).rgb;
 vec3 deep=mix(vec3(.19,.39,.48),vec3(.27,.49,.55),broad*.7+fine*.12);
 deep=mix(deep,vec3(.055,.12,.20),night*.83);
 float fade=exp(-distance*.0055)*.67;
 vec3 colour=mix(deep,reflected,fade);
 colour=mix(colour,mix(vec3(.78,.88,.84),vec3(.26,.40,.51),night),broken*(.28+rain*.18));
 float lip=exp(-distance*.58);
 colour=mix(colour,mix(vec3(.55,.72,.66),vec3(.15,.25,.30),night),lip*.27);
 float ring=sin(length(vec2(mod(world.x+11.,137.)-68.5,(world.y-edge.x)*2.8))*1.2-clock*1.6);
 float shoreRipples=smoothstep(.97,1.,ring)*exp(-distance*.055)*fine;
 colour+=shoreRipples*.055;
 gl_FragColor=vec4(colour,1.);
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
  private profiles = [
    { keys: new Float64Array(0), values: new Uint16Array(0) },
    { keys: new Float64Array(0), values: new Uint16Array(0) },
  ];
  private edge(x: number, near: boolean, seed: number) {
    const cache = this.profiles[near ? 1 : 0],
      world = Math.floor(x),
      slot = ((world % cache.keys.length) + cache.keys.length) % cache.keys.length;
    if (cache.keys[slot] !== world) {
      cache.keys[slot] = world;
      cache.values[slot] = rasterShoreline(world, near, seed) * 32;
    }
    return cache.values[slot];
  }
  private software: HTMLCanvasElement | null = null;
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
      this.textures = [0, 1].map((i) => {
        const texture = gl.createTexture()!;
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return texture;
      });
      for (const name of [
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
    nearLeft: number,
    t: number,
    seed: number,
    night: number,
    rain: number,
  ) {
    const width = source.width,
      height = source.height;
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    const gl = this.gl;
    if (!gl) {
      this.fallback(ctx, source, scale, farLeft, nearLeft, seed, t, night);
      return;
    }
    const columns = Math.ceil(width / scale) + 3;
    if (this.shoreData.length !== columns * 4 || this.profileSeed !== seed) {
      this.shoreData = new Uint8Array(columns * 4);
      this.profileSeed = seed;
      for (const cache of this.profiles) {
        cache.keys = new Float64Array(columns).fill(NaN);
        cache.values = new Uint16Array(columns);
      }
    }
    const first = Math.floor(farLeft) - 1;
    for (let i = 0; i < columns; i++) {
      const far = this.edge(first + i, false, seed),
        near = this.edge(first + i + 0.5 - farLeft + nearLeft, true, seed) + 64;
      const offset = i * 4;
      this.shoreData[offset] = far >> 8;
      this.shoreData[offset + 1] = far & 255;
      this.shoreData[offset + 2] = near >> 8;
      this.shoreData[offset + 3] = near & 255;
    }
    gl.useProgram(this.program);
    gl.viewport(0, 0, width, height);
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
      night,
      rain,
    }))
      gl.uniform1f(this.uniforms.get(key)!, value);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.canvas, 0, 0);
    ctx.restore();
  }
  private fallback(
    ctx: CanvasRenderingContext2D,
    source: HTMLCanvasElement,
    scale: number,
    farLeft: number,
    nearLeft: number,
    seed: number,
    t: number,
    night: number,
  ) {
    this.software ??= document.createElement('canvas');
    const c = this.software;
    if (c.width !== source.width || c.height !== source.height) {
      c.width = source.width;
      c.height = source.height;
    }
    const paint = c.getContext('2d')!;
    paint.imageSmoothingEnabled = false;
    paint.clearRect(0, 0, c.width, c.height);
    for (let x = 0; x < c.width; x += 12) {
      const far = rasterShoreline(x / scale + farLeft, false, seed) * scale,
        near = (rasterShoreline(x / scale + nearLeft, true, seed) + 2) * scale;
      paint.fillStyle = night > 0.5 ? '#173343' : '#386c7d';
      paint.fillRect(x, far, 12, near - far);
      paint.save();
      paint.beginPath();
      paint.rect(x, far, 12, Math.max(0, near - far));
      paint.clip();
      paint.globalAlpha = 0.48;
      paint.translate(Math.sin(t * 0.3 + x * 0.009) * scale * 0.5, far * 1.74);
      paint.scale(1, -0.74);
      paint.drawImage(source, x, 0, 12, far, x, 0, 12, far);
      paint.restore();
    }
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(c, 0, 0);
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
    for (const cache of this.profiles) {
      cache.keys = new Float64Array(0);
      cache.values = new Uint16Array(0);
    }
    if (this.software) this.software.width = 1;
  }
}
