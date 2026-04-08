import * as THREE from 'three';
import {
  EffectComposer, EffectPass, RenderPass,
  BloomEffect, SMAAEffect, SMAAPreset,
  ChromaticAberrationEffect,
  NoiseEffect, BlendFunction,
} from 'postprocessing';

// ─── Seed ───
const urlSeed = new URLSearchParams(window.location.search).get('seed');
const SEED = urlSeed ? parseInt(urlSeed) : Math.floor(Math.random() * 99999);
if (!urlSeed) history.replaceState(null, '', `?seed=${SEED}`);

let seed = SEED;
function rand() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }

// ─── Palettes ───
const PALETTES = {
  rosecyan: {
    bg: '#fce8f0', attenuation: '#f8d0e8',
    backdrop: [{ t: 0, c: '#fce8f0' }, { t: 0.3, c: '#eca8c0' }, { t: 0.6, c: '#e0b8c8' }, { t: 1, c: '#fce8f0' }],
    ramps: [
      [{ t: 0, c: '#f8e4ec' }, { t: 0.5, c: '#f8d8e4' }, { t: 1, c: '#f8e4ec' }],
      [{ t: 0, c: '#fce0ee' }, { t: 0.35, c: '#f068b0' }, { t: 0.65, c: '#e858a8' }, { t: 1, c: '#fce0ee' }],
      [{ t: 0, c: '#f8d0e4' }, { t: 0.35, c: '#e060a8' }, { t: 0.65, c: '#e060a8' }, { t: 1, c: '#f8d0e4' }],
      [{ t: 0, c: '#e860a8' }, { t: 0.35, c: '#fce8f0' }, { t: 0.65, c: '#fce8f0' }, { t: 1, c: '#e860a8' }],
      [{ t: 0, c: '#88d8f0' }, { t: 0.3, c: '#c0b0d8' }, { t: 0.6, c: '#e868b0' }, { t: 1, c: '#f8c8d8' }],
    ],
  },
  peach: {
    bg: '#f6e4da', attenuation: '#f8d8c8',
    backdrop: [{ t: 0, c: '#f6e4da' }, { t: 0.3, c: '#f0a088' }, { t: 0.6, c: '#f0b8a0' }, { t: 1, c: '#f6e4da' }],
    ramps: [
      [{ t: 0, c: '#f8e8dc' }, { t: 0.5, c: '#f8d8c8' }, { t: 1, c: '#f8e8dc' }],
      [{ t: 0, c: '#fce8e0' }, { t: 0.35, c: '#f0a088' }, { t: 0.65, c: '#e89080' }, { t: 1, c: '#fce8e0' }],
      [{ t: 0, c: '#e8a890' }, { t: 0.35, c: '#f6e4da' }, { t: 0.65, c: '#f6e4da' }, { t: 1, c: '#e8a890' }],
      [{ t: 0, c: '#f8d0b8' }, { t: 0.35, c: '#d88868' }, { t: 0.65, c: '#d88868' }, { t: 1, c: '#f8d0b8' }],
    ],
  },
  ocean: {
    bg: '#ecf2f8', attenuation: '#c8dce8',
    backdrop: [{ t: 0, c: '#ecf2f8' }, { t: 0.3, c: '#a8c4d8' }, { t: 0.6, c: '#b8d0e0' }, { t: 1, c: '#ecf2f8' }],
    ramps: [
      [{ t: 0, c: '#e4ecf2' }, { t: 0.5, c: '#d0e0f0' }, { t: 1, c: '#e4ecf2' }],
      [{ t: 0, c: '#e0ecf4' }, { t: 0.35, c: '#70a8d0' }, { t: 0.65, c: '#6098c0' }, { t: 1, c: '#e0ecf4' }],
      [{ t: 0, c: '#6098c0' }, { t: 0.35, c: '#e4ecf2' }, { t: 0.65, c: '#e4ecf2' }, { t: 1, c: '#6098c0' }],
      [{ t: 0, c: '#d8e8f4' }, { t: 0.4, c: '#5890b8' }, { t: 1, c: '#d8e8f4' }],
    ],
  },
  lavender: {
    bg: '#ece4f4', attenuation: '#e0d4f0',
    backdrop: [{ t: 0, c: '#ece4f4' }, { t: 0.3, c: '#c8b8e0' }, { t: 0.6, c: '#d0c4e4' }, { t: 1, c: '#ece4f4' }],
    ramps: [
      [{ t: 0, c: '#ece4f4' }, { t: 0.5, c: '#e0d4f0' }, { t: 1, c: '#ece4f4' }],
      [{ t: 0, c: '#ece4f4' }, { t: 0.35, c: '#b098d0' }, { t: 0.65, c: '#a088c8' }, { t: 1, c: '#ece4f4' }],
      [{ t: 0, c: '#a890c8' }, { t: 0.35, c: '#ece4f4' }, { t: 0.65, c: '#ece4f4' }, { t: 1, c: '#a890c8' }],
      [{ t: 0, c: '#e0d8f0' }, { t: 0.4, c: '#9880c0' }, { t: 1, c: '#e0d8f0' }],
    ],
  },
  sunset: {
    bg: '#fceee8', attenuation: '#f0c8b8',
    backdrop: [{ t: 0, c: '#fceee8' }, { t: 0.3, c: '#e8b098' }, { t: 0.6, c: '#ecbca8' }, { t: 1, c: '#fceee8' }],
    ramps: [
      [{ t: 0, c: '#f6e4da' }, { t: 0.5, c: '#f8d0c0' }, { t: 1, c: '#f6e4da' }],
      [{ t: 0, c: '#fce0d0' }, { t: 0.35, c: '#e87860' }, { t: 0.65, c: '#e07058' }, { t: 1, c: '#fce0d0' }],
      [{ t: 0, c: '#e07868' }, { t: 0.35, c: '#f6e4da' }, { t: 0.65, c: '#f6e4da' }, { t: 1, c: '#e07868' }],
      [{ t: 0, c: '#f0c8b0' }, { t: 0.3, c: '#e08868' }, { t: 0.7, c: '#e08870' }, { t: 1, c: '#f0c8b0' }],
    ],
  },
};

const paletteNames = Object.keys(PALETTES);
const urlPalette = new URLSearchParams(window.location.search).get('palette');
const activePaletteName = (urlPalette && PALETTES[urlPalette]) ? urlPalette : paletteNames[SEED % paletteNames.length];
const palette = PALETTES[activePaletteName];
const ramps = palette.ramps;

// ─── Renderer ───
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.toneMapping = THREE.LinearToneMapping;
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(palette.bg);

const frustumH = 9;
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
camera.position.set(0, 0, 30);
function updateCamera() {
  const a = window.innerWidth / window.innerHeight;
  camera.left = -frustumH * a; camera.right = frustumH * a;
  camera.top = frustumH; camera.bottom = -frustumH;
  camera.updateProjectionMatrix();
}
updateCamera();

// Env
const envC = document.createElement('canvas'); envC.width = 512; envC.height = 512;
const ectx = envC.getContext('2d');
const eg = ectx.createLinearGradient(0, 0, 0, 512);
eg.addColorStop(0, '#fff4f8'); eg.addColorStop(0.5, '#f8c8d8'); eg.addColorStop(1, '#fff4f8');
ectx.fillStyle = eg; ectx.fillRect(0, 0, 512, 512);
const envTex = new THREE.CanvasTexture(envC);
envTex.mapping = THREE.EquirectangularReflectionMapping;
scene.environment = envTex;

// Backdrop
function makeBackdropTex(stops) {
  const w = 4096, h = 1024, c = document.createElement('canvas');
  c.width = w; c.height = h; const ctx = c.getContext('2d');
  ctx.fillStyle = stops[Math.floor(stops.length / 2)].c; ctx.fillRect(0, 0, w, h);
  const hG = ctx.createLinearGradient(0, 0, w, 0);
  for (const s of stops) hG.addColorStop(s.t * 0.5, s.c);
  for (const s of stops) hG.addColorStop(0.5 + s.t * 0.5, s.c);
  ctx.globalAlpha = 0.5; ctx.fillStyle = hG; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c); tex.wrapS = THREE.RepeatWrapping; return tex;
}
const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(60, 60),
  new THREE.MeshBasicMaterial({ map: makeBackdropTex(palette.backdrop) }));
backdrop.position.z = -5; scene.add(backdrop);

// Lighting
scene.add(new THREE.AmbientLight('#ffe8f0', 1.0));
const kL = new THREE.DirectionalLight('#fff0f6', 0.9); kL.position.set(3, 6, 15); scene.add(kL);
const fL = new THREE.DirectionalLight('#ffe0ec', 0.5); fL.position.set(-5, -3, 10); scene.add(fL);
const rL = new THREE.DirectionalLight('#f0e0f0', 0.3); rL.position.set(0, 0, -10); scene.add(rL);

// Ramp helpers
function sampleRamp(ramp, t) {
  for (let i = 1; i < ramp.length; i++) {
    if (t <= ramp[i].t) {
      const s = (t - ramp[i-1].t) / (ramp[i].t - ramp[i-1].t);
      return new THREE.Color(ramp[i-1].c).lerp(new THREE.Color(ramp[i].c), s*s*(3-2*s));
    }
  }
  return new THREE.Color(ramp[ramp.length-1].c);
}
function bakeVC(geo, ri) {
  const ramp = ramps[ri % ramps.length]; const pos = geo.getAttribute('position'); const n = pos.count;
  let yMin=Infinity,yMax=-Infinity;
  for(let i=0;i<n;i++){const y=pos.getY(i);if(y<yMin)yMin=y;if(y>yMax)yMax=y;}
  const c=new Float32Array(n*3);
  for(let i=0;i<n;i++){const t=(pos.getY(i)-yMin)/(yMax-yMin||1);const col=sampleRamp(ramp,t);
    const g=(col.r+col.g+col.b)/3;c[i*3]=g+(col.r-g)*1.15;c[i*3+1]=g+(col.g-g)*1.15;c[i*3+2]=g+(col.b-g)*1.15;}
  geo.setAttribute('color',new THREE.BufferAttribute(c,3));
}
function pickRamp(){return rand()<0.12?0:1+Math.floor(rand()*(ramps.length-1));}

// Material
const noiseGLSL=`vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);}vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-.85373472095314*r;}float snoise(vec3 v){const vec2 C=vec2(1./6.,1./3.);const vec4 D=vec4(0.,.5,1.,2.);vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;i=mod289(i);vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));float n_=.142857142857;vec3 ns=n_*D.wyz-D.xzx;vec4 j=p-49.*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.*x_);vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.-abs(x)-abs(y);vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);vec4 s0=floor(b0)*2.+1.;vec4 s1=floor(b1)*2.+1.;vec4 sh=-step(h,vec4(0.));vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m=m*m;return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));}`;
let matSeed=SEED+999;
function createMat(){
  matSeed=(matSeed*16807)%2147483647;const ms=(matSeed-1)/2147483646;
  const ns=12+ms*6,nStr=.10+ms*.06;
  const mat=new THREE.MeshPhysicalMaterial({vertexColors:true,color:'#fff',metalness:0,roughness:.42,transmission:.68,thickness:2,ior:1.4,envMapIntensity:.2,clearcoat:0,transparent:true,opacity:.95,side:THREE.FrontSide,depthWrite:true,attenuationColor:new THREE.Color(palette.attenuation),attenuationDistance:2,specularIntensity:.02});
  mat.onBeforeCompile=(shader)=>{shader.uniforms.uNS={value:ns};shader.uniforms.uNStr={value:nStr};
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>\nvarying vec3 vOP,vVN,vVD;`);
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>\nvOP=position;vec4 mv=modelViewMatrix*vec4(position,1.);vVD=normalize(-mv.xyz);vVN=normalize(normalMatrix*normal);`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 vOP,vVN,vVD;uniform float uNS,uNStr;\n${noiseGLSL}`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>\nfloat fr=1.-abs(dot(normalize(vVN),normalize(vVD)));diffuseColor.rgb+=diffuseColor.rgb*0.1;diffuseColor.rgb*=1.-pow(fr,3.)*0.12;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.98,.92,.95),pow(fr,1.5)*0.3);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.96,.98),pow(fr,4.)*0.25);`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>\n{vec3 np=vOP*uNS;normal=normalize(normal+vec3(snoise(np+vec3(17.,0.,0.)),snoise(np+vec3(0.,31.,0.)),snoise(np+vec3(0.,0.,47.)))*uNStr);}`);};
  return mat;
}

// ─── Capsule packing: place one at a time, find max size that fits ───
// Like circle packing: try random positions, for each find the largest capsule
// that doesn't overlap anything already placed. Place biggest first.

function distToNearest(x, y, r, hh, placed) {
  let minDist = Infinity;
  for (const p of placed) {
    // Distance between two vertical capsule surfaces
    const dx = Math.abs(x - p.x);
    // Y: closest distance between the two axis segments
    const aLo = y - hh, aHi = y + hh;
    const bLo = p.y - p.hh, bHi = p.y + p.hh;
    let dy = 0;
    if (aHi < bLo) dy = bLo - aHi;
    else if (bHi < aLo) dy = aLo - bHi;
    const dist = Math.sqrt(dx * dx + dy * dy) - r - p.r;
    if (dist < minDist) minDist = dist;
  }
  return minDist;
}

function packCapsules(bounds) {
  const placed = [];
  const gap = 0.03;
  const totalAttempts = 25000;
  const maxCapsules = 2000;

  for (let attempt = 0; attempt < totalAttempts && placed.length < maxCapsules; attempt++) {
    // Random position
    const x = bounds.left + rand() * (bounds.right - bounds.left);
    const y = bounds.bottom + rand() * (bounds.top - bounds.bottom);

    // Find how much space is available at this point
    const availDist = placed.length === 0 ? 10 : distToNearest(x, y, 0, 0, placed);
    if (availDist < gap + 0.03) continue;

    // Max radius: fill available space (like circle packing)
    const maxR = Math.min(availDist - gap, 0.8);
    if (maxR < 0.04) continue;

    // Random radius — bias toward smaller to pack tighter
    const r = maxR * (0.2 + rand() * 0.5);

    // Height: random, taller when wider (aspect ratio 2:1 to 8:1)
    const aspect = 2 + rand() * 6;
    let hh = r * aspect;

    // Shrink height if it would overlap vertically
    for (let shrink = 0; shrink < 20; shrink++) {
      if (distToNearest(x, y, r, hh, placed) >= gap) break;
      hh *= 0.85;
    }
    if (hh < 0.1) hh = 0.1;

    // Final overlap check
    if (placed.length > 0 && distToNearest(x, y, r, hh, placed) < gap) continue;

    // Bounds check (allow overflow top/bottom for edge cropping)
    if (x - r < bounds.left - 0.5 || x + r > bounds.right + 0.5) continue;

    placed.push({ x, y, r, hh });
  }

  // Gap-fill pass: scan a fine grid, stuff tiny capsules into any remaining holes
  const fillStep = 0.25;
  for (let fx = bounds.left; fx < bounds.right; fx += fillStep) {
    for (let fy = bounds.bottom; fy < bounds.top; fy += fillStep) {
      const px = fx + (rand() - 0.5) * fillStep * 0.6;
      const py = fy + (rand() - 0.5) * fillStep * 0.6;
      const avail = placed.length === 0 ? 10 : distToNearest(px, py, 0, 0, placed);
      if (avail < gap + 0.04) continue;
      const fr = Math.min(avail - gap, 0.3) * (0.4 + rand() * 0.6);
      if (fr < 0.03) continue;
      const fhh = fr * (1.5 + rand() * 4);
      if (distToNearest(px, py, fr, fhh, placed) < gap) continue;
      placed.push({ x: px, y: py, r: fr, hh: fhh });
    }
  }

  // Sort by size descending for rendering order (big ones behind)
  placed.sort((a, b) => (b.r * b.hh) - (a.r * a.hh));

  return placed;
}

// ─── Build ───
const meshes = [];
function buildLayout() {
  for (const m of meshes) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); }
  meshes.length = 0;
  seed = SEED;

  const a = window.innerWidth / window.innerHeight;
  const viewW = frustumH * a * 2;
  const viewH = frustumH * 2;
  const bounds = { left: -viewW/2 - 0.5, right: viewW/2 + 0.5, bottom: -viewH/2 - 2, top: viewH/2 + 2 };

  const packed = packCapsules(bounds);

  for (const cap of packed) {
    const geo = new THREE.CapsuleGeometry(cap.r, cap.hh * 2, 16, 24);
    bakeVC(geo, pickRamp());
    const mesh = new THREE.Mesh(geo, createMat());
    mesh.position.set(cap.x, cap.y, 0);
    scene.add(mesh); meshes.push(mesh);
  }

  document.getElementById('info').textContent = `seed: ${SEED} — ${activePaletteName} — ${packed.length} capsules`;
}

buildLayout();

// ─── Post-processing ───
const composer = new EffectComposer(renderer, { multisampling: Math.min(4, renderer.capabilities.maxSamples) });
composer.addPass(new RenderPass(scene, camera));
const bloom = new BloomEffect({ intensity: 0.4, luminanceThreshold: 0.7, luminanceSmoothing: 0.3, mipmapBlur: true });
const noise = new NoiseEffect({ blendFunction: BlendFunction.SOFT_LIGHT, premultiply: true });
noise.blendMode.opacity.value = 0.12;
const smaa = new SMAAEffect({ preset: SMAAPreset.HIGH });
composer.addPass(new EffectPass(camera, bloom, noise, smaa));
const ca = new ChromaticAberrationEffect({ offset: new THREE.Vector2(0.0008, 0.0008), radialModulation: true, modulationOffset: 0.3 });
composer.addPass(new EffectPass(camera, ca));
const ew = Math.floor(window.innerWidth / 2) * 2, eh = Math.floor(window.innerHeight / 2) * 2;
renderer.setSize(ew, eh); composer.setSize(ew, eh);

const clock = new THREE.Clock();
function loop() {
  requestAnimationFrame(loop);
  const tex = backdrop.material.map;
  if (tex) { tex.offset.x += 0.008 * clock.getDelta(); tex.offset.x %= 1; }
  composer.render();
}
loop();

// Controls
function randomize() { window.location.search = `?seed=${Math.floor(Math.random() * 99999)}`; }
document.getElementById('rand-btn').addEventListener('click', randomize);
document.addEventListener('keydown', (e) => {
  if (e.key === 'r' || e.key === 'R') randomize();
  if (e.key === 's' || e.key === 'S') {
    const els = document.querySelectorAll('#info, #rand-btn');
    els.forEach(el => el.style.display = 'none'); composer.render();
    const link = document.createElement('a');
    link.download = `capsules-pack-${SEED}-${activePaletteName}.png`;
    link.href = renderer.domElement.toDataURL('image/png'); link.click();
    els.forEach(el => el.style.display = '');
  }
});
window.addEventListener('resize', () => {
  const w = Math.floor(window.innerWidth / 2) * 2, h = Math.floor(window.innerHeight / 2) * 2;
  renderer.setSize(w, h); composer.setSize(w, h); updateCamera(); buildLayout();
});
