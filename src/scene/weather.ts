import * as THREE from 'three';
import { hash } from '../world/generation';
export class WeatherEffects {
  readonly drops: THREE.Mesh;
  readonly rain: THREE.LineSegments;
  private geometry = new THREE.BufferGeometry();
  private positions = new Float32Array(360 * 6);
  private material: THREE.ShaderMaterial;
  constructor(exterior: THREE.Scene, interior: THREE.Scene) {
    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uWet: { value: 0 },
        uRain: { value: 0 },
        uNight: { value: 0 },
        uAspect: { value: 1 },
      },
      vertexShader:
        'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 vUv;uniform float uTime,uWet,uRain,uNight,uAspect;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){vec2 uv=vUv*vec2(48.*uAspect,33.);vec2 id=floor(uv);vec2 p=fract(uv)-.5;float rnd=hash(id);float dropletPresence=smoothstep(1.-uWet*.52,1.-uWet*.52+.08,rnd);float drift=fract(uTime*(.018+rnd*.065)+rnd);p.y=fract(p.y+drift)-.5;p.x+=sin(drift*4.+rnd*9.)*.045;float drop=length(p*vec2(1.,.72));float rim=smoothstep(.12,.105,drop)-smoothstep(.09,.065,drop);float spec=smoothstep(.055,0.,length((p-vec2(-.035,.042))*vec2(1.,.8)));float tail=smoothstep(.028,0.,abs(p.x))*smoothstep(.42,.08,p.y)*step(.09,p.y)*uRain;float alpha=(rim*.26+spec*.43+tail*.09)*dropletPresence;gl_FragColor=vec4(mix(vec3(.88,.94,.91),vec3(.65,.76,.84),uNight),alpha);}`,
    });
    this.drops = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.material);
    this.drops.position.set(0, 0.3, -0.06);
    this.drops.renderOrder = 5;
    interior.add(this.drops);
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.rain = new THREE.LineSegments(
      this.geometry,
      new THREE.LineBasicMaterial({
        color: '#c2d1cb',
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    this.rain.frustumCulled = false;
    exterior.add(this.rain);
  }
  resize(aspect: number) {
    this.drops.scale.set(aspect * 9.05, 7.75, 1);
    this.material.uniforms.uAspect.value = aspect;
  }
  update(
    elapsed: number,
    rain: number,
    wetness: number,
    night: number,
    speed: number,
    reduced: boolean,
  ) {
    this.material.uniforms.uTime.value = reduced ? 0 : elapsed;
    this.material.uniforms.uWet.value = wetness;
    this.material.uniforms.uRain.value = rain;
    this.material.uniforms.uNight.value = night;
    this.drops.visible = wetness > 0.005;
    this.rain.visible = rain > 0.005 && !reduced;
    (this.rain.material as THREE.LineBasicMaterial).opacity = rain * 0.18;
    for (let i = 0; i < 360; i++) {
      const x = (hash(i, 2, 17) - 0.5) * 190;
      const y = 45 - ((elapsed * 18 + hash(i, 3, 17) * 50) % 50);
      const z = -15 - hash(i, 4, 17) * 150;
      this.positions.set([x, y, z, x - 0.14 - speed * 0.025, y + 1.4, z], i * 6);
    }
    this.geometry.attributes.position.needsUpdate = true;
  }
  dispose() {
    this.drops.geometry.dispose();
    this.material.dispose();
    this.geometry.dispose();
    (this.rain.material as THREE.Material).dispose();
  }
}
