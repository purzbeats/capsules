import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';

// ─── Seeded PRNG ───
function createRNG(seed) {
  let s = seed | 0 || 1;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

// ─── Renderer ───
const wrap = document.getElementById('canvas-wrap');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.toneMapping = THREE.LinearToneMapping;
renderer.toneMappingExposure = 1.0;
wrap.appendChild(renderer.domElement);

function getSize() { return { w: wrap.clientWidth, h: wrap.clientHeight }; }

// ─── Scene ───
const scene = new THREE.Scene();
scene.background = new THREE.Color('#f2c0d4');

// ─── Camera ───
let frustumH = 10;
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
camera.position.set(0, 0, 30);

function updateCamera() {
  const { w, h } = getSize();
  const a = w / h;
  camera.left = -frustumH * a;
  camera.right = frustumH * a;
  camera.top = frustumH;
  camera.bottom = -frustumH;
  camera.updateProjectionMatrix();
}

// ─── Environment ───
const envC = document.createElement('canvas');
envC.width = 512; envC.height = 512;
const ectx = envC.getContext('2d');
const eg = ectx.createLinearGradient(0, 0, 0, 512);
eg.addColorStop(0, '#fff4f8'); eg.addColorStop(0.5, '#f8c8d8'); eg.addColorStop(1, '#fff4f8');
ectx.fillStyle = eg; ectx.fillRect(0, 0, 512, 512);
const envTex = new THREE.CanvasTexture(envC);
envTex.mapping = THREE.EquirectangularReflectionMapping;
scene.environment = envTex;

// ─── Backdrop ───
function createBackdrop() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 1024;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 1024);
  g.addColorStop(0, '#fce0ec'); g.addColorStop(0.2, '#f4a8c8');
  g.addColorStop(0.4, '#ec78b0'); g.addColorStop(0.6, '#c878c0');
  g.addColorStop(0.8, '#98d0e8'); g.addColorStop(1, '#f8d8e8');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1024, 1024);
  return new THREE.CanvasTexture(c);
}
const backdrop = new THREE.Mesh(
  new THREE.PlaneGeometry(80, 80),
  new THREE.MeshBasicMaterial({ map: createBackdrop() })
);
backdrop.position.z = -5;
scene.add(backdrop);

// ─── Lighting ───
scene.add(new THREE.AmbientLight('#ffe8f0', 1.0));
const keyL = new THREE.DirectionalLight('#fff0f6', 0.9);
keyL.position.set(3, 6, 15); scene.add(keyL);
const fillL = new THREE.DirectionalLight('#ffe0ec', 0.5);
fillL.position.set(-5, -3, 10); scene.add(fillL);

// ─── Gradient ramps ───
const ramps = [
  [{ t: 0, c: '#fce0ee' }, { t: 0.3, c: '#f070b0' }, { t: 0.6, c: '#e048a0' }, { t: 1, c: '#fce0ee' }],
  [{ t: 0, c: '#a0d8ec' }, { t: 0.25, c: '#d068b8' }, { t: 0.6, c: '#e870b0' }, { t: 1, c: '#fce0ee' }],
  [{ t: 0, c: '#f0d0e0' }, { t: 0.3, c: '#a8dced' }, { t: 0.75, c: '#e870b0' }, { t: 1, c: '#f8c0d4' }],
  [{ t: 0, c: '#f8d0e4' }, { t: 0.3, c: '#e868b0' }, { t: 0.7, c: '#e868b0' }, { t: 1, c: '#f8d0e4' }],
  [{ t: 0, c: '#f0b8d0' }, { t: 0.5, c: '#f898c0' }, { t: 1, c: '#fce0f0' }],
  [{ t: 0, c: '#a8dced' }, { t: 0.3, c: '#c8a0d0' }, { t: 0.6, c: '#e868b0' }, { t: 1, c: '#f8c0d4' }],
  [{ t: 0, c: '#e058a0' }, { t: 0.35, c: '#fce8f0' }, { t: 0.65, c: '#f8e0ec' }, { t: 1, c: '#e868b0' }],
  [{ t: 0, c: '#f098c0' }, { t: 0.25, c: '#98d0e8' }, { t: 0.75, c: '#e060a8' }, { t: 1, c: '#f4b8d0' }],
];

function sampleRamp(ramp, t) {
  for (let i = 1; i < ramp.length; i++) {
    if (t <= ramp[i].t) {
      const seg = (t - ramp[i - 1].t) / (ramp[i].t - ramp[i - 1].t);
      const s = seg * seg * (3 - 2 * seg);
      const a = new THREE.Color(ramp[i - 1].c);
      return a.lerp(new THREE.Color(ramp[i].c), s);
    }
  }
  return new THREE.Color(ramp[ramp.length - 1].c);
}

function bakeVertexColors(geo, rampIdx) {
  const ramp = ramps[rampIdx % ramps.length];
  const pos = geo.getAttribute('position');
  const count = pos.count;
  let yMin = Infinity, yMax = -Infinity;
  for (let i = 0; i < count; i++) { const y = pos.getY(i); if (y < yMin) yMin = y; if (y > yMax) yMax = y; }
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const t = (pos.getY(i) - yMin) / (yMax - yMin || 1);
    const col = sampleRamp(ramp, t);
    const g = (col.r + col.g + col.b) / 3;
    colors[i * 3] = g + (col.r - g) * 1.15;
    colors[i * 3 + 1] = g + (col.g - g) * 1.15;
    colors[i * 3 + 2] = g + (col.b - g) * 1.15;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

// ─── GLSL noise ───
const noiseGLSL = `
  vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}
  vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
  vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);}
  vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-.85373472095314*r;}
  float snoise(vec3 v){
    const vec2 C=vec2(1./6.,1./3.);const vec4 D=vec4(0.,.5,1.,2.);
    vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
    vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.-g;
    vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
    vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;
    i=mod289(i);
    vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
    float n_=.142857142857;vec3 ns=n_*D.wyz-D.xzx;
    vec4 j=p-49.*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.*x_);
    vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.-abs(x)-abs(y);
    vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
    vec4 s0=floor(b0)*2.+1.;vec4 s1=floor(b1)*2.+1.;
    vec4 sh=-step(h,vec4(0.));
    vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
    vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
    vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
    p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
    vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m=m*m;
    return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
  }`;

// ─── Glass material ───
let matRand = createRNG(1);
function createGlassMat() {
  const ns = 12 + matRand() * 6, nStr = 0.10 + matRand() * 0.06;
  const mat = new THREE.MeshPhysicalMaterial({
    vertexColors: true, color: '#ffffff', metalness: 0, roughness: 0.42,
    transmission: 0.68, thickness: 2, ior: 1.4, envMapIntensity: 0.2,
    clearcoat: 0, transparent: true, opacity: 0.95, side: THREE.FrontSide,
    depthWrite: true, attenuationColor: new THREE.Color('#f8d0e8'),
    attenuationDistance: 2, specularIntensity: 0.02, specularColor: new THREE.Color('#f8d0e0'),
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNS = { value: ns }; shader.uniforms.uNStr = { value: nStr };
    shader.vertexShader = shader.vertexShader.replace('#include <common>',
      `#include <common>\nvarying vec3 vOP,vVN,vVD;`);
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>\nvOP=position;vec4 mv=modelViewMatrix*vec4(position,1.);vVD=normalize(-mv.xyz);vVN=normalize(normalMatrix*normal);`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>',
      `#include <common>\nvarying vec3 vOP,vVN,vVD;uniform float uNS,uNStr;\n${noiseGLSL}`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>',
      `#include <color_fragment>
       float f=1.-abs(dot(normalize(vVN),normalize(vVD)));
       diffuseColor.rgb+=diffuseColor.rgb*0.1;
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.98,.92,.95),pow(f,1.5)*0.3);
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.96,.98),pow(f,4.)*0.25);`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
       {vec3 np=vOP*uNS;normal=normalize(normal+vec3(snoise(np+vec3(17.,0.,0.)),snoise(np+vec3(0.,31.,0.)),snoise(np+vec3(0.,0.,47.)))*uNStr);}`);
  };
  return mat;
}

// ─── Modes (translated from your drawers.js) ───
// Each mode is a function(rand, x, y, spacing, params) → { dx, dy, heightMul, colorIdx }
// The random decisions mirror the original if/else if chains

const modes = {
  lines: (rand, x, y, spacing, p) => {
    // Original: vertical lines up or down, different colors/weights
    const r1 = rand(), r2 = rand(), r3 = rand(), r4 = rand();
    if (r1 > 0.3) {
      return { dx: 0, dy: spacing, weight: p.w1, colorIdx: 0 };
    } else if (r2 > 0.7) {
      return { dx: 0, dy: spacing, weight: p.w2, colorIdx: 1 };
    } else if (r3 > 0.3) {
      return { dx: 0, dy: -spacing, weight: p.w3, colorIdx: 2 };
    } else if (r4 > 0.7) {
      return { dx: 0, dy: -spacing, weight: p.w4, colorIdx: 3 };
    }
    return null; // no draw
  },

  order: (rand, x, y, spacing, p) => {
    // Original: horizontal and vertical lines
    const r1 = rand(), r2 = rand(), r3 = rand(), r4 = rand();
    if (r1 > 0.5) {
      return { dx: spacing, dy: 0, weight: p.w1, colorIdx: 0 };
    } else if (r2 > 0.5) {
      return { dx: 0, dy: spacing, weight: p.w2, colorIdx: 1 };
    } else if (r3 > 0.5) {
      return { dx: spacing, dy: 0, weight: p.w3, colorIdx: 2 };
    } else if (r4 > 0.5) {
      return { dx: 0, dy: spacing, weight: p.w4, colorIdx: 3 };
    }
    return null;
  },

  tech: (rand, x, y, spacing, p) => {
    // Original: mix of horizontal, vertical, and diagonal
    const r1 = rand(), r2 = rand(), r3 = rand(), r4 = rand();
    if (r1 > 0.5) {
      return { dx: spacing, dy: 0, weight: p.w1, colorIdx: 0 };
    } else if (r2 > 0.5) {
      return { dx: spacing, dy: spacing, weight: p.w2 * rand(), colorIdx: 1 };
    } else if (r3 > 0.5) {
      return { dx: spacing, dy: 0, weight: p.w3 * rand(), colorIdx: 2 };
    } else if (r4 > 0.5) {
      return { dx: 0, dy: spacing, weight: p.w4, colorIdx: 3 };
    }
    return null;
  },

  love: (rand, x, y, spacing, p) => {
    // Original: diagonals with random offsets
    const r1 = rand(), r2 = rand(), r3 = rand(), r4 = rand();
    if (r1 > 0.3) {
      return { dx: spacing, dy: spacing, weight: p.w1 / 1.5, colorIdx: 0 };
    } else if (r2 > 0.3) {
      return { dx: spacing, dy: rand() * 2 + spacing, weight: p.w2 * rand(), colorIdx: 1 };
    } else if (r3 > 0.3) {
      return { dx: rand() + spacing, dy: -spacing, weight: p.w3 / 1.5, colorIdx: 2 };
    } else if (r4 > 0.3) {
      return { dx: 0, dy: spacing + rand() * 2, weight: p.w4 * rand(), colorIdx: 3 };
    }
    return null;
  },

  scrawl: (rand, x, y, spacing, p) => {
    // Original: wild random offsets
    const r1 = rand(), r2 = rand(), r3 = rand(), r4 = rand();
    if (r1 > 0.5) {
      return { dx: rand() * 2, dy: spacing, weight: spacing, colorIdx: 0 };
    } else if (r2 > 0.5) {
      return { dx: rand() * 2 + spacing, dy: 0, weight: p.w2 / 4, colorIdx: 1 };
    } else if (r3 > 0.7) {
      return { dx: 0, dy: -spacing * 2, weight: p.w3, colorIdx: 2 };
    } else if (r4 > 0.5) {
      return { dx: 0, dy: -spacing + rand() * 2, weight: p.w4, colorIdx: 3 };
    }
    return null;
  },
};

// ─── Generator ───
const meshes = [];

function generate(params) {
  for (const m of meshes) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); }
  meshes.length = 0;
  matRand = createRNG(params.seed + 999);

  const rand = createRNG(params.seed);
  const { cols, spacing, radius, mode, layers } = params;

  // Calculate grid dimensions to fill viewport
  const { w, h } = getSize();
  const aspect = w / h;
  const gridW = cols * spacing;
  const gridRows = Math.ceil(gridW / aspect / spacing) + 2;
  const gridH = gridRows * spacing;

  frustumH = (gridH / 2) * 1.05;
  updateCamera();

  const ox = -gridW / 2;
  const oy = -gridH / 2;

  const modeFn = modes[mode] || modes.lines;
  const modeParams = {
    w1: params.weight1,
    w2: params.weight2,
    w3: params.weight3,
    w4: params.weight4,
  };

  // Color ramp indices for the 4 color slots
  const colorSlots = [0, 2, 5, 7]; // spread across ramps

  for (let layer = 0; layer < layers; layer++) {
    const z = -layer * 1.5;
    let gx = 0, gy = 0;

    while (gy < gridH) {
      const worldX = ox + gx;
      const worldY = oy + gy;

      const result = modeFn(rand, gx, gy, spacing, modeParams);

      if (result) {
        // Convert line (dx, dy) into a capsule
        const len = Math.sqrt(result.dx * result.dx + result.dy * result.dy);
        if (len > 0.01) {
          const capsuleLen = Math.max(0.1, len - radius * 2);
          const angle = Math.atan2(result.dx, result.dy); // rotation from vertical

          const geo = new THREE.CapsuleGeometry(
            radius * Math.min(result.weight, 3),
            capsuleLen, 12, 20
          );
          bakeVertexColors(geo, colorSlots[result.colorIdx % 4]);

          const mesh = new THREE.Mesh(geo, createGlassMat());
          // Position at midpoint of the line
          mesh.position.set(
            worldX + result.dx / 2,
            worldY + result.dy / 2,
            z
          );
          mesh.rotation.z = -angle; // rotate to match line direction

          scene.add(mesh);
          meshes.push(mesh);
        }
      }

      // Grid walk: left to right, then next row
      gx += spacing;
      if (gx >= gridW) {
        gx = 0;
        gy += spacing;
      }
    }
  }

  document.getElementById('seed-display').textContent = `seed: ${params.seed} — ${meshes.length} capsules`;
}

// ─── Params ───
let params = {
  seed: 42, cols: 28, spacing: 1.5, radius: 0.06,
  mode: 'lines', layers: 1,
  weight1: 0.5, weight2: 1.0, weight3: 1.5, weight4: 2.0,
};

// ─── UI ───
const sliders = {};
const valEls = {};

function bindSlider(id, paramKey, parse = parseFloat) {
  const el = document.getElementById(`s-${id}`);
  const val = document.getElementById(`v-${id}`);
  if (!el) return;
  sliders[paramKey] = el;
  valEls[paramKey] = val;
  el.addEventListener('input', () => {
    params[paramKey] = parse(el.value);
    if (val) val.textContent = typeof params[paramKey] === 'number' ? params[paramKey].toFixed?.(2) ?? params[paramKey] : params[paramKey];
    generate(params);
  });
}

bindSlider('cols', 'cols', parseInt);
bindSlider('spacing', 'spacing');
bindSlider('radius', 'radius');
bindSlider('layers', 'layers', parseInt);
bindSlider('weight1', 'weight1');
bindSlider('weight2', 'weight2');
bindSlider('weight3', 'weight3');
bindSlider('weight4', 'weight4');

// Seed
const seedEl = document.getElementById('s-seed');
seedEl.addEventListener('change', () => { params.seed = parseInt(seedEl.value) || 1; generate(params); });

// Mode select
const modeEl = document.getElementById('s-mode');
if (modeEl) modeEl.addEventListener('change', () => { params.mode = modeEl.value; generate(params); });

// Random button
document.getElementById('btn-random').addEventListener('click', () => {
  params.seed = Math.floor(Math.random() * 99999);
  seedEl.value = params.seed;
  generate(params);
});

// Keyboard
const sidebar = document.getElementById('sidebar');
document.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  if (e.key === ' ') { e.preventDefault(); params.seed = Math.floor(Math.random() * 99999); seedEl.value = params.seed; generate(params); }
  if (e.key === 's' || e.key === 'S') { sidebar.style.display = sidebar.style.display === 'none' ? '' : 'none'; onResize(); }
});

// ─── Sync initial UI values ───
function syncUI() {
  for (const [key, el] of Object.entries(sliders)) {
    el.value = params[key];
    if (valEls[key]) valEls[key].textContent = typeof params[key] === 'number' ? (Number.isInteger(params[key]) ? params[key] : params[key].toFixed(2)) : params[key];
  }
  seedEl.value = params.seed;
  if (modeEl) modeEl.value = params.mode;
}

// ─── Post-processing ───
const { w, h } = getSize();
renderer.setSize(w, h);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(w, h), 0.15, 1.2, 0.85));
composer.addPass(new SMAAPass(w * renderer.getPixelRatio(), h * renderer.getPixelRatio()));

// ─── Init ───
syncUI();
generate(params);

function loop() { requestAnimationFrame(loop); composer.render(); }
loop();

function onResize() {
  const { w, h } = getSize();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  generate(params);
}
window.addEventListener('resize', onResize);
