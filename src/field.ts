import * as THREE from 'three';
import type { TreatAssets } from './treats';

export interface FieldEnvironment {
  group: THREE.Group;
  plaqueGroup: THREE.Group;
  update: (elapsed: number, progress: number, cheerBoost: number) => void;
  getTolikWorldPosition: () => THREE.Vector3;
}

export function fieldHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  const blend = THREE.MathUtils.smoothstep(r, 11.5, 36);
  const hills =
    Math.sin(x * 0.042) * Math.cos(z * 0.038) * 1.9 +
    Math.sin(x * 0.1 + z * 0.075) * 0.48 +
    Math.max(0, (r - 48) * 0.06);
  return hills * blend;
}

function createFieldGroundTexture(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d');

  if (!ctx || !bctx) throw new Error('Failed to create field ground textures');

  ctx.fillStyle = '#588236';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  let seed = 918273;
  const rand = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };

  // Organic soil & clover mottling
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 8 + rand() * 24;
    ctx.fillStyle = rand() > 0.5 ? '#486e2a' : '#6b9441';
    ctx.globalAlpha = 0.09;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine grass blades & soil grains
  for (let i = 0; i < 14000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 2 + rand() * 5;
    const ang = rand() * Math.PI * 2;
    ctx.strokeStyle = rand() > 0.45 ? '#6d9b42' : '#3f6224';
    ctx.globalAlpha = 0.28 + rand() * 0.25;
    ctx.lineWidth = 1 + rand() * 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();

    const bv = Math.floor(85 + rand() * 90);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(x, y, 2, 2);
  }

  ctx.globalAlpha = 1;
  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(28, 28);

  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(28, 28);

  return { map, bump };
}

function createWoodTexture(base: string, dark: string, light: string, seedInit: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Failed to create wood texture');

  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  let s = seedInit >>> 0;
  const rand = (): number => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };

  for (let i = 0; i < 120; i++) {
    ctx.fillStyle = rand() > 0.5 ? dark : light;
    ctx.globalAlpha = 0.14 + rand() * 0.16;
    ctx.fillRect(0, rand() * size, size, 1 + rand() * 3);
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCrateLabelTexture(text: string, bg: string, fg: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Failed to create crate label texture');

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 128);
  for (let y = 0; y < 128; y += 32) {
    ctx.strokeStyle = 'rgba(40, 22, 8, 0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  ctx.strokeStyle = fg;
  ctx.lineWidth = 5;
  ctx.strokeRect(10, 10, 236, 108);

  ctx.fillStyle = fg;
  ctx.font = 'bold 34px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createMonumentPlaqueTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Failed to create monument plaque texture');

  const grad = ctx.createLinearGradient(0, 0, 512, 192);
  grad.addColorStop(0, '#9e7438');
  grad.addColorStop(0.5, '#d6a95e');
  grad.addColorStop(1, '#8c632b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 192);

  ctx.strokeStyle = '#3b240c';
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, 488, 168);

  ctx.fillStyle = '#291705';
  ctx.font = 'bold 62px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('TOLIK', 256, 86);

  ctx.font = '600 24px system-ui, sans-serif';
  ctx.fillStyle = '#382008';
  ctx.fillText('GOODEST BOY • BUILT OF TREATS', 256, 138);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBlueprintCanvasTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Failed to create blueprint texture');

  ctx.fillStyle = '#18477f';
  ctx.fillRect(0, 0, 256, 192);

  ctx.strokeStyle = 'rgba(215, 238, 255, 0.22)';
  ctx.lineWidth = 1;
  for (let x = 16; x < 256; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 192);
    ctx.stroke();
  }
  for (let y = 16; y < 192; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }

  ctx.strokeStyle = '#eff8ff';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(56, 146, 144, 24);
  ctx.strokeRect(86, 92, 84, 54);
  ctx.strokeRect(138, 52, 46, 40);
  ctx.beginPath();
  ctx.moveTo(148, 52);
  ctx.lineTo(154, 28);
  ctx.lineTo(164, 52);
  ctx.stroke();

  ctx.fillStyle = '#eff8ff';
  ctx.font = 'bold 13px monospace';
  ctx.fillText('TOLIK MONUMENT PLAN', 16, 24);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCloudSpriteTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Failed to create cloud sprite texture');

  const blobs = [
    [128, 128, 72, 0.55],
    [82, 138, 52, 0.45],
    [176, 138, 54, 0.45],
    [110, 102, 48, 0.4],
    [152, 106, 44, 0.4],
  ];
  for (const [cx, cy, r, alpha] of blobs) {
    const grad = ctx.createRadialGradient(cx ?? 128, cy ?? 128, 4, cx ?? 128, cy ?? 128, r ?? 60);
    grad.addColorStop(0, `rgba(255, 253, 248, ${alpha ?? 0.5})`);
    grad.addColorStop(0.6, `rgba(246, 248, 252, ${(alpha ?? 0.5) * 0.45})`);
    grad.addColorStop(1, 'rgba(246, 248, 252, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Creates a smooth, sculpted 1:1 scale animated Tolik inspecting his monument on the grass.
 */
function createRealTolik(treats: TreatAssets): {
  root: THREE.Group;
  tailPivot: THREE.Group;
  headGroup: THREE.Group;
  legs: THREE.Mesh[];
} {
  const root = new THREE.Group();
  const tanMat = treats.materials.honeyOat;
  const blackMat = treats.materials.carobDark;
  const whiteMat = treats.materials.frostedCream;
  const collarMat = treats.materials.collarBlue;
  const tagMat = treats.materials.tagPurple;

  // Smooth rounded body capsule
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.135, 0.34, 6, 12), tanMat);
  body.rotation.x = Math.PI / 2;
  body.position.set(0, 0.41, 0);
  body.castShadow = true;
  root.add(body);

  // Black saddle draped over upper back
  const saddle = new THREE.Mesh(new THREE.CapsuleGeometry(0.138, 0.24, 6, 12), blackMat);
  saddle.rotation.x = Math.PI / 2;
  saddle.position.set(0, 0.455, -0.04);
  saddle.scale.set(1.02, 0.85, 0.72);
  saddle.castShadow = true;
  root.add(saddle);

  // Tapered capsule legs
  const legGeo = new THREE.CapsuleGeometry(0.036, 0.24, 4, 8);
  const legPositions: [number, number, number][] = [
    [-0.085, 0.16, 0.18],
    [0.085, 0.16, 0.18],
    [-0.09, 0.16, -0.18],
    [0.09, 0.16, -0.18],
  ];
  const legs = legPositions.map(([x, y, z]) => {
    const leg = new THREE.Mesh(legGeo, tanMat);
    leg.position.set(x, y, z);
    leg.castShadow = true;
    root.add(leg);
    return leg;
  });

  // Curved-up tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.48, -0.25);
  const tailBase = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.18, 4, 8), tanMat);
  tailBase.position.set(0, 0.09, -0.06);
  tailBase.rotation.x = -0.6;
  const tailTip = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.12, 4, 8), blackMat);
  tailTip.position.set(0, 0.2, -0.12);
  tailTip.rotation.x = -0.2;
  tailPivot.add(tailBase, tailTip);
  root.add(tailPivot);

  // Neck + collar + bone tag
  const neck = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.14, 6, 10), tanMat);
  neck.position.set(0, 0.56, 0.21);
  neck.rotation.x = 0.28;
  neck.castShadow = true;
  root.add(neck);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.022, 8, 16), collarMat);
  collar.position.set(0, 0.57, 0.22);
  collar.rotation.x = Math.PI / 2 + 0.28;
  root.add(collar);

  const tag = new THREE.Mesh(treats.geometries.tag, tagMat);
  tag.scale.setScalar(0.045);
  tag.position.set(0, 0.5, 0.31);
  root.add(tag);

  // Sculpted head + frosted snout + ears
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.7, 0.26);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), tanMat);
  skull.scale.set(0.95, 0.9, 1.08);
  skull.castShadow = true;
  headGroup.add(skull);

  const snout = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.12, 6, 10), whiteMat);
  snout.rotation.x = Math.PI / 2 + 0.08;
  snout.position.set(0, -0.025, 0.14);
  snout.castShadow = true;
  headGroup.add(snout);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), blackMat);
  nose.position.set(0, -0.015, 0.225);
  headGroup.add(nose);

  const rightEar = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.14, 8), blackMat);
  rightEar.position.set(-0.07, 0.13, -0.02);
  rightEar.rotation.z = 0.14;
  headGroup.add(rightEar);

  const leftEar = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 8), blackMat);
  leftEar.position.set(0.095, 0.08, 0.02);
  leftEar.rotation.z = -1.05;
  leftEar.rotation.x = 0.35;
  headGroup.add(leftEar);

  root.add(headGroup);
  return { root, tailPivot, headGroup, legs };
}

/**
 * Builds a realistic multi-branched meadow tree with textured bark & layered leaf canopy.
 */
function createRealisticTree(
  barkMat: THREE.MeshStandardMaterial,
  foliageMats: THREE.MeshStandardMaterial[],
  rand: () => number,
): THREE.Group {
  const tree = new THREE.Group();

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.44, 3.2, 8), barkMat);
  trunk.position.y = 1.6;
  trunk.castShadow = true;
  tree.add(trunk);

  // 3 diverging boughs
  for (let b = 0; b < 3; b++) {
    const ang = (b / 3) * Math.PI * 2 + rand() * 0.6;
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.19, 1.9, 6), barkMat);
    branch.position.set(Math.cos(ang) * 0.55, 3.1, Math.sin(ang) * 0.55);
    branch.rotation.z = -Math.cos(ang) * 0.55;
    branch.rotation.x = Math.sin(ang) * 0.55;
    tree.add(branch);
  }

  // Layered irregular organic foliage clusters (icosahedron with slight vertex jitter looks leafy!)
  const puffs = 12;
  for (let p = 0; p < puffs; p++) {
    const ang = (p / puffs) * Math.PI * 2 + rand() * 0.5;
    const dist = p < 2 ? rand() * 0.45 : 0.85 + rand() * 0.85;
    const r = p < 2 ? 1.55 + rand() * 0.35 : 0.95 + rand() * 0.55;
    const mat = foliageMats[p % foliageMats.length] ?? foliageMats[0]!;
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat);
    puff.position.set(
      Math.cos(ang) * dist,
      p < 2 ? 4.45 + rand() * 0.4 : 3.35 + rand() * 1.35,
      Math.sin(ang) * dist,
    );
    puff.rotation.set(rand() * 2, rand() * 2, rand() * 2);
    puff.scale.set(1.12, 0.84, 1.08);
    puff.castShadow = true;
    puff.receiveShadow = true;
    tree.add(puff);
  }

  return tree;
}

export function createBigField(treats: TreatAssets): FieldEnvironment {
  const group = new THREE.Group();

  // 1. Expansive textured rolling meadow terrain
  const groundGeo = new THREE.PlaneGeometry(240, 240, 112, 112);
  groundGeo.rotateX(-Math.PI / 2);

  const pos = groundGeo.attributes.position;
  if (!pos) throw new Error('Missing ground position attribute');
  const colors = new Float32Array(pos.count * 3);
  const cGrassA = new THREE.Color('#4a7726');
  const cGrassB = new THREE.Color('#345919');
  const cDirt = new THREE.Color('#7a603d');
  const cPad = new THREE.Color('#8f7651');

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = fieldHeight(x, z);
    pos.setY(i, y);

    const dist = Math.hypot(x, z);
    const depotPathDist = Math.abs((z - 6) * 0.6 - (x + 10) * 0.35);
    const onDepotPath = x < 0 && x > -15 && z > -2 && z < 13 && depotPathDist < 1.3;
    const onFrontTrack = Math.abs(Math.abs(x) - 1.15) < 0.45 && z > 4.2 && z < 34;

    const col = new THREE.Color();
    const wave = 0.5 + 0.5 * Math.sin(x * 0.11 + z * 0.08) * Math.cos(x * 0.04 - z * 0.05);
    col.lerpColors(cGrassA, cGrassB, wave);

    if (dist < 4.4) {
      const padMix = 1 - THREE.MathUtils.smoothstep(dist, 3.1, 4.4);
      col.lerp(cPad, padMix * 0.9);
    } else if (onDepotPath || onFrontTrack) {
      col.lerp(cDirt, 0.78);
    }

    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  groundGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  groundGeo.computeVertexNormals();

  const groundTex = createFieldGroundTexture();
  const groundMat = new THREE.MeshStandardMaterial({
    map: groundTex.map,
    bumpMap: groundTex.bump,
    bumpScale: 0.08,
    vertexColors: true,
    roughness: 0.95,
    metalness: 0,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.receiveShadow = true;
  group.add(ground);

  // 2. Realistic tapered grass tufts & stemmed yellow wildflower stalks (Photo 3!)
  const grassCount = 5200;
  // Crossed tapered grass tuft geometry for volumetric realistic grass
  const bladeGeo = new THREE.ConeGeometry(0.045, 0.52, 3);
  bladeGeo.translate(0, 0.26, 0);
  const grassMat = new THREE.MeshStandardMaterial({ color: '#4c7c27', roughness: 0.92, envMapIntensity: 0.15 });
  const grassInst = new THREE.InstancedMesh(bladeGeo, grassMat, grassCount);
  grassInst.receiveShadow = true;

  const flowerCount = 1350;
  const stemGeo = new THREE.CylinderGeometry(0.012, 0.018, 0.62, 4);
  stemGeo.translate(0, 0.31, 0);
  const stemMat = new THREE.MeshStandardMaterial({ color: '#426b20', roughness: 0.92, envMapIntensity: 0.15 });
  const stemInst = new THREE.InstancedMesh(stemGeo, stemMat, flowerCount);

  // Multi-blossom rapeseed-style cluster at tip of stalk
  const petalGeo = new THREE.SphereGeometry(0.055, 6, 5);
  const flowerMat = new THREE.MeshStandardMaterial({
    color: '#e6ba18',
    emissive: '#332402',
    emissiveIntensity: 0.1,
    roughness: 0.75,
    envMapIntensity: 0.2,
  });
  const flowerInst = new THREE.InstancedMesh(petalGeo, flowerMat, flowerCount * 3);

  const dummy = new THREE.Object3D();
  const grassData: { x: number; y: number; z: number; s: number; rot: number; phase: number }[] = [];

  let fSeed = 314159;
  const rand = (): number => {
    fSeed = (fSeed * 1664525 + 1013904223) >>> 0;
    return fSeed / 0xffffffff;
  };

  let gIdx = 0;
  let flIdx = 0;
  for (let attempt = 0; attempt < 15000 && (gIdx < grassCount || flIdx < flowerCount); attempt++) {
    const angle = rand() * Math.PI * 2;
    const radius = 5.2 + Math.pow(rand(), 0.72) * 62;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    if (Math.hypot(x + 10.8, z - 5.8) < 4.5) continue;

    const y = fieldHeight(x, z);
    if (gIdx < grassCount) {
      const s = 0.65 + rand() * 1.05;
      const rot = rand() * Math.PI * 2;
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      grassInst.setMatrixAt(gIdx, dummy.matrix);
      grassData.push({ x, y, z, s, rot, phase: rand() * Math.PI * 2 });
      gIdx++;
    } else if (flIdx < flowerCount) {
      const cluster = Math.sin(x * 0.16) * Math.cos(z * 0.16);
      if (cluster > -0.2) {
        const s = 0.75 + rand() * 0.75;
        dummy.position.set(x, y, z);
        dummy.rotation.set((rand() - 0.5) * 0.15, rand() * Math.PI * 2, (rand() - 0.5) * 0.15);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        stemInst.setMatrixAt(flIdx, dummy.matrix);

        // 3 tiny florets crowning each wildflower stalk
        for (let f = 0; f < 3; f++) {
          const fx = x + (rand() - 0.5) * 0.11 * s;
          const fy = y + (0.54 + f * 0.065) * s;
          const fz = z + (rand() - 0.5) * 0.11 * s;
          dummy.position.set(fx, fy, fz);
          dummy.scale.set(s, s * 0.75, s);
          dummy.updateMatrix();
          flowerInst.setMatrixAt(flIdx * 3 + f, dummy.matrix);
        }
        flIdx++;
      }
    }
  }
  grassInst.count = gIdx;
  stemInst.count = flIdx;
  flowerInst.count = flIdx * 3;
  grassInst.instanceMatrix.needsUpdate = true;
  stemInst.instanceMatrix.needsUpdate = true;
  flowerInst.instanceMatrix.needsUpdate = true;
  group.add(grassInst, stemInst, flowerInst);

  // 3. Realistic multi-branched trees & wooden pasture fence along the field perimeter
  const barkMat = new THREE.MeshStandardMaterial({
    map: createWoodTexture('#5c432d', '#3b2818', '#75583d', 501),
    roughness: 0.94,
  });
  const foliageMats = [
    new THREE.MeshStandardMaterial({ color: '#335820', roughness: 0.94, envMapIntensity: 0.15 }),
    new THREE.MeshStandardMaterial({ color: '#446a28', roughness: 0.92, envMapIntensity: 0.15 }),
    new THREE.MeshStandardMaterial({ color: '#294919', roughness: 0.95, envMapIntensity: 0.15 }),
  ];

  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * Math.PI * 2 + (rand() - 0.5) * 0.08;
    const r = 60 + rand() * 28;
    const tx = Math.cos(a) * r;
    const tz = Math.sin(a) * r;
    const ty = fieldHeight(tx, tz);
    const scale = 0.9 + rand() * 1.1;

    const tree = createRealisticTree(barkMat, foliageMats, rand);
    tree.position.set(tx, ty, tz);
    tree.rotation.y = rand() * Math.PI * 2;
    tree.scale.setScalar(scale);
    group.add(tree);
  }

  // Rustic wooden split-rail fence segments in midground
  const fenceWoodMat = new THREE.MeshStandardMaterial({
    map: createWoodTexture('#7f6041', '#543c24', '#9e7d5a', 602),
    roughness: 0.92,
  });
  for (let i = -5; i <= 5; i++) {
    const fx = i * 4.2;
    const fz = -24 + Math.sin(i * 0.5) * 1.5;
    const fy = fieldHeight(fx, fz);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.25, 7), fenceWoodMat);
    post.position.set(fx, fy + 0.58, fz);
    post.castShadow = true;
    group.add(post);

    if (i < 5) {
      const nfx = (i + 1) * 4.2;
      const nfz = -24 + Math.sin((i + 1) * 0.5) * 1.5;
      const nfy = fieldHeight(nfx, nfz);
      const len = Math.hypot(nfx - fx, nfz - fz);
      const yaw = -Math.atan2(nfz - fz, nfx - fx);
      for (const ry of [0.45, 0.92]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 0.06), fenceWoodMat);
        rail.position.set((fx + nfx) / 2, (fy + nfy) / 2 + ry, (fz + nfz) / 2);
        rail.rotation.y = yaw;
        rail.castShadow = true;
        group.add(rail);
      }
    }
  }

  // 4. Soft painterly drifting clouds high in the sky
  const cloudTex = createCloudSpriteTexture();
  const cloudMat = new THREE.SpriteMaterial({
    map: cloudTex,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const clouds: { sprite: THREE.Sprite; speed: number; baseX: number }[] = [];
  for (let i = 0; i < 14; i++) {
    const sprite = new THREE.Sprite(cloudMat);
    const bx = -90 + i * 16;
    sprite.position.set(bx, 30 + (i % 4) * 4.5, -55 - (i % 5) * 12);
    const w = 18 + (i % 3) * 8;
    sprite.scale.set(w, w * 0.42, 1);
    group.add(sprite);
    clouds.push({ sprite, speed: 0.4 + (i % 4) * 0.18, baseX: bx });
  }

  // 5. Construction Perimeter Stakes & Rope Line
  const stakeMat = new THREE.MeshStandardMaterial({ color: '#704b28', roughness: 0.9 });
  const coneMat = new THREE.MeshStandardMaterial({ color: '#e85d1a', roughness: 0.55 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: '#dfd0ad', roughness: 0.9 });
  const stakeCorners: [number, number][] = [
    [-4.3, -4.9],
    [4.3, -4.9],
    [4.3, 4.9],
    [-4.3, 4.9],
  ];
  for (let i = 0; i < stakeCorners.length; i++) {
    const curr = stakeCorners[i];
    const next = stakeCorners[(i + 1) % stakeCorners.length];
    if (!curr || !next) continue;
    const [sx, sz] = curr;
    const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.9, 8), stakeMat);
    stake.position.set(sx, 0.45, sz);
    stake.castShadow = true;
    group.add(stake);

    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.48, 12), coneMat);
    cone.position.set(sx * 1.12, 0.24, sz * 1.1);
    cone.castShadow = true;
    group.add(cone);

    const [nx, nz] = next;
    const dx = nx - sx;
    const dz = nz - sz;
    const len = Math.hypot(dx, dz);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, len, 6), ropeMat);
    rope.position.set((sx + nx) / 2, 0.7, (sz + nz) / 2);
    rope.rotation.z = Math.PI / 2;
    rope.rotation.y = -Math.atan2(dz, dx);
    group.add(rope);
  }

  // 6. Treat Supply Depot on the field
  const depot = new THREE.Group();
  depot.position.set(-10.5, 0, 5.8);
  const woodMat = new THREE.MeshStandardMaterial({
    map: createWoodTexture('#9c6e41', '#6e4923', '#bd8e5e', 703),
    roughness: 0.88,
  });
  const sackMat = new THREE.MeshStandardMaterial({ color: '#c4ab83', roughness: 0.95 });

  const pallet = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.16, 2.4), woodMat);
  pallet.position.set(0, 0.08, 0);
  pallet.receiveShadow = true;
  pallet.castShadow = true;
  depot.add(pallet);

  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 6; i++) {
      const bone = new THREE.Mesh(
        treats.geometries.bone,
        row % 2 === 0 ? treats.materials.honeyOat : treats.materials.peanutCrust,
      );
      bone.position.set(-1.05 + i * 0.42, 0.24 + row * 0.18, (row % 2) * 0.2 - 0.35);
      bone.scale.set(0.36, 0.34, 0.36);
      bone.rotation.y = (i % 2 === 0 ? 0.1 : -0.1) + row * 0.15;
      bone.castShadow = true;
      depot.add(bone);
    }
  }

  const crateTreatMat = new THREE.MeshStandardMaterial({
    map: createCrateLabelTexture('TREATS', '#b07b42', '#351c06'),
    roughness: 0.85,
  });
  const crateCarobMat = new THREE.MeshStandardMaterial({
    map: createCrateLabelTexture('CAROB', '#855830', '#241205'),
    roughness: 0.85,
  });

  const crate1 = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.95, 1.05), crateTreatMat);
  crate1.position.set(-1.9, 0.475, 1.4);
  crate1.rotation.y = 0.28;
  crate1.castShadow = true;
  depot.add(crate1);

  const crate2 = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.9, 1.0), crateCarobMat);
  crate2.position.set(-0.4, 0.45, 1.8);
  crate2.rotation.y = -0.18;
  crate2.castShadow = true;
  depot.add(crate2);

  for (let s = 0; s < 3; s++) {
    const sack = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 0.78, 12), sackMat);
    sack.position.set(1.9 + (s % 2) * 0.65, 0.39, -0.55 + s * 0.82);
    sack.castShadow = true;
    depot.add(sack);

    const kibbleTop = new THREE.Mesh(treats.geometries.kibble, treats.materials.honeyOat);
    kibbleTop.position.set(sack.position.x, 0.76, sack.position.z);
    kibbleTop.scale.set(0.38, 0.28, 0.38);
    depot.add(kibbleTop);
  }

  // Foreman's Blueprint Table
  const table = new THREE.Group();
  table.position.set(4.5, 0, -2.5);
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 1.1), woodMat);
  top.position.y = 0.95;
  top.castShadow = true;
  table.add(top);
  const legCorners: [number, number][] = [
    [-0.68, -0.44],
    [0.68, -0.44],
    [-0.68, 0.44],
    [0.68, 0.44],
  ];
  for (const [lx, lz] of legCorners) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.95, 8), woodMat);
    leg.position.set(lx, 0.475, lz);
    leg.castShadow = true;
    table.add(leg);
  }
  const sheet = new THREE.Mesh(
    new THREE.PlaneGeometry(1.3, 0.88),
    new THREE.MeshStandardMaterial({ map: createBlueprintCanvasTexture(), roughness: 0.7 }),
  );
  sheet.rotation.x = -Math.PI / 2;
  sheet.position.y = 1.0;
  table.add(sheet);
  depot.add(table);
  group.add(depot);

  // 7. Front Pedestal Plaque ("TOLIK • GOODEST BOY • BUILT OF TREATS")
  const plaqueGroup = new THREE.Group();
  plaqueGroup.position.set(0, 0.78, 3.24);
  const plaqueFrame = new THREE.Mesh(
    new THREE.BoxGeometry(2.25, 0.86, 0.14),
    treats.materials.jerkyMahogany,
  );
  plaqueFrame.castShadow = true;
  const plaqueFace = new THREE.Mesh(
    new THREE.PlaneGeometry(2.05, 0.7),
    new THREE.MeshStandardMaterial({ map: createMonumentPlaqueTexture(), roughness: 0.4, metalness: 0.15 }),
  );
  plaqueFace.position.z = 0.075;
  plaqueGroup.add(plaqueFrame, plaqueFace);
  plaqueGroup.visible = false;
  group.add(plaqueGroup);

  // 8. Real-life Tolik inspecting the construction on the field
  const realTolik = createRealTolik(treats);
  realTolik.root.position.set(5.4, 0, 6.2);
  group.add(realTolik.root);

  const update = (elapsed: number, progress: number, cheerBoost: number): void => {
    for (let i = 0; i < grassData.length; i++) {
      const g = grassData[i];
      if (!g) continue;
      dummy.position.set(g.x, g.y, g.z);
      dummy.rotation.set(
        Math.sin(elapsed * 1.8 + g.phase + g.x * 0.25) * 0.14,
        g.rot,
        Math.cos(elapsed * 1.4 + g.phase + g.z * 0.25) * 0.1,
      );
      dummy.scale.set(g.s, g.s, g.s);
      dummy.updateMatrix();
      grassInst.setMatrixAt(i, dummy.matrix);
    }
    grassInst.instanceMatrix.needsUpdate = true;

    for (const c of clouds) {
      const span = 190;
      const offset = ((c.baseX + elapsed * c.speed + span / 2) % span) - span / 2;
      c.sprite.position.x = offset;
    }

    plaqueGroup.visible = progress >= 0.14;
    if (plaqueGroup.visible) {
      const pPop = THREE.MathUtils.clamp((progress - 0.14) / 0.04, 0, 1);
      plaqueGroup.scale.setScalar(0.5 + 0.5 * pPop);
    }

    const cycle = (elapsed * 0.18) % (Math.PI * 2);
    const orbitR = progress > 0.9 ? 6.6 : 7.6;
    const isPaused = Math.sin(elapsed * 0.45) > 0.35 || progress > 0.92;
    const angle = progress > 0.92 ? 0.55 + Math.sin(elapsed * 0.4) * 0.1 : cycle;
    const tx = Math.sin(angle) * orbitR;
    const tz = Math.cos(angle) * orbitR + 0.8;
    const ty = fieldHeight(tx, tz);

    const bounce =
      progress > 0.9 || cheerBoost > 0.05
        ? Math.abs(Math.sin(elapsed * 8.5)) * 0.18
        : isPaused
          ? 0
          : Math.abs(Math.sin(elapsed * 9)) * 0.035;

    realTolik.root.position.set(tx, ty + bounce, tz);
    const targetLookX = isPaused ? 0 : Math.sin(angle + 0.2) * orbitR;
    const targetLookZ = isPaused ? 0 : Math.cos(angle + 0.2) * orbitR + 0.8;
    realTolik.root.lookAt(targetLookX, ty + bounce, targetLookZ);

    const wagSpeed = progress > 0.88 || cheerBoost > 0 ? 15 : 8.5;
    realTolik.tailPivot.rotation.z = Math.sin(elapsed * wagSpeed) * 0.45;
    realTolik.headGroup.rotation.x = isPaused ? -0.22 : Math.sin(elapsed * 4) * 0.04;
    realTolik.headGroup.rotation.z = isPaused ? Math.sin(elapsed * 1.4) * 0.1 : 0;

    const stride = isPaused ? 0 : Math.sin(elapsed * 9) * 0.38;
    const [fl, fr, hl, hr] = realTolik.legs;
    if (fl) fl.rotation.x = stride;
    if (fr) fr.rotation.x = -stride;
    if (hl) hl.rotation.x = -stride;
    if (hr) hr.rotation.x = stride;
  };

  return {
    group,
    plaqueGroup,
    update,
    getTolikWorldPosition: () => realTolik.root.position.clone(),
  };
}
