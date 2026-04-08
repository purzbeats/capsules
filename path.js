import * as THREE from 'three';
import { WebGLPathTracer } from 'three-gpu-pathtracer';

// Seeded random
let seed = 77;
function rand() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }

const info = document.getElementById('info');

// ─── Renderer ───
const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

// ─── Scene ───
const scene = new THREE.Scene();
scene.background = new THREE.Color('#f0b8d0');

// ─── Orthographic Camera ───
const frustumH = 9;
const aspect = window.innerWidth / window.innerHeight;
const camera = new THREE.OrthographicCamera(
  -frustumH * aspect, frustumH * aspect,
  frustumH, -frustumH,
  0.1, 100
);
camera.position.set(0, 0, 30);

// ─── Canvas → Float DataTexture (path tracer needs raw data, not CanvasTexture) ───
function canvasToDataTexture(canvas) {
  const ctx = canvas.getContext('2d');
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const rgba = imageData.data;
  const floats = new Float32Array(canvas.width * canvas.height * 4);
  for (let i = 0; i < rgba.length; i += 4) {
    floats[i]     = rgba[i]     / 255;
    floats[i + 1] = rgba[i + 1] / 255;
    floats[i + 2] = rgba[i + 2] / 255;
    floats[i + 3] = 1.0;
  }
  const tex = new THREE.DataTexture(floats, canvas.width, canvas.height, THREE.RGBAFormat, THREE.FloatType);
  tex.needsUpdate = true;
  return tex;
}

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
  g.addColorStop(0.75, '#e0f0f8');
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

  const tex = canvasToDataTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  return tex;
}
scene.environment = createEnvMap();

// ─── Backdrop (emissive for path tracer lighting) ───
function createBackdropTexture() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 1024;
  const ctx = c.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, 0, 1024);
  g.addColorStop(0.0,  '#fad8e8');
  g.addColorStop(0.2,  '#f098c0');
  g.addColorStop(0.4,  '#e870a8');
  g.addColorStop(0.55, '#d060b0');
  g.addColorStop(0.7,  '#90c8e0');
  g.addColorStop(0.85, '#e8d0e8');
  g.addColorStop(1.0,  '#f8d0e0');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 1024);

  return new THREE.CanvasTexture(c);
}

const backdropTex = createBackdropTexture();
// Plane with segments + vertex colors so the path tracer geometry merger handles it
const planeGeo = new THREE.PlaneGeometry(60, 60, 1, 1);
// Ensure all attributes capsules have are also on the plane
const pCount = planeGeo.getAttribute('position').count;
const planeColors = new Float32Array(pCount * 3);
planeColors.fill(1.0);
planeGeo.setAttribute('color', new THREE.BufferAttribute(planeColors, 3));
// Ensure tangent attribute exists (capsule geometries may have it)
if (!planeGeo.getAttribute('tangent')) {
  planeGeo.computeTangents && planeGeo.computeTangents();
}

const backdrop = new THREE.Mesh(
  planeGeo,
  new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: backdropTex,
    emissiveMap: backdropTex,
    emissive: '#ffffff',
    emissiveIntensity: 0.5,
    roughness: 1.0,
    metalness: 0.0,
  })
);
backdrop.position.z = -5;
scene.add(backdrop);

// ─── Lighting ───
const key = new THREE.DirectionalLight('#fff0f6', 1.5);
key.position.set(3, 6, 15);
scene.add(key);

// ─── Multi-stop gradient ramps ───
const ramps = [
  [{ t: 0, c: '#fce8f0' }, { t: 0.35, c: '#f088b8' }, { t: 0.65, c: '#e060a8' }, { t: 1, c: '#fce0ee' }],
  [{ t: 0, c: '#b8e4f0' }, { t: 0.3, c: '#d870b8' }, { t: 0.7, c: '#e878b0' }, { t: 1, c: '#fce0ee' }],
  [{ t: 0, c: '#f0d8e8' }, { t: 0.3, c: '#b0e0f0' }, { t: 0.55, c: '#c8dce8' }, { t: 0.75, c: '#e878b0' }, { t: 1, c: '#f8c8d8' }],
  [{ t: 0, c: '#f8d0e4' }, { t: 0.35, c: '#e878b0' }, { t: 0.65, c: '#d860a8' }, { t: 1, c: '#f8d8e8' }],
  [{ t: 0, c: '#f4c0d8' }, { t: 0.5, c: '#f8a8c8' }, { t: 1, c: '#fde0f0' }],
  [{ t: 0, c: '#b0e0f0' }, { t: 0.35, c: '#d0b0d8' }, { t: 0.65, c: '#e878b0' }, { t: 1, c: '#f8c8dc' }],
  [{ t: 0, c: '#e068a8' }, { t: 0.4, c: '#f8e0f0' }, { t: 0.6, c: '#f0d8e8' }, { t: 1, c: '#e870b0' }],
  [{ t: 0, c: '#f0a0c0' }, { t: 0.3, c: '#a0d8ec' }, { t: 0.5, c: '#b8e0f0' }, { t: 0.7, c: '#d870b0' }, { t: 1, c: '#f4c0d8' }],
  [{ t: 0, c: '#f0b8c8' }, { t: 0.5, c: '#e060a8' }, { t: 1, c: '#fce8f0' }],
  [{ t: 0, c: '#b0dce8' }, { t: 0.3, c: '#c8a8d0' }, { t: 0.6, c: '#e068a8' }, { t: 1, c: '#fad0e4' }],
];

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

function bakeVertexColors(geo, rampIdx, yMin, yMax) {
  const ramp = ramps[rampIdx % ramps.length];
  const pos = geo.getAttribute('position');
  const count = pos.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const y = pos.getY(i);
    const t = Math.max(0, Math.min(1, (y - yMin) / (yMax - yMin)));
    const col = sampleRamp(ramp, t);
    colors[i * 3]     = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

function createGlassMat() {
  return new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    color: '#ffffff',
    metalness: 0.0,
    roughness: 0.3,
    transmission: 0.75,
    thickness: 2.0,
    ior: 1.45,
    clearcoat: 0.2,
    clearcoatRoughness: 0.3,
    side: THREE.DoubleSide,
    attenuationColor: new THREE.Color('#f8d0e8'),
    attenuationDistance: 2.0,
    specularIntensity: 0.5,
    specularColor: new THREE.Color('#ffffff'),
  });
}

// ─── Responsive layout ───
const capsuleMeshes = [];

function addCapsule(x, y, z, r, h, rampIdx) {
  const geo = new THREE.CapsuleGeometry(r, h, 16, 24);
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
  seed = 77;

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

  for (let c = 0; c < colCount; c++) {
    const x = -gridW / 2 + c * colSpacing;
    const r = R + (rand() - 0.5) * 0.12;
    const tallH = viewH * (0.45 + rand() * 0.25);
    const tallY = (rand() - 0.5) * viewH * 0.06;
    addCapsule(x, tallY, 0, r, tallH, Math.floor(rand() * ramps.length));

    const topR = r * (0.85 + rand() * 0.1);
    const topH = viewH * (0.08 + rand() * 0.1);
    const gap = viewH * 0.015 + rand() * viewH * 0.01;
    const topY = tallY + tallH / 2 + r + gap + topH / 2 + topR;
    addCapsule(x, topY, 0.2, topR, topH, Math.floor(rand() * ramps.length));

    const botR = r * (0.85 + rand() * 0.1);
    const botH = viewH * (0.08 + rand() * 0.1);
    const gap2 = viewH * 0.015 + rand() * viewH * 0.01;
    const botY = tallY - tallH / 2 - r - gap2 - botH / 2 - botR;
    addCapsule(x, botY, 0.2, botR, botH, Math.floor(rand() * ramps.length));
  }
}

buildLayout();

// ─── Path Tracer ───
info.textContent = 'building BVH...';

try {
  const pt = new WebGLPathTracer(renderer);
  pt.toneMapping = THREE.ACESFilmicToneMapping;
  pt.renderScale = 1.0;
  pt.tiles.set(1, 1);
  pt.transmissiveBounces = 8;
  pt.bounces = 10;
  pt.filterGlossyFactor = 0.5;

  info.textContent = 'setting scene...';
  console.time('setScene');
  pt.setScene(scene, camera);
  console.timeEnd('setScene');
  info.textContent = 'compiling shaders...';

  const maxSamples = 300;
  function loop() {
    requestAnimationFrame(loop);

    // Wait for shader compilation before rendering
    if (pt.isCompiling) {
      info.textContent = 'compiling shaders...';
      return;
    }

    if (pt.samples < maxSamples) {
      try {
        pt.renderSample();
      } catch (e) {
        info.textContent = `render error: ${e.message}`;
        console.error('renderSample error:', e);
        return;
      }
      info.textContent = `samples: ${Math.floor(pt.samples)} / ${maxSamples}`;
    } else {
      info.textContent = `converged (${maxSamples} samples)`;
    }
  }
  loop();
} catch (err) {
  info.textContent = `Error: ${err.message}`;
  console.error('Init error:', err);
}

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
    // Note: full rebuild on resize would need re-setScene
  }, 200);
});
