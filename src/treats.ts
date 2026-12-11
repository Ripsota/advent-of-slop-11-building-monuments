import * as THREE from 'three';

export type TreatShape = 'bone' | 'kibble' | 'wafer' | 'jerky' | 'frosted' | 'collar' | 'tag';

export type TreatFlavor =
  | 'honeyOat'
  | 'carobDark'
  | 'frostedCream'
  | 'peanutCrust'
  | 'jerkyMahogany'
  | 'collarBlue'
  | 'tagPurple'
  | 'amberEye';

export interface TreatAssets {
  geometries: Record<TreatShape, THREE.BufferGeometry>;
  materials: Record<TreatFlavor, THREE.MeshStandardMaterial>;
  crumbMaterial: THREE.MeshStandardMaterial;
}

/**
 * Generates a high-detail 512x512 procedural texture simulating baked dog treats,
 * rolled oats, roasted carob crumbs, smoked jerky grain, or yogurt glaze.
 */
function createBiscuitTexture(
  baseHex: string,
  speckleDark: string,
  speckleLight: string,
  seed: number,
  options?: { glaze?: boolean; plankGrain?: boolean },
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Failed to create 2D context for treat texture');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  let s = seed >>> 0;
  const rand = (): number => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };

  if (options?.plankGrain) {
    for (let i = 0; i < 240; i++) {
      const y = rand() * size;
      const h = 1.5 + rand() * 5;
      ctx.fillStyle = rand() > 0.45 ? speckleDark : speckleLight;
      ctx.globalAlpha = 0.14 + rand() * 0.24;
      ctx.fillRect(0, y, size, h);
    }
    // Fine smoked pepper/seasoning flecks
    for (let i = 0; i < 650; i++) {
      ctx.fillStyle = speckleDark;
      ctx.globalAlpha = 0.25;
      ctx.beginPath();
      ctx.arc(rand() * size, rand() * size, 0.8 + rand() * 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Soft flour/dough mottling
    for (let i = 0; i < 140; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 14 + rand() * 34;
      ctx.fillStyle = rand() > 0.5 ? speckleLight : speckleDark;
      ctx.globalAlpha = options?.glaze ? 0.04 : 0.07;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Baked oat flakes & crunchy biscuit crumbs
    const count = options?.glaze ? 420 : 2200;
    for (let i = 0; i < count; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 0.9 + rand() * (options?.glaze ? 2.1 : 3.4);
      ctx.fillStyle = rand() > 0.44 ? speckleDark : speckleLight;
      ctx.globalAlpha = options?.glaze ? 0.1 + rand() * 0.14 : 0.2 + rand() * 0.36;
      ctx.beginPath();
      ctx.ellipse(x, y, r * (0.8 + rand() * 0.8), r * 0.7, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Toasted oven-baked edge darkening
  ctx.globalAlpha = options?.glaze ? 0.12 : 0.24;
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.2, size / 2, size / 2, size * 0.72);
  grad.addColorStop(0, 'rgba(255,245,230,0.06)');
  grad.addColorStop(1, 'rgba(26,14,6,0.48)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createCrumbBumpTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Failed to create 2D context for bump texture');

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  let s = 48151623;
  const rand = (): number => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };

  for (let i = 0; i < 4200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.8 + rand() * 3.0;
    const v = Math.floor(60 + rand() * 155);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Classic sculpted 3D dog-bone biscuit silhouette with plump beveled knuckles.
 */
function createBoneGeometry(length = 1.08, waist = 0.32, depth = 0.46): THREE.BufferGeometry {
  const halfL = length * 0.34;
  const knobR = waist * 0.88;
  const knobOffset = waist * 0.62;
  const shaftHalf = waist * 0.48;

  const shape = new THREE.Shape();
  shape.moveTo(-halfL * 0.65, shaftHalf);
  shape.lineTo(halfL * 0.65, shaftHalf);
  shape.bezierCurveTo(
    halfL * 0.85,
    shaftHalf,
    halfL - knobR * 0.35,
    knobOffset + knobR,
    halfL + knobR * 0.3,
    knobOffset + knobR * 0.65,
  );
  shape.bezierCurveTo(
    halfL + knobR * 1.1,
    knobOffset + knobR * 0.25,
    halfL + knobR * 1.05,
    knobOffset - knobR * 0.55,
    halfL + knobR * 0.55,
    0,
  );
  shape.bezierCurveTo(
    halfL + knobR * 1.05,
    -knobOffset + knobR * 0.55,
    halfL + knobR * 1.1,
    -knobOffset - knobR * 0.25,
    halfL + knobR * 0.3,
    -knobOffset - knobR * 0.65,
  );
  shape.bezierCurveTo(
    halfL - knobR * 0.35,
    -knobOffset - knobR,
    halfL * 0.85,
    -shaftHalf,
    halfL * 0.65,
    -shaftHalf,
  );
  shape.lineTo(-halfL * 0.65, -shaftHalf);
  shape.bezierCurveTo(
    -halfL * 0.85,
    -shaftHalf,
    -halfL + knobR * 0.35,
    -knobOffset - knobR,
    -halfL - knobR * 0.3,
    -knobOffset - knobR * 0.65,
  );
  shape.bezierCurveTo(
    -halfL - knobR * 1.1,
    -knobOffset - knobR * 0.25,
    -halfL - knobR * 1.05,
    -knobOffset + knobR * 0.55,
    -halfL - knobR * 0.55,
    0,
  );
  shape.bezierCurveTo(
    -halfL - knobR * 1.05,
    knobOffset - knobR * 0.55,
    -halfL - knobR * 1.1,
    knobOffset + knobR * 0.25,
    -halfL - knobR * 0.3,
    knobOffset + knobR * 0.65,
  );
  shape.bezierCurveTo(
    -halfL + knobR * 0.35,
    knobOffset + knobR,
    -halfL * 0.85,
    shaftHalf,
    -halfL * 0.65,
    shaftHalf,
  );

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: depth * 0.72,
    bevelEnabled: true,
    bevelThickness: depth * 0.14,
    bevelSize: 0.055,
    bevelSegments: 3,
    curveSegments: 10,
  });
  geo.center();
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Organic pillow-shaped crunchy kibble nugget (not a sharp cube).
 */
function createOrganicKibbleGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.54, 14, 10);
  const pos = geo.attributes.position;
  if (pos) {
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      // Slight rounded pillow flattening + natural kibble asymmetry
      const puff = 1 + 0.06 * Math.sin(x * 7 + y * 5) * Math.cos(z * 6);
      pos.setXYZ(i, x * 1.05 * puff, y * 0.84 * puff, z * 1.05 * puff);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Beveled oval/biscuit wafer treat.
 */
function createOvalWaferGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(0.49, 0.52, 0.54, 14, 2);
  const pos = geo.attributes.position;
  if (pos) {
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const bevel = Math.abs(y) > 0.2 ? 0.9 : 1.03;
      pos.setXYZ(i, x * bevel * 1.12, y, z * bevel * 0.94);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

function createJerkyPlankGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const hw = 0.52;
  const hd = 0.44;
  const r = 0.08;
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.48,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  geo.center();
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export function createTreatAssets(): TreatAssets {
  const bump = createCrumbBumpTexture();

  const geometries: Record<TreatShape, THREE.BufferGeometry> = {
    bone: createBoneGeometry(1.12, 0.42, 0.48),
    kibble: createOrganicKibbleGeometry(),
    wafer: createOvalWaferGeometry(),
    jerky: createJerkyPlankGeometry(),
    frosted: createOrganicKibbleGeometry(),
    collar: new THREE.CylinderGeometry(0.48, 0.5, 0.88, 16),
    tag: createBoneGeometry(1.18, 0.48, 0.36),
  };
  geometries.tag.rotateX(Math.PI / 2);

  const makeMat = (
    baseHex: string,
    dark: string,
    light: string,
    seed: number,
    roughness: number,
    opts?: { glaze?: boolean; plankGrain?: boolean },
  ): THREE.MeshStandardMaterial => {
    const map = createBiscuitTexture(baseHex, dark, light, seed, opts);
    return new THREE.MeshStandardMaterial({
      map,
      bumpMap: bump,
      bumpScale: opts?.glaze ? 0.015 : 0.06,
      roughness,
      metalness: opts?.glaze ? 0.05 : 0.01,
      envMapIntensity: opts?.glaze ? 0.45 : 0.18,
    });
  };

  const materials: Record<TreatFlavor, THREE.MeshStandardMaterial> = {
    honeyOat: makeMat('#bd7732', '#753c0e', '#dfaa68', 101, 0.86),
    carobDark: makeMat('#211915', '#0d0907', '#3b2c23', 202, 0.82),
    frostedCream: makeMat('#e9dec9', '#bfa98a', '#fbf7ee', 303, 0.46, { glaze: true }),
    peanutCrust: makeMat('#a36129', '#61300d', '#cc9155', 404, 0.9),
    jerkyMahogany: makeMat('#5e2614', '#331006', '#8a3e24', 505, 0.76, { plankGrain: true }),
    collarBlue: makeMat('#3a84b5', '#1d4d70', '#7bb8de', 606, 0.36, { glaze: true }),
    tagPurple: makeMat('#6e53ad', '#3e2b6e', '#a38ed9', 707, 0.3, { glaze: true }),
    amberEye: makeMat('#7d390b', '#2b1002', '#cf7d24', 808, 0.12, { glaze: true }),
  };

  const crumbMaterial = new THREE.MeshStandardMaterial({
    color: '#dfa862',
    roughness: 0.92,
  });

  return { geometries, materials, crumbMaterial };
}
