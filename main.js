import * as THREE from 'three';
import {
  EffectComposer, EffectPass, RenderPass,
  BloomEffect, SMAAEffect, SMAAPreset,
  ChromaticAberrationEffect,
  NoiseEffect, BlendFunction,
} from 'postprocessing';

// ─── Seed from URL ───
const urlParams = new URLSearchParams(window.location.search);
const urlSeed = urlParams.get('seed');
const SEED = urlSeed ? parseInt(urlSeed) : Math.floor(Math.random() * 99999);
// Update URL preserving existing params
if (!urlSeed) {
  urlParams.set('seed', SEED);
  history.replaceState(null, '', `?${urlParams.toString()}`);
}

// Seeded PRNG
let seed = SEED;
function rand() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }

// ─── Renderer ───
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(window.devicePixelRatio);
renderer.toneMapping = THREE.LinearToneMapping;
renderer.toneMappingExposure = 1.0;
document.body.appendChild(renderer.domElement);

// ─── Scene ───
const scene = new THREE.Scene();
// background set after palette selection below

// ─── Orthographic Camera ───
const frustumH = 9;
const aspect = window.innerWidth / window.innerHeight;
const camera = new THREE.OrthographicCamera(
  -frustumH * aspect, frustumH * aspect,
  frustumH, -frustumH,
  0.1, 100
);
camera.position.set(0, 0, 30);

// ─── Environment map ───
function createEnvMap() {
  const s = 1024;
  const c = document.createElement('canvas');
  c.width = s; c.height = s;
  const ctx = c.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 0, s);
  g.addColorStop(0.0, '#fff4f8');
  g.addColorStop(0.25, '#fce4ec');
  g.addColorStop(0.5, '#f8c8d8');
  g.addColorStop(0.75, '#e8f0f8');
  g.addColorStop(1.0, '#fff4f8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);

  for (let i = 0; i < 5; i++) {
    const x = s * 0.15 + rand() * s * 0.7;
    const y = s * 0.1 + rand() * s * 0.4;
    const r = 80 + rand() * 160;
    const sg = ctx.createRadialGradient(x, y, 0, x, y, r);
    sg.addColorStop(0, 'rgba(255,255,255,0.5)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, s, s);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  return tex;
}
scene.environment = createEnvMap();

// ─── Backdrop: wide scrollable gradient ───
// Creates a wide texture with horizontal palette flow + vertical gradient overlay
function createBackdropTexture(stops) {
  const w = 4096, h = 1024;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');

  // Horizontal pass: palette colors flowing left to right, seamlessly tileable
  // First, fill with the mid-tone of the palette to anchor the brightness
  const midIdx = Math.floor(stops.length / 2);
  ctx.fillStyle = stops[midIdx].c;
  ctx.fillRect(0, 0, w, h);

  // Then overlay the gradient at reduced opacity so it's a color shift, not a brightness shift
  const hGrad = ctx.createLinearGradient(0, 0, w, 0);
  for (const s of stops) {
    hGrad.addColorStop(s.t * 0.5, s.c);
  }
  for (const s of stops) {
    hGrad.addColorStop(0.5 + s.t * 0.5, s.c);
  }
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, w, h);
  ctx.globalAlpha = 1.0;

  // Vertical overlay: very subtle
  const vGrad = ctx.createLinearGradient(0, 0, 0, h);
  vGrad.addColorStop(0, 'rgba(255,255,255,0.08)');
  vGrad.addColorStop(0.3, 'rgba(255,255,255,0)');
  vGrad.addColorStop(0.7, 'rgba(255,255,255,0)');
  vGrad.addColorStop(1, 'rgba(255,255,255,0.08)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

const backdrop = new THREE.Mesh(
  new THREE.PlaneGeometry(60, 60),
  new THREE.MeshBasicMaterial({ color: '#ffffff' })
);
backdrop.position.z = -5;
scene.add(backdrop);

// ─── Lighting (adjusted for dark mode after palette selection below) ───
const ambient = new THREE.AmbientLight('#ffe8f0', 1.0);
scene.add(ambient);

const key = new THREE.DirectionalLight('#fff0f6', 0.9);
key.position.set(3, 6, 15);
scene.add(key);

const fill = new THREE.DirectionalLight('#ffe0ec', 0.5);
fill.position.set(-5, -3, 10);
scene.add(fill);

const rim = new THREE.DirectionalLight('#f0e0f0', 0.3);
rim.position.set(0, 0, -10);
scene.add(rim);

// ─── Palettes: named collections of ramps + scene colors ───
// Each palette follows style.md gradient rules
const PALETTES = {
  rosecyan: {
    name: 'Rose Cyan',
    bg: '#fce8f0',
    backdrop: [
      { t: 0, c: '#fce8f0' }, { t: 0.15, c: '#f4c0d4' }, { t: 0.3, c: '#eca8c0' },
      { t: 0.5, c: '#e8a0b8' }, { t: 0.7, c: '#e0b8c8' }, { t: 0.85, c: '#f0d0dc' },
      { t: 1, c: '#fce8f0' },
    ],
    attenuation: '#f8d0e8',
    ramps: [
      [{ t: 0, c: '#f8e4ec' }, { t: 0.5, c: '#f8d8e4' }, { t: 1, c: '#f8e4ec' }],
      [{ t: 0, c: '#fce8f0' }, { t: 0.4, c: '#f080b8' }, { t: 1, c: '#fce8f0' }],
      [{ t: 0, c: '#fce0ee' }, { t: 0.35, c: '#f068b0' }, { t: 0.65, c: '#e858a8' }, { t: 1, c: '#fce0ee' }],
      [{ t: 0, c: '#f8d0e4' }, { t: 0.35, c: '#e060a8' }, { t: 0.65, c: '#e060a8' }, { t: 1, c: '#f8d0e4' }],
      [{ t: 0, c: '#e860a8' }, { t: 0.35, c: '#fce8f0' }, { t: 0.65, c: '#fce8f0' }, { t: 1, c: '#e860a8' }],
      [{ t: 0, c: '#88d8f0' }, { t: 0.3, c: '#c0b0d8' }, { t: 0.6, c: '#e868b0' }, { t: 1, c: '#f8c8d8' }],
      [{ t: 0, c: '#f4c0d4' }, { t: 0.3, c: '#a0e0f0' }, { t: 0.5, c: '#b8e0f0' }, { t: 0.7, c: '#e068a8' }, { t: 1, c: '#f4c0d4' }],
      [{ t: 0, c: '#80d8f0' }, { t: 0.4, c: '#d070b8' }, { t: 0.7, c: '#e868b0' }, { t: 1, c: '#fce0ee' }],
      [{ t: 0, c: '#f8c8d8' }, { t: 0.5, c: '#f4a8c0' }, { t: 1, c: '#fce0ee' }],
      [{ t: 0, c: '#90d8e8' }, { t: 0.3, c: '#b8c0d8' }, { t: 0.6, c: '#e058a0' }, { t: 1, c: '#f8c0d4' }],
    ],
  },

  peach: {
    name: 'Peach Coral',
    bg: '#f6e4da',
    backdrop: [
      { t: 0, c: '#f6e4da' }, { t: 0.2, c: '#f8c8b0' }, { t: 0.4, c: '#f0a088' },
      { t: 0.6, c: '#e89880' }, { t: 0.8, c: '#f0b8a0' }, { t: 1, c: '#f6e4da' },
    ],
    attenuation: '#f8d8c8',
    ramps: [
      [{ t: 0, c: '#f8e8dc' }, { t: 0.5, c: '#f8d8c8' }, { t: 1, c: '#f8e8dc' }],
      [{ t: 0, c: '#fce8e0' }, { t: 0.35, c: '#f0a088' }, { t: 0.65, c: '#e89080' }, { t: 1, c: '#fce8e0' }],
      [{ t: 0, c: '#f8e0d0' }, { t: 0.3, c: '#e8a878' }, { t: 0.5, c: '#e09878' }, { t: 0.7, c: '#e8a088' }, { t: 1, c: '#f8e0d0' }],
      [{ t: 0, c: '#e8a890' }, { t: 0.35, c: '#f6e4da' }, { t: 0.65, c: '#f6e4da' }, { t: 1, c: '#e8a890' }],
      [{ t: 0, c: '#fce0d4' }, { t: 0.4, c: '#e88070' }, { t: 1, c: '#fce0d4' }],
      [{ t: 0, c: '#f8d0b8' }, { t: 0.35, c: '#d88868' }, { t: 0.65, c: '#d88868' }, { t: 1, c: '#f8d0b8' }],
      [{ t: 0, c: '#fce8e0' }, { t: 0.3, c: '#f0b898' }, { t: 0.6, c: '#e8a888' }, { t: 1, c: '#fce8e0' }],
      [{ t: 0, c: '#f8e8e0' }, { t: 0.5, c: '#f0c0a8' }, { t: 1, c: '#f6e4da' }],
    ],
  },

  mint: {
    name: 'Mint Teal',
    bg: '#e0f0ea',
    backdrop: [
      { t: 0, c: '#dceee6' }, { t: 0.2, c: '#c0e0d4' }, { t: 0.4, c: '#a8d4c4' },
      { t: 0.6, c: '#a0d0c0' }, { t: 0.8, c: '#b8dcd0' }, { t: 1, c: '#dceee6' },
    ],
    attenuation: '#c8e4d8',
    ramps: [
      // breathing room: subtle value shift
      [{ t: 0, c: '#d8ece4' }, { t: 0.5, c: '#c8e0d8' }, { t: 1, c: '#d8ece4' }],
      // teal symmetric
      [{ t: 0, c: '#d8ece4' }, { t: 0.35, c: '#78c0b0' }, { t: 0.65, c: '#68b8a8' }, { t: 1, c: '#d8ece4' }],
      // inverted: teal → light → teal
      [{ t: 0, c: '#70b8a8' }, { t: 0.35, c: '#d4e8e0' }, { t: 0.65, c: '#d4e8e0' }, { t: 1, c: '#70b8a8' }],
      // deeper teal center
      [{ t: 0, c: '#d4e8e0' }, { t: 0.4, c: '#60b0a0' }, { t: 1, c: '#d4e8e0' }],
      // gentle mid
      [{ t: 0, c: '#d0e4dc' }, { t: 0.35, c: '#80c0b0' }, { t: 0.65, c: '#78b8a8' }, { t: 1, c: '#d0e4dc' }],
      // subtle warm crossover (stays gentle)
      [{ t: 0, c: '#d4e8e0' }, { t: 0.4, c: '#90c8b8' }, { t: 0.7, c: '#b8c0c4' }, { t: 1, c: '#dce0e0' }],
      // soft wash
      [{ t: 0, c: '#d8ece4' }, { t: 0.5, c: '#b0d4c8' }, { t: 1, c: '#d8ece4' }],
      // three-stop teal
      [{ t: 0, c: '#cce4da' }, { t: 0.3, c: '#70b8a8' }, { t: 0.5, c: '#60a898' }, { t: 0.7, c: '#70b8a8' }, { t: 1, c: '#cce4da' }],
    ],
  },

  lavender: {
    name: 'Lavender',
    bg: '#ece4f4',
    backdrop: [
      { t: 0, c: '#ece4f4' }, { t: 0.2, c: '#ddd0ec' }, { t: 0.4, c: '#c8b8e0' },
      { t: 0.6, c: '#c0b0d8' }, { t: 0.8, c: '#d0c4e4' }, { t: 1, c: '#ece4f4' },
    ],
    attenuation: '#e0d4f0',
    ramps: [
      [{ t: 0, c: '#ece4f4' }, { t: 0.5, c: '#e0d4f0' }, { t: 1, c: '#ece4f4' }],
      [{ t: 0, c: '#ece4f4' }, { t: 0.35, c: '#b098d0' }, { t: 0.65, c: '#a088c8' }, { t: 1, c: '#ece4f4' }],
      [{ t: 0, c: '#a890c8' }, { t: 0.35, c: '#ece4f4' }, { t: 0.65, c: '#ece4f4' }, { t: 1, c: '#a890c8' }],
      [{ t: 0, c: '#e8e0f4' }, { t: 0.3, c: '#c0a0d8' }, { t: 0.6, c: '#e070b0' }, { t: 1, c: '#fce0ee' }],
      [{ t: 0, c: '#e0d8f0' }, { t: 0.4, c: '#9880c0' }, { t: 1, c: '#e0d8f0' }],
      [{ t: 0, c: '#d8d0ec' }, { t: 0.35, c: '#a890c8' }, { t: 0.65, c: '#9880b8' }, { t: 1, c: '#d8d0ec' }],
      [{ t: 0, c: '#f0ecf8' }, { t: 0.5, c: '#c8b8e0' }, { t: 1, c: '#f0ecf8' }],
      [{ t: 0, c: '#ece4f4' }, { t: 0.3, c: '#b8a0d8' }, { t: 0.5, c: '#c8a8d0' }, { t: 0.7, c: '#b098c8' }, { t: 1, c: '#ece4f4' }],
    ],
  },

  ocean: {
    name: 'Ocean',
    bg: '#ecf2f8',
    backdrop: [
      { t: 0, c: '#ecf2f8' }, { t: 0.2, c: '#c8d8e8' }, { t: 0.4, c: '#a8c4d8' },
      { t: 0.6, c: '#a0bcd4' }, { t: 0.8, c: '#b8d0e0' }, { t: 1, c: '#ecf2f8' },
    ],
    attenuation: '#c8dce8',
    ramps: [
      [{ t: 0, c: '#e4ecf2' }, { t: 0.5, c: '#d0e0f0' }, { t: 1, c: '#e4ecf2' }],
      [{ t: 0, c: '#e0ecf4' }, { t: 0.35, c: '#70a8d0' }, { t: 0.65, c: '#6098c0' }, { t: 1, c: '#e0ecf4' }],
      [{ t: 0, c: '#6098c0' }, { t: 0.35, c: '#e4ecf2' }, { t: 0.65, c: '#e4ecf2' }, { t: 1, c: '#6098c0' }],
      [{ t: 0, c: '#d8e8f4' }, { t: 0.4, c: '#5890b8' }, { t: 1, c: '#d8e8f4' }],
      [{ t: 0, c: '#e8f0f8' }, { t: 0.3, c: '#88b8d8' }, { t: 0.6, c: '#6098c0' }, { t: 1, c: '#e8f0f8' }],
      [{ t: 0, c: '#78b0d0' }, { t: 0.3, c: '#b0c8d8' }, { t: 0.6, c: '#d0a0c0' }, { t: 1, c: '#f0e0ec' }],
      [{ t: 0, c: '#e4ecf4' }, { t: 0.5, c: '#a8c8e0' }, { t: 1, c: '#e4ecf4' }],
      [{ t: 0, c: '#d0e0f0' }, { t: 0.35, c: '#78a8c8' }, { t: 0.65, c: '#6898b8' }, { t: 1, c: '#d0e0f0' }],
    ],
  },

  sunset: {
    name: 'Sunset',
    bg: '#fceee8',
    backdrop: [
      { t: 0, c: '#fceee8' }, { t: 0.2, c: '#f0c8b0' }, { t: 0.4, c: '#e8b098' },
      { t: 0.6, c: '#e4a890' }, { t: 0.8, c: '#ecbca8' }, { t: 1, c: '#fceee8' },
    ],
    attenuation: '#f0c8b8',
    ramps: [
      [{ t: 0, c: '#f6e4da' }, { t: 0.5, c: '#f8d0c0' }, { t: 1, c: '#f6e4da' }],
      [{ t: 0, c: '#fce0d0' }, { t: 0.35, c: '#e87860' }, { t: 0.65, c: '#e07058' }, { t: 1, c: '#fce0d0' }],
      [{ t: 0, c: '#f8d8c8' }, { t: 0.3, c: '#e88870' }, { t: 0.6, c: '#e070a0' }, { t: 1, c: '#fce0e0' }],
      [{ t: 0, c: '#e07868' }, { t: 0.35, c: '#f6e4da' }, { t: 0.65, c: '#f6e4da' }, { t: 1, c: '#e07868' }],
      [{ t: 0, c: '#fce0d4' }, { t: 0.4, c: '#d86898' }, { t: 1, c: '#fce0d4' }],
      [{ t: 0, c: '#f0c8b0' }, { t: 0.3, c: '#e08868' }, { t: 0.5, c: '#d87060' }, { t: 0.7, c: '#e08870' }, { t: 1, c: '#f0c8b0' }],
      [{ t: 0, c: '#fce8e0' }, { t: 0.5, c: '#e8a890' }, { t: 1, c: '#fce8e0' }],
      [{ t: 0, c: '#f0d0c0' }, { t: 0.3, c: '#e09078' }, { t: 0.6, c: '#d87898' }, { t: 1, c: '#f8d8d0' }],
    ],
  },
};

// ─── Palette selection: ?palette=X or seed-derived ───
const paletteNames = Object.keys(PALETTES);
const urlPalette = new URLSearchParams(window.location.search).get('palette');

let activePaletteName;
if (urlPalette && PALETTES[urlPalette]) {
  activePaletteName = urlPalette;
} else {
  // Seed picks a palette deterministically
  const paletteSeed = SEED % paletteNames.length;
  activePaletteName = paletteNames[paletteSeed];
}

// ─── Dark mode: ?dark transforms any palette into a night version ───
const isDark = new URLSearchParams(window.location.search).has('dark');

function shiftColor(hex, lightness, saturation) {
  const c = new THREE.Color(hex);
  const hsl = {};
  c.getHSL(hsl);
  hsl.l = Math.max(0, Math.min(1, hsl.l * lightness));
  hsl.s = Math.min(1, hsl.s * saturation);
  c.setHSL(hsl.h, hsl.s, hsl.l);
  return '#' + c.getHexString();
}

function tintBlack(hex, tintAmount) {
  // Near-black with just a whisper of the original hue
  const c = new THREE.Color(hex);
  const hsl = {};
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s * 0.4, tintAmount);
  return '#' + c.getHexString();
}

function transformPaletteDark(p) {
  return {
    bg: '#050508',                           // pure ink
    attenuation: shiftColor(p.attenuation, 0.2, 1.5),
    backdrop: p.backdrop.map(s => ({
      t: s.t,
      c: tintBlack(s.c, 0.03 + 0.02 * s.t) // inky black backdrop
    })),
    ramps: p.ramps.map(ramp =>
      ramp.map(stop => ({
        t: stop.t,
        c: stop.t > 0.2 && stop.t < 0.8
          ? shiftColor(stop.c, 0.5, 1.5)    // midpoints: saturated glow
          : shiftColor(stop.c, 0.08, 1.3)   // endpoints: near-black
      }))
    ),
  };
}

const rawPalette = PALETTES[activePaletteName];
const palette = isDark ? transformPaletteDark(rawPalette) : rawPalette;
const ramps = palette.ramps;

// Apply palette to scene
scene.background = new THREE.Color(palette.bg);
if (isDark) {
  // Override backdrop to solid near-black — no grey bleeding through transmission
  backdrop.material.map = null;
  backdrop.material.color = new THREE.Color(palette.bg);
} else {
  backdrop.material.map = createBackdropTexture(palette.backdrop);
}
backdrop.material.needsUpdate = true;

// Dark mode lighting
if (isDark) {
  ambient.intensity = 0.12;
  ambient.color.set('#0a0810');
  key.intensity = 0.4;
  key.color.set('#a080c0');
  fill.intensity = 0.15;
  fill.color.set('#302060');
  rim.intensity = 0.5;           // stronger rim for edge glow in the dark
  rim.color.set('#6848a0');
}

// Update URL to show palette
if (!urlParams.has('palette')) urlParams.set('palette', activePaletteName);
history.replaceState(null, '', `?${urlParams.toString()}`);

function sampleRamp(ramp, t) {
  if (ramp.length === 1) return new THREE.Color(ramp[0].c);
  for (let i = 1; i < ramp.length; i++) {
    if (t <= ramp[i].t) {
      const seg = (t - ramp[i - 1].t) / (ramp[i].t - ramp[i - 1].t);
      const smooth = seg * seg * (3 - 2 * seg);
      const a = new THREE.Color(ramp[i - 1].c);
      const b = new THREE.Color(ramp[i].c);
      return a.lerp(b, smooth);
    }
  }
  return new THREE.Color(ramp[ramp.length - 1].c);
}

// ─── Bake vertex colors with saturation boost ───
function bakeVertexColors(geo, rampIdx, yMin, yMax) {
  const ramp = ramps[rampIdx % ramps.length];
  const pos = geo.getAttribute('position');
  const count = pos.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const y = pos.getY(i);
    const t = Math.max(0, Math.min(1, (y - yMin) / (yMax - yMin)));
    const col = sampleRamp(ramp, t);
    // Slight saturation boost: push away from gray
    const gray = (col.r + col.g + col.b) / 3;
    const sat = 1.15;
    colors[i * 3]     = gray + (col.r - gray) * sat;
    colors[i * 3 + 1] = gray + (col.g - gray) * sat;
    colors[i * 3 + 2] = gray + (col.b - gray) * sat;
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
function createGlassMat() {
  const noiseScale = 12.0 + rand() * 6.0;
  const noiseStr = 0.10 + rand() * 0.06;

  const mat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    color: '#ffffff',
    metalness: 0.0,
    roughness: 0.42,
    transmission: isDark ? 0.3 : 0.68,
    thickness: 2.0,
    ior: 1.4,
    envMapIntensity: 0.2,
    clearcoat: 0.0,
    clearcoatRoughness: 1.0,
    transparent: true,
    opacity: 0.95,
    side: THREE.FrontSide,
    depthWrite: true,
    attenuationColor: new THREE.Color(palette.attenuation),
    attenuationDistance: 2.0,
    specularIntensity: isDark ? 0.15 : 0.02,
    specularColor: new THREE.Color(isDark ? '#ffffff' : '#f8d0e0'),
    emissive: isDark ? new THREE.Color(palette.attenuation) : new THREE.Color('#000000'),
    emissiveIntensity: isDark ? 0.3 : 0,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNoiseScale = { value: noiseScale };
    shader.uniforms.uNoiseStr = { value: noiseStr };

    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
       varying vec3 vObjPos;
       varying vec3 vViewNormal;
       varying vec3 vViewDir;`
    );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       vObjPos = position;
       vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
       vViewDir = normalize(-mvPos.xyz);
       vViewNormal = normalize(normalMatrix * normal);`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
       varying vec3 vObjPos;
       varying vec3 vViewNormal;
       varying vec3 vViewDir;
       uniform float uNoiseScale;
       uniform float uNoiseStr;
       ${noiseGLSL}`
    );

    // Fresnel: sharper edge definition + saturation boost
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
       float fresnel = 1.0 - abs(dot(normalize(vViewNormal), normalize(vViewDir)));
       float softFresnel = pow(fresnel, 1.5);
       float hardEdge = pow(fresnel, 4.0);

       // Soft inner glow
       diffuseColor.rgb += diffuseColor.rgb * 0.1;

       // Fake contact shadow: subtle edge darkening (replaces SAO)
       float shadow = pow(fresnel, 3.0);
       diffuseColor.rgb *= 1.0 - shadow * 0.12;

       // Soft white rim (frosted edge scatter)
       vec3 rimCol = vec3(0.98, 0.92, 0.95);
       diffuseColor.rgb = mix(diffuseColor.rgb, rimCol, softFresnel * 0.3);

       // Crisp bright edge line for silhouette definition
       diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.96, 0.98), hardEdge * 0.25);`
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
       {
         vec3 np = vObjPos * uNoiseScale;
         float nx = snoise(np + vec3(17.,0.,0.));
         float ny = snoise(np + vec3(0.,31.,0.));
         float nz = snoise(np + vec3(0.,0.,47.));
         normal = normalize(normal + vec3(nx, ny, nz) * uNoiseStr);
       }`
    );
  };

  return mat;
}

// ─── Responsive layout ───
const capsuleMeshes = [];

// Weighted ramp picker: subtle ramps (index 0) are rare (~12%), rest are equally likely
function pickRamp() {
  if (rand() < 0.12) return 0; // breathing room ramp
  return 1 + Math.floor(rand() * (ramps.length - 1)); // dramatic ramps
}

function addCapsule(x, y, z, r, h, rampIdx) {
  const geo = new THREE.CapsuleGeometry(r, h, 24, 32);
  const yMin = -(h / 2 + r);
  const yMax = (h / 2 + r);
  bakeVertexColors(geo, rampIdx, yMin, yMax);
  const mesh = new THREE.Mesh(geo, createGlassMat());
  mesh.position.set(x, y, z);
  scene.add(mesh);
  capsuleMeshes.push(mesh);
}

function buildLayout() {
  for (const m of capsuleMeshes) {
    scene.remove(m);
    m.geometry.dispose();
    m.material.dispose();
  }
  capsuleMeshes.length = 0;
  seed = SEED;

  const a = window.innerWidth / window.innerHeight;
  const viewW = frustumH * a * 2;
  const viewH = frustumH * 2;
  const gapRatio = 0.13;
  const targetR = 1.15;
  const colDiamWithGap = targetR * 2 * (1 + gapRatio);
  const colCount = Math.max(5, Math.ceil((viewW + targetR * 2) / colDiamWithGap));
  const R = (viewW + targetR * 2) / (colCount * 2 * (1 + gapRatio));
  const colSpacing = R * 2 * (1 + gapRatio);
  const gridW = (colCount - 1) * colSpacing;

  // Height variation pattern — alternating tall/medium for more drama
  const heightPatterns = [0.65, 0.45, 0.55, 0.7, 0.5, 0.6, 0.48];

  for (let c = 0; c < colCount; c++) {
    const x = -gridW / 2 + c * colSpacing;
    const r = R + (rand() - 0.5) * 0.12;

    // More dramatic height variation
    const baseHeight = heightPatterns[c % heightPatterns.length];
    const tallH = viewH * (baseHeight + rand() * 0.1);
    const tallY = (rand() - 0.5) * viewH * 0.04;
    addCapsule(x, tallY, 0, r, tallH, pickRamp());

    // Top capsule — extends past viewport top so rounded end is clipped
    const topR = r * (0.88 + rand() * 0.08);
    const topBaseH = viewH * (0.06 + rand() * 0.06);
    const gap = viewH * 0.02 + rand() * viewH * 0.01;
    const topCenterY = tallY + tallH / 2 + r + gap + topBaseH / 2 + topR;
    // Ensure the top of this capsule extends past frustumH
    const topOverflow = (frustumH + 3) - (topCenterY + topBaseH / 2 + topR);
    const topH = topBaseH + Math.max(0, topOverflow);
    const topY = topCenterY + Math.max(0, topOverflow) / 2;
    addCapsule(x, topY, 0.15, topR, topH, pickRamp());

    // Bottom capsule — extends past viewport bottom
    const botR = r * (0.88 + rand() * 0.08);
    const botBaseH = viewH * (0.06 + rand() * 0.06);
    const gap2 = viewH * 0.02 + rand() * viewH * 0.01;
    const botCenterY = tallY - tallH / 2 - r - gap2 - botBaseH / 2 - botR;
    const botOverflow = (-frustumH - 3) - (botCenterY - botBaseH / 2 - botR);
    const botH = botBaseH + Math.max(0, -botOverflow);
    const botY = botCenterY - Math.max(0, -botOverflow) / 2;
    addCapsule(x, botY, 0.15, botR, botH, pickRamp());
  }
}

buildLayout();

// ─── Post-processing ───
const noFx = new URLSearchParams(window.location.search).has('nofx');
let composer;


if (!noFx) {
  composer = new EffectComposer(renderer, {
    multisampling: Math.min(4, renderer.capabilities.maxSamples),
  });
  composer.addPass(new RenderPass(scene, camera));


  // Bloom
  const bloom = new BloomEffect({
    intensity: isDark ? 0.8 : 0.4,
    luminanceThreshold: isDark ? 0.3 : 0.7,
    luminanceSmoothing: 0.3,
    mipmapBlur: true,
  });

  // Chromatic aberration — very subtle lens fringing
  const chromaticAberration = new ChromaticAberrationEffect({
    offset: new THREE.Vector2(0.0008, 0.0008),
    radialModulation: true,
    modulationOffset: 0.3,
  });


  const smaa = new SMAAEffect({ preset: SMAAPreset.HIGH });

  // Film grain
  const noise = new NoiseEffect({
    blendFunction: BlendFunction.SOFT_LIGHT,
    premultiply: true,
  });
  noise.blendMode.opacity.value = 0.12;

  composer.addPass(new EffectPass(camera, bloom, noise, smaa));
  composer.addPass(new EffectPass(camera, chromaticAberration));
}

// ─── Render with backdrop scroll ───
const clock = new THREE.Clock();
const scrollSpeed = 0.008;

// Force resize to even dimensions — odd sizes can corrupt mipmap chains on some drivers
if (composer) {
  const w = Math.floor(window.innerWidth / 2) * 2;
  const h = Math.floor(window.innerHeight / 2) * 2;
  renderer.setSize(w, h);
  composer.setSize(w, h);
}

function loop() {
  requestAnimationFrame(loop);
  const dt = clock.getDelta();

  const tex = backdrop.material.map;
  if (tex) {
    tex.offset.x += scrollSpeed * dt;
    tex.offset.x %= 1;
  }

  if (composer) {
    composer.render();
  } else {
    renderer.render(scene, camera);
  }
}
loop();

const infoEl = document.getElementById('info');
if (infoEl) infoEl.textContent = `seed: ${SEED} — palette: ${activePaletteName}${isDark ? ' (dark)' : ''}`;

// ─── Randomize ───
function randomize() {
  const s = Math.floor(Math.random() * 99999);
  window.location.search = `?seed=${s}`;
}
document.getElementById('rand-btn')?.addEventListener('click', randomize);

function saveScreenshot() {
  // Hide overlays
  const overlays = document.querySelectorAll('#info, #rand-btn');
  overlays.forEach(el => el.style.display = 'none');
  // Render clean frame
  composer.render();
  const link = document.createElement('a');
  link.download = `capsules-${SEED}-${activePaletteName}.png`;
  link.href = renderer.domElement.toDataURL('image/png');
  link.click();
  // Restore overlays
  overlays.forEach(el => el.style.display = '');
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'r' || e.key === 'R') randomize();
  if (e.key === 's' || e.key === 'S') saveScreenshot();
  if (e.key === 'h' || e.key === 'H') {
    const els = document.querySelectorAll('#info, #rand-btn');
    els.forEach(el => el.style.display = el.style.display === 'none' ? '' : 'none');
  }
});

// ─── Resize ───
let resizeTimeout;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimeout);
  resizeTimeout = setTimeout(() => {
    const w = window.innerWidth, h = window.innerHeight;
    const a = w / h;
    camera.left = -frustumH * a;
    camera.right = frustumH * a;
    camera.top = frustumH;
    camera.bottom = -frustumH;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    buildLayout();
  }, 150);
});
