import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import './styles.css';
import { createTreatAssets, type TreatFlavor, type TreatShape } from './treats';
import { buildTolikBlueprint, type TreatBlock } from './tolikBlueprint';
import { createBigField } from './field';
import { createConstructionCrew } from './builders';
import { ConstructionAudio } from './audio';

type CameraPreset = 'wide' | 'builders' | 'tolik' | 'turntable';

interface InstancedBatch {
  mesh: THREE.InstancedMesh;
  needsMatrixUpdate: boolean;
}

interface BlockEntry {
  block: TreatBlock;
  batch: InstancedBatch;
  instanceId: number;
  popAge: number;
  placed: boolean;
}

const PHASES = [
  { id: 1, label: '1. Plinth & Plaque', min: 0.0, max: 0.24 },
  { id: 2, label: '2. Frosted Paws & Legs', min: 0.24, max: 0.42 },
  { id: 3, label: '3. Saddle & Tail', min: 0.42, max: 0.66 },
  { id: 4, label: '4. Collar, Snout & Ears', min: 0.66, max: 0.88 },
  { id: 5, label: '5. Grand Unveiling', min: 0.88, max: 1.0 },
] as const;

const app = document.querySelector<HTMLElement>('#app');
if (!app) throw new Error('Missing #app in index.html');

// =========================================================================
// 1. THREE.JS SCENE, ATMOSPHERIC SKY & GOLDEN-HOUR LIGHTING
// =========================================================================
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2('#bad8ec', 0.0036);

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.2, 320);
camera.position.set(11.8, 7.6, 15.8);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.76;
renderer.domElement.className = 'scene-canvas';
app.appendChild(renderer.domElement);

// Realistic physical atmospheric Sky dome
const sky = new Sky();
sky.scale.setScalar(400);
scene.add(sky);

const skyUniforms = sky.material.uniforms;
if (skyUniforms.turbidity) skyUniforms.turbidity.value = 3.2;
if (skyUniforms.rayleigh) skyUniforms.rayleigh.value = 1.65;
if (skyUniforms.mieCoefficient) skyUniforms.mieCoefficient.value = 0.004;
if (skyUniforms.mieDirectionalG) skyUniforms.mieDirectionalG.value = 0.82;

const sunDir = new THREE.Vector3();
const phi = THREE.MathUtils.degToRad(90 - 28); // Golden afternoon sun elevation 28°
const theta = THREE.MathUtils.degToRad(142);
sunDir.setFromSphericalCoords(1, phi, theta);
if (skyUniforms.sunPosition) skyUniforms.sunPosition.value.copy(sunDir);

// Generate subtle sky reflection environment map so glazes, eyes, steel & brass shine naturally
const pmrem = new THREE.PMREMGenerator(renderer);
const envScene = new THREE.Scene();
const envSky = new Sky();
envSky.scale.setScalar(100);
if (envSky.material.uniforms.turbidity) envSky.material.uniforms.turbidity.value = 3.2;
if (envSky.material.uniforms.rayleigh) envSky.material.uniforms.rayleigh.value = 1.65;
if (envSky.material.uniforms.sunPosition) envSky.material.uniforms.sunPosition.value.copy(sunDir);
envScene.add(envSky);
scene.environment = pmrem.fromScene(envScene, 0.04).texture;
scene.environmentIntensity = 0.35;
pmrem.dispose();

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.target.set(0, 4.0, 0.3);
controls.minDistance = 4.2;
controls.maxDistance = 46;
controls.maxPolarAngle = Math.PI * 0.482;

const hemiLight = new THREE.HemisphereLight('#cbe6ff', '#4b6b28', 0.58);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight('#ffedd0', 1.85);
sunLight.position.copy(sunDir).multiplyScalar(42);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 6;
sunLight.shadow.camera.far = 96;
sunLight.shadow.camera.left = -22;
sunLight.shadow.camera.right = 22;
sunLight.shadow.camera.top = 22;
sunLight.shadow.camera.bottom = -16;
sunLight.shadow.bias = -0.0004;
sunLight.shadow.normalBias = 0.025;
scene.add(sunLight);

const fillLight = new THREE.DirectionalLight('#9ec8ef', 0.46);
fillLight.position.set(-18, 12, -20);
scene.add(fillLight);

// =========================================================================
// 2. WORLD: TREATS, BIG FIELD, INSTANCED TOLIK MONUMENT & HUMAN CREW
// =========================================================================
const treats = createTreatAssets();
const blueprint = buildTolikBlueprint();
const field = createBigField(treats);
const crew = createConstructionCrew(treats);
const audio = new ConstructionAudio();

scene.add(field.group);
scene.add(crew.group);

const monumentGroup = new THREE.Group();
scene.add(monumentGroup);

// Group treat blocks into InstancedMesh batches by (shape, flavor) for crisp 60fps rendering
const grouped = new Map<string, { shape: TreatShape; flavor: TreatFlavor; blocks: TreatBlock[] }>();
for (const block of blueprint.blocks) {
  const key = `${block.shape}:${block.flavor}`;
  let bucket = grouped.get(key);
  if (!bucket) {
    bucket = { shape: block.shape, flavor: block.flavor, blocks: [] };
    grouped.set(key, bucket);
  }
  bucket.blocks.push(block);
}

const batches: InstancedBatch[] = [];
const blockEntries: BlockEntry[] = new Array(blueprint.blocks.length);
const dummy = new THREE.Object3D();

for (const bucket of grouped.values()) {
  const inst = new THREE.InstancedMesh(
    treats.geometries[bucket.shape],
    treats.materials[bucket.flavor],
    bucket.blocks.length,
  );
  inst.castShadow = true;
  inst.receiveShadow = true;
  inst.frustumCulled = false;

  const batch: InstancedBatch = { mesh: inst, needsMatrixUpdate: false };
  batches.push(batch);
  monumentGroup.add(inst);

  bucket.blocks.forEach((block, idx) => {
    dummy.position.set(block.position[0], block.position[1], block.position[2]);
    dummy.rotation.set(block.rotation[0], block.rotation[1], block.rotation[2]);
    dummy.scale.set(0, 0, 0);
    dummy.updateMatrix();
    inst.setMatrixAt(idx, dummy.matrix);

    blockEntries[block.id] = {
      block,
      batch,
      instanceId: idx,
      popAge: 0,
      placed: false,
    };
  });
  inst.instanceMatrix.needsUpdate = true;
}

// =========================================================================
// 3. INTERACTIVE HUD OVERLAY
// =========================================================================
const hud = document.createElement('aside');
hud.className = 'hud-card';
hud.innerHTML = `
  <div class="hud-title-row">
    <h1 class="hud-title">Monument to Tolik</h1>
    <span class="hud-badge">100% Dog Treats</span>
  </div>
  <p class="hud-subtitle">Human builders sculpting Tolik out of ${blueprint.blocks.length.toLocaleString()} baked dog bones, kibbles, frosted muzzle treats &amp; jerky beams on the open meadow.</p>
  <div class="stats-grid">
    <div class="stat-box">
      <span class="stat-label">Treats Placed</span>
      <span class="stat-val" id="stat-treats">0 / ${blueprint.blocks.length}</span>
    </div>
    <div class="stat-box">
      <span class="stat-label">Crew Active</span>
      <span class="stat-val" id="stat-crew">14 humans</span>
    </div>
    <div class="stat-box">
      <span class="stat-label">Stage</span>
      <span class="stat-val" id="stat-stage">Surveying</span>
    </div>
  </div>
  <button type="button" class="legend-toggle" id="legend-toggle" aria-expanded="false">
    Show treat recipe breakdown ▾
  </button>
  <div class="treat-legend" id="treat-legend" hidden>
    <div class="legend-item"><span class="swatch" style="background:#d4934d"></span>Honey-Oat Bones (${blueprint.countsByShape.bone})</div>
    <div class="legend-item"><span class="swatch" style="background:#29201c"></span>Kibble &amp; Wafers (${blueprint.countsByShape.wafer + blueprint.countsByShape.kibble})</div>
    <div class="legend-item"><span class="swatch" style="background:#efe6d5"></span>Frosted Muzzle (${blueprint.countsByShape.frosted})</div>
    <div class="legend-item"><span class="swatch" style="background:#6e321e"></span>Jerky Beams (${blueprint.countsByShape.jerky})</div>
    <div class="legend-item"><span class="swatch" style="background:#4b94c2"></span>Blueberry Collar (${blueprint.countsByShape.collar})</div>
    <div class="legend-item"><span class="swatch" style="background:#7e65b8"></span>Purple Bone Tag (${blueprint.countsByShape.tag})</div>
  </div>
`;
app.appendChild(hud);

const dock = document.createElement('section');
dock.className = 'control-dock';
dock.setAttribute('aria-label', 'Construction controls');
dock.innerHTML = `
  <div class="phase-row" id="phase-row">
    ${PHASES.map(
      (p) =>
        `<button type="button" class="phase-pill" data-phase="${p.id}" data-target="${p.min}">${p.label}</button>`,
    ).join('')}
  </div>
  <div class="scrubber-row">
    <input id="progress-slider" class="scrubber" type="range" min="0" max="1000" value="15" aria-label="Construction timeline" />
    <span id="pct-readout" class="pct-readout">2%</span>
  </div>
  <div class="toolbar-row">
    <div class="btn-group">
      <button type="button" class="ctrl-btn primary" id="btn-play">Pause</button>
      <button type="button" class="ctrl-btn" id="btn-speed">1x Speed</button>
      <button type="button" class="ctrl-btn" id="btn-restart">Rebuild</button>
      <button type="button" class="ctrl-btn" id="btn-cheer">Toss Treats!</button>
      <button type="button" class="ctrl-btn" id="btn-sound">Sound: Off</button>
    </div>
    <div class="btn-group">
      <button type="button" class="ctrl-btn active" data-cam="wide">Wide Field</button>
      <button type="button" class="ctrl-btn" data-cam="builders">Builders</button>
      <button type="button" class="ctrl-btn" data-cam="tolik">Tolik Cam</button>
      <button type="button" class="ctrl-btn" data-cam="turntable">Orbit</button>
    </div>
    <span class="hint-text">Drag to orbit · Scroll to zoom</span>
  </div>
`;
app.appendChild(dock);

const statTreats = document.getElementById('stat-treats') as HTMLElement;
const statStage = document.getElementById('stat-stage') as HTMLElement;
const legendToggle = document.getElementById('legend-toggle') as HTMLButtonElement;
const treatLegend = document.getElementById('treat-legend') as HTMLElement;
const slider = document.getElementById('progress-slider') as HTMLInputElement;
const pctReadout = document.getElementById('pct-readout') as HTMLElement;
const btnPlay = document.getElementById('btn-play') as HTMLButtonElement;
const btnSpeed = document.getElementById('btn-speed') as HTMLButtonElement;
const btnRestart = document.getElementById('btn-restart') as HTMLButtonElement;
const btnCheer = document.getElementById('btn-cheer') as HTMLButtonElement;
const btnSound = document.getElementById('btn-sound') as HTMLButtonElement;
const phaseButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.phase-pill'));
const camButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-cam]'));

// =========================================================================
// 4. SIMULATION STATE & INTERACTIONS
// =========================================================================
let progress = 0.015;
let isPlaying = true;
const speeds = [1, 2, 5];
let speedIdx = 0;
let activePreset: CameraPreset = 'wide';
let cameraTweening = false;
const camGoalPos = new THREE.Vector3();
const camGoalTarget = new THREE.Vector3();
let cheerBoost = 0;
let unveiledFanfarePlayed = false;

legendToggle.addEventListener('click', () => {
  const nextHidden = !treatLegend.hidden;
  treatLegend.hidden = nextHidden;
  legendToggle.setAttribute('aria-expanded', String(!nextHidden));
  legendToggle.textContent = nextHidden ? 'Show treat recipe breakdown ▾' : 'Hide treat recipe breakdown ▴';
});

const applyBlockTransform = (entry: BlockEntry, yOffset: number, scaleMultX: number, scaleMultY: number): void => {
  const { block } = entry;
  dummy.position.set(block.position[0], block.position[1] + yOffset, block.position[2]);
  dummy.rotation.set(block.rotation[0], block.rotation[1], block.rotation[2]);
  dummy.scale.set(
    block.scale[0] * scaleMultX,
    block.scale[1] * scaleMultY,
    block.scale[2] * scaleMultX,
  );
  dummy.updateMatrix();
  entry.batch.mesh.setMatrixAt(entry.instanceId, dummy.matrix);
  entry.batch.needsMatrixUpdate = true;
};

const syncBlocksInstant = (targetProgress: number): void => {
  for (const entry of blockEntries) {
    if (!entry) continue;
    const shouldShow = entry.block.placeTime <= targetProgress;
    entry.placed = shouldShow;
    if (shouldShow) {
      entry.popAge = 1;
      applyBlockTransform(entry, 0, 1, 1);
    } else {
      entry.popAge = 0;
      applyBlockTransform(entry, 0, 0, 0);
    }
  }
  for (const b of batches) {
    if (b.needsMatrixUpdate) {
      b.mesh.instanceMatrix.needsUpdate = true;
      b.needsMatrixUpdate = false;
    }
  }
  unveiledFanfarePlayed = targetProgress >= 0.96;
};

const setPreset = (preset: CameraPreset): void => {
  activePreset = preset;
  for (const b of camButtons) {
    b.classList.toggle('active', b.dataset.cam === preset);
  }
  if (preset === 'wide') {
    camGoalPos.set(11.8, 7.6, 15.8);
    camGoalTarget.set(0, 4.0, 0.3);
    cameraTweening = true;
  } else if (preset === 'builders') {
    camGoalPos.set(7.4, 5.6, 7.6);
    camGoalTarget.set(-0.3, 4.3, 0.2);
    cameraTweening = true;
  } else if (preset === 'turntable') {
    camGoalTarget.set(0, 4.3, 0.3);
    cameraTweening = false;
  }
};

for (const btn of camButtons) {
  btn.addEventListener('click', () => {
    setPreset((btn.dataset.cam as CameraPreset) ?? 'wide');
  });
}

controls.addEventListener('start', () => {
  cameraTweening = false;
  if (activePreset === 'turntable' || activePreset === 'tolik') {
    activePreset = 'wide';
    for (const b of camButtons) b.classList.remove('active');
  }
});

btnPlay.addEventListener('click', () => {
  if (progress >= 1 && !isPlaying) {
    progress = 0;
    syncBlocksInstant(0);
  }
  isPlaying = !isPlaying;
  btnPlay.textContent = isPlaying ? 'Pause' : progress >= 1 ? 'Replay' : 'Play';
});

btnSpeed.addEventListener('click', () => {
  speedIdx = (speedIdx + 1) % speeds.length;
  btnSpeed.textContent = `${speeds[speedIdx]}x Speed`;
});

btnRestart.addEventListener('click', () => {
  progress = 0;
  unveiledFanfarePlayed = false;
  syncBlocksInstant(0);
  isPlaying = true;
  btnPlay.textContent = 'Pause';
});

btnCheer.addEventListener('click', () => {
  cheerBoost = 1.4;
  for (let i = 0; i < 6; i++) {
    crew.spawnCrumbBurst(
      new THREE.Vector3((Math.random() - 0.5) * 4.5, 2.2 + Math.random() * 6, (Math.random() - 0.5) * 4.5),
      10,
    );
  }
  audio.playUnveilingFanfare();
});

btnSound.addEventListener('click', () => {
  const on = audio.toggle();
  btnSound.textContent = on ? 'Sound: On' : 'Sound: Off';
  btnSound.classList.toggle('active', on);
});

slider.addEventListener('input', () => {
  progress = Number(slider.value) / 1000;
  syncBlocksInstant(progress);
  isPlaying = false;
  btnPlay.textContent = progress >= 1 ? 'Replay' : 'Play';
});

for (const pill of phaseButtons) {
  pill.addEventListener('click', () => {
    const target = Number(pill.dataset.target ?? '0');
    progress = Math.min(0.999, target + 0.015);
    syncBlocksInstant(progress);
    isPlaying = true;
    btnPlay.textContent = 'Pause';
  });
}

// =========================================================================
// 5. MAIN ANIMATION LOOP
// =========================================================================
const clock = new THREE.Clock();
let elapsed = 0;

function updateHUD(placedCount: number): void {
  statTreats.textContent = `${placedCount} / ${blueprint.blocks.length}`;
  const pct = Math.round(progress * 100);
  pctReadout.textContent = `${pct}%`;
  if (document.activeElement !== slider) {
    slider.value = String(Math.round(progress * 1000));
  }

  let currentPhaseId = 1;
  if (progress < 0.04) {
    statStage.textContent = 'Surveying';
  } else if (progress < 0.24) {
    statStage.textContent = 'Plinth';
    currentPhaseId = 1;
  } else if (progress < 0.42) {
    statStage.textContent = 'Paws & Legs';
    currentPhaseId = 2;
  } else if (progress < 0.66) {
    statStage.textContent = 'Saddle & Tail';
    currentPhaseId = 3;
  } else if (progress < 0.88) {
    statStage.textContent = 'Head & Ears';
    currentPhaseId = 4;
  } else if (progress < 0.995) {
    statStage.textContent = 'Unveiling';
    currentPhaseId = 5;
  } else {
    statStage.textContent = 'Complete!';
    currentPhaseId = 5;
  }

  for (const pill of phaseButtons) {
    const pid = Number(pill.dataset.phase);
    pill.classList.toggle('active', pid === currentPhaseId && progress < 1);
    pill.classList.toggle('done', pid < currentPhaseId || progress >= 1);
  }
}

function animate(): void {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());
  elapsed += dt;

  if (isPlaying && progress < 1) {
    const speed = speeds[speedIdx] ?? 1;
    const rate = (1 / 48) * speed;
    progress = Math.min(1, progress + dt * rate);
    if (progress >= 1) {
      isPlaying = false;
      btnPlay.textContent = 'Replay';
    }
  }

  if (cheerBoost > 0) {
    cheerBoost = Math.max(0, cheerBoost - dt * 0.7);
  }

  let placedCount = 0;
  let activeBlock: TreatBlock | null = null;
  let burstQuota = 3;

  for (const entry of blockEntries) {
    if (!entry) continue;
    if (!entry.placed && entry.block.placeTime <= progress) {
      entry.placed = true;
      entry.popAge = 0;
      if (burstQuota > 0) {
        burstQuota--;
        crew.spawnCrumbBurst(
          new THREE.Vector3(entry.block.position[0], entry.block.position[1], entry.block.position[2]),
          3,
        );
        audio.playTreatPlace();
      }
    }

    if (entry.placed) {
      placedCount++;
      if (entry.popAge < 1) {
        entry.popAge = Math.min(1, entry.popAge + dt * 5.0);
        const dropOffset = (1 - entry.popAge) * (1 - entry.popAge) * 0.75;
        const squash = 1 + Math.sin(entry.popAge * Math.PI) * 0.18;
        applyBlockTransform(entry, dropOffset, squash, 1 / squash);
      }
    } else if (!activeBlock) {
      activeBlock = entry.block;
    }
  }

  for (const b of batches) {
    if (b.needsMatrixUpdate) {
      b.mesh.instanceMatrix.needsUpdate = true;
      b.needsMatrixUpdate = false;
    }
  }

  if (progress >= 0.96 && !unveiledFanfarePlayed) {
    unveiledFanfarePlayed = true;
    cheerBoost = 1.5;
    audio.playUnveilingFanfare();
    for (let i = 0; i < 8; i++) {
      crew.spawnCrumbBurst(
        new THREE.Vector3((Math.random() - 0.5) * 4, 4 + Math.random() * 5, (Math.random() - 0.5) * 4),
        10,
      );
    }
  }

  field.update(elapsed, progress, cheerBoost);
  crew.update(elapsed, dt, progress, activeBlock, cheerBoost);

  if (cameraTweening) {
    camera.position.lerp(camGoalPos, Math.min(1, dt * 4.5));
    controls.target.lerp(camGoalTarget, Math.min(1, dt * 4.5));
    if (camera.position.distanceTo(camGoalPos) < 0.08) {
      cameraTweening = false;
    }
  } else if (activePreset === 'tolik') {
    const tp = field.getTolikWorldPosition();
    const desiredPos = tp.clone().add(new THREE.Vector3(3.2, 2.2, 4.0));
    camera.position.lerp(desiredPos, Math.min(1, dt * 3.5));
    controls.target.lerp(new THREE.Vector3(tp.x * 0.4, 3.2, tp.z * 0.4), Math.min(1, dt * 3.5));
  } else if (activePreset === 'turntable') {
    const r = 16.5;
    const ang = elapsed * 0.24;
    const desired = new THREE.Vector3(Math.sin(ang) * r, 7.6, Math.cos(ang) * r);
    camera.position.lerp(desired, Math.min(1, dt * 3));
    controls.target.lerp(new THREE.Vector3(0, 4.3, 0.3), Math.min(1, dt * 3));
  }

  controls.update();
  updateHUD(placedCount);
  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

syncBlocksInstant(progress);
animate();
