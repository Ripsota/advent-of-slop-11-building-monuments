import * as THREE from 'three';
import type { TreatFlavor, TreatShape } from './treats';

export interface TreatBlock {
  id: number;
  position: [number, number, number];
  rotation: [number, number, number];
  scale: [number, number, number];
  shape: TreatShape;
  flavor: TreatFlavor;
  phase: 1 | 2 | 3 | 4;
  placeTime: number;
  layerY: number;
}

export interface MonumentBlueprint {
  blocks: TreatBlock[];
  countsByShape: Record<TreatShape, number>;
  countsByPhase: Record<1 | 2 | 3 | 4, number>;
  maxY: number;
}

function sdEllipsoid(p: THREE.Vector3, c: THREE.Vector3, r: THREE.Vector3): number {
  const qx = (p.x - c.x) / r.x;
  const qy = (p.y - c.y) / r.y;
  const qz = (p.z - c.z) / r.z;
  const k0 = Math.hypot(qx, qy, qz);
  if (k0 < 1e-6) return -Math.min(r.x, r.y, r.z);
  const k1 = Math.hypot(qx / r.x, qy / r.y, qz / r.z);
  return (k0 * (k0 - 1.0)) / Math.max(1e-6, k1);
}

function sdCapsule(
  p: THREE.Vector3,
  a: THREE.Vector3,
  b: THREE.Vector3,
  ra: number,
  rb: number,
): number {
  const ab = b.clone().sub(a);
  const ap = p.clone().sub(a);
  const lenSq = ab.lengthSq();
  const t = lenSq > 1e-6 ? THREE.MathUtils.clamp(ap.dot(ab) / lenSq, 0, 1) : 0;
  const closest = a.clone().addScaledVector(ab, t);
  const r = THREE.MathUtils.lerp(ra, rb, t);
  return p.distanceTo(closest) - r;
}

/**
 * Smooth minimum blends anatomical dog parts seamlessly like real sculpture.
 */
function smin(a: number, b: number, k = 0.18): number {
  const h = THREE.MathUtils.clamp(0.5 + (0.5 * (b - a)) / k, 0, 1);
  return THREE.MathUtils.lerp(b, a, h) - k * h * (1 - h);
}

interface SampleResult {
  dist: number;
  part: 'leg' | 'torso' | 'tail' | 'neck' | 'head' | 'snout' | 'earR' | 'earL';
}

function evaluateTolikSDF(p: THREE.Vector3): SampleResult {
  // Forelegs (sleek, straight, with extended paws)
  const dLegFL = Math.min(
    sdCapsule(p, new THREE.Vector3(0.76, 1.85, 1.28), new THREE.Vector3(0.76, 4.35, 1.22), 0.29, 0.36),
    sdEllipsoid(p, new THREE.Vector3(0.76, 1.76, 1.48), new THREE.Vector3(0.32, 0.22, 0.48)),
  );
  const dLegFR = Math.min(
    sdCapsule(p, new THREE.Vector3(-0.76, 1.85, 1.28), new THREE.Vector3(-0.76, 4.35, 1.22), 0.29, 0.36),
    sdEllipsoid(p, new THREE.Vector3(-0.76, 1.76, 1.48), new THREE.Vector3(0.32, 0.22, 0.48)),
  );

  // Hind legs (athletic hock angle + muscular upper thigh)
  const dLegHL = Math.min(
    sdCapsule(p, new THREE.Vector3(0.84, 1.85, -1.62), new THREE.Vector3(0.84, 3.05, -1.86), 0.27, 0.31),
    sdCapsule(p, new THREE.Vector3(0.84, 3.05, -1.86), new THREE.Vector3(0.82, 4.68, -1.18), 0.31, 0.56),
    sdEllipsoid(p, new THREE.Vector3(0.84, 1.76, -1.42), new THREE.Vector3(0.32, 0.22, 0.48)),
  );
  const dLegHR = Math.min(
    sdCapsule(p, new THREE.Vector3(-0.84, 1.85, -1.62), new THREE.Vector3(-0.84, 3.05, -1.86), 0.27, 0.31),
    sdCapsule(p, new THREE.Vector3(-0.84, 3.05, -1.86), new THREE.Vector3(-0.82, 4.68, -1.18), 0.31, 0.56),
    sdEllipsoid(p, new THREE.Vector3(-0.84, 1.76, -1.42), new THREE.Vector3(0.32, 0.22, 0.48)),
  );
  const dLegs = Math.min(dLegFL, dLegFR, dLegHL, dLegHR);

  // Torso: deep chest, ribcage, tucked waist, rump
  const dChest = sdEllipsoid(p, new THREE.Vector3(0, 4.65, 1.05), new THREE.Vector3(0.98, 1.06, 1.15));
  const dRibs = sdEllipsoid(p, new THREE.Vector3(0, 4.88, -0.1), new THREE.Vector3(0.96, 1.0, 1.32));
  const dRump = sdEllipsoid(p, new THREE.Vector3(0, 5.02, -1.32), new THREE.Vector3(0.92, 0.88, 1.1));
  const dTorso = smin(smin(dChest, dRibs, 0.24), dRump, 0.24);

  // Curved-upward tail (Photo 2) - fuller volume for dense treat overlap
  const dTail = Math.min(
    sdCapsule(p, new THREE.Vector3(0, 5.25, -2.08), new THREE.Vector3(0, 6.22, -2.86), 0.3, 0.25),
    sdCapsule(p, new THREE.Vector3(0, 6.22, -2.86), new THREE.Vector3(0, 7.62, -3.22), 0.25, 0.18),
  );

  // Proud Neck
  const dNeck = sdCapsule(
    p,
    new THREE.Vector3(0, 5.15, 1.15),
    new THREE.Vector3(0, 6.82, 1.72),
    0.76,
    0.6,
  );

  // Contoured Skull + Long Graceful Snout (Photo 3)
  const dSkull = sdEllipsoid(p, new THREE.Vector3(0, 7.18, 1.85), new THREE.Vector3(0.76, 0.72, 0.86));
  const dSnoutUpper = sdCapsule(
    p,
    new THREE.Vector3(0, 7.06, 2.25),
    new THREE.Vector3(0, 6.88, 3.62),
    0.5,
    0.29,
  );
  const dSnoutLower = sdCapsule(
    p,
    new THREE.Vector3(0, 6.72, 2.2),
    new THREE.Vector3(0, 6.66, 3.45),
    0.43,
    0.24,
  );
  const dSnout = smin(dSnoutUpper, dSnoutLower, 0.12);
  const dHead = smin(dSkull, dSnout, 0.16);

  // Signature Asymmetric Ears (Photo 3) - fuller sculptural ear volume
  // Right ear (x < 0): perked upright
  const dEarR = sdCapsule(
    p,
    new THREE.Vector3(-0.56, 7.65, 1.56),
    new THREE.Vector3(-0.74, 8.98, 1.66),
    0.38,
    0.18,
  );
  // Left ear (x > 0): half-flopped / folded outward & forward
  const dEarL = Math.min(
    sdCapsule(
      p,
      new THREE.Vector3(0.56, 7.65, 1.58),
      new THREE.Vector3(0.76, 8.15, 1.72),
      0.35,
      0.28,
    ),
    sdCapsule(
      p,
      new THREE.Vector3(0.76, 8.15, 1.72),
      new THREE.Vector3(1.16, 7.54, 2.16),
      0.28,
      0.18,
    ),
  );

  const candidates: [number, SampleResult['part']][] = [
    [dLegs, 'leg'],
    [dTorso, 'torso'],
    [dTail, 'tail'],
    [dNeck, 'neck'],
    [dSnout, 'snout'],
    [dHead, 'head'],
    [dEarR, 'earR'],
    [dEarL, 'earL'],
  ];

  let bestDist = Infinity;
  let bestPart: SampleResult['part'] = 'torso';
  for (const [d, part] of candidates) {
    if (d < bestDist) {
      bestDist = d;
      bestPart = part;
    }
  }

  // Smooth overall union distance for shell sampling
  const unionDist = smin(
    smin(smin(dLegs, dTorso, 0.2), smin(dNeck, dHead, 0.18), 0.18),
    Math.min(dTail, Math.min(dEarR, dEarL)),
    0.14,
  );

  return { dist: unionDist, part: bestPart };
}

/**
 * Builds a high-resolution, lifelike monument of Tolik crafted out of ~2,600+
 * individual sculpted dog treats stacked bottom-to-top across 4 construction phases.
 */
export function buildTolikBlueprint(): MonumentBlueprint {
  const raw: Omit<TreatBlock, 'id' | 'placeTime'>[] = [];

  let seed = 771234;
  const rand = (): number => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0xffffffff;
  };
  const jitter = (amp: number): number => (rand() - 0.5) * 2 * amp;

  const pushTreat = (
    x: number,
    y: number,
    z: number,
    shape: TreatShape,
    flavor: TreatFlavor,
    phase: 1 | 2 | 3 | 4,
    sx: number,
    sy: number,
    sz: number,
    ry = 0,
    rx = 0,
    rz = 0,
  ): void => {
    raw.push({
      position: [x, y, z],
      rotation: [rx, ry, rz],
      scale: [sx, sy, sz],
      shape,
      flavor,
      phase,
      layerY: y,
    });
  };

  // =========================================================================
  // PHASE 1: ARCHITECTURAL TREAT PLINTH (y = 0.14 .. 1.60m)
  // =========================================================================
  const plinthLayers: {
    y: number;
    hx: number;
    hz: number;
    step: number;
    edgeShape: TreatShape;
    edgeFlavor: TreatFlavor;
    coreFlavor: TreatFlavor;
  }[] = [
    { y: 0.16, hx: 2.8, hz: 3.6, step: 0.38, edgeShape: 'jerky', edgeFlavor: 'jerkyMahogany', coreFlavor: 'peanutCrust' },
    { y: 0.44, hx: 2.52, hz: 3.32, step: 0.36, edgeShape: 'bone', edgeFlavor: 'honeyOat', coreFlavor: 'peanutCrust' },
    { y: 0.72, hx: 2.42, hz: 3.22, step: 0.36, edgeShape: 'jerky', edgeFlavor: 'jerkyMahogany', coreFlavor: 'peanutCrust' },
    { y: 1.0, hx: 2.25, hz: 3.02, step: 0.34, edgeShape: 'bone', edgeFlavor: 'peanutCrust', coreFlavor: 'honeyOat' },
    { y: 1.28, hx: 2.08, hz: 2.84, step: 0.34, edgeShape: 'jerky', edgeFlavor: 'jerkyMahogany', coreFlavor: 'peanutCrust' },
    { y: 1.54, hx: 1.94, hz: 2.68, step: 0.32, edgeShape: 'bone', edgeFlavor: 'honeyOat', coreFlavor: 'peanutCrust' },
  ];

  for (const layer of plinthLayers) {
    for (let x = -layer.hx; x <= layer.hx + 0.01; x += layer.step) {
      for (let z = -layer.hz; z <= layer.hz + 0.01; z += layer.step) {
        // Chamfer corners cleanly
        if (Math.abs(x) > layer.hx - 0.25 && Math.abs(z) > layer.hz - 0.25) continue;
        const onRim =
          Math.abs(x) >= layer.hx - layer.step * 0.9 || Math.abs(z) >= layer.hz - layer.step * 0.9;
        // Top deck fills completely; lower decks only need perimeter & outer support ring
        const isTop = layer.y > 1.45;
        if (!isTop && !onRim && Math.abs(x) < layer.hx - layer.step * 2.1 && Math.abs(z) < layer.hz - layer.step * 2.1) {
          continue;
        }
        const shape: TreatShape = onRim ? layer.edgeShape : 'wafer';
        const flavor: TreatFlavor = onRim ? layer.edgeFlavor : layer.coreFlavor;
        const rotY = Math.abs(x) >= layer.hx - layer.step * 0.9 ? Math.PI / 2 : 0;
        pushTreat(
          x + jitter(0.015),
          layer.y,
          z + jitter(0.015),
          shape,
          flavor,
          1,
          layer.step * 0.98,
          0.32,
          layer.step * 0.98,
          rotY + jitter(0.06),
          jitter(0.03),
          jitter(0.03),
        );
      }
    }
  }

  // =========================================================================
  // PHASES 2-4: HIGH-RES SHELL SAMPLING OF TOLIK SCULPTURE
  // =========================================================================
  const S = 0.235; // Fine 23.5cm dog treats -> ~2,300 crisp individual treats!
  const pVec = new THREE.Vector3();

  for (let y = 1.65; y <= 9.25; y += S * 0.88) {
    // Staggered brick-like row offset every other layer for realistic masonry!
    const layerIdx = Math.round(y / (S * 0.88));
    const stagger = (layerIdx % 2) * (S * 0.5);

    for (let x = -1.65; x <= 1.65; x += S) {
      for (let z = -3.65; z <= 3.95; z += S) {
        const px = x + stagger;
        const pz = z + ((layerIdx % 3) - 1) * 0.04;
        pVec.set(px, y, pz);

        const { dist, part } = evaluateTolikSDF(pVec);
        // Surface shell band: only place treats on the visible sculptural skin
        if (dist > 0.04 || dist < -0.27) continue;

        // Determine construction phase by height/anatomy
        let phase: 2 | 3 | 4 = 3;
        if (y < 4.15) phase = 2;
        else if (y < 5.75 && part !== 'neck') phase = 3;
        else if (part === 'tail' && y < 7.8) phase = 3;
        else phase = 4;

        // Determine coat/treat flavor & shape faithfully from Tolik's 5 photos!
        let flavor: TreatFlavor = 'honeyOat';
        let shape: TreatShape = (layerIdx + Math.round(px * 4)) % 3 === 0 ? 'bone' : (Math.round(pz * 4) % 2 === 0 ? 'kibble' : 'wafer');

        if (part === 'leg') {
          if (y < 2.02) {
            flavor = 'frostedCream';
            shape = 'frosted';
          } else {
            flavor = 'honeyOat';
          }
        } else if (part === 'torso') {
          // Black saddle over Tolik's back & upper flanks (Photos 1, 2, 4)
          const saddleEdge = 4.68 + Math.max(0, pz - 0.15) * 0.72;
          if (y > saddleEdge && pz < 1.25) {
            flavor = 'carobDark';
            shape = (layerIdx + Math.round(pz * 3)) % 2 === 0 ? 'wafer' : 'kibble';
          } else {
            flavor = 'honeyOat';
          }
        } else if (part === 'tail') {
          // Curved tail: warm tan underside, dark carob top stripe & tip (Photo 2)
          flavor = pz < -2.85 || y > 7.1 ? 'carobDark' : 'honeyOat';
          shape = 'bone';
        } else if (part === 'neck') {
          // Sky-blue collar band (Photos 1 & 3)
          if (y >= 6.08 && y <= 6.46) {
            flavor = 'collarBlue';
            shape = 'collar';
          } else if (pz < 1.25) {
            flavor = 'carobDark';
          } else {
            flavor = 'honeyOat';
          }
        } else if (part === 'head') {
          const isCrown = y > 7.55 && Math.abs(px) < 0.42 && pz < 2.35;
          const isBackHead = pz < 1.35;
          const isCheekFrost = y < 7.02 && pz > 2.2;
          if (isCrown || isBackHead) flavor = 'carobDark';
          else if (isCheekFrost) {
            flavor = 'frostedCream';
            shape = 'frosted';
          } else flavor = 'honeyOat';
        } else if (part === 'snout') {
          // Frosted white senior muzzle & chin, tan upper bridge, dark nose tip!
          if (pz > 3.55 && y > 6.76) {
            flavor = 'carobDark';
            shape = 'kibble';
          } else if (y < 6.86 || Math.abs(px) > 0.22 || pz > 3.12) {
            flavor = 'frostedCream';
            shape = 'frosted';
          } else {
            flavor = 'honeyOat';
          }
        } else if (part === 'earR' || part === 'earL') {
          // Dark ear backs & tips, tan inner ear facing forward!
          flavor = pz > 1.72 && y < 8.4 ? 'honeyOat' : 'carobDark';
          shape = y > 8.4 ? 'bone' : 'wafer';
        }

        // Orient treats naturally along surface contours with gentle hand-stacked variance
        const ry =
          part === 'torso' || part === 'snout'
            ? (layerIdx % 2 === 0 ? Math.PI / 2 : 0) + jitter(0.28)
            : rand() * Math.PI;
        const treatScale = S * (1.02 + jitter(0.12));

        pushTreat(
          px + jitter(0.025),
          y + jitter(0.015),
          pz + jitter(0.025),
          shape,
          flavor,
          phase,
          treatScale * (shape === 'bone' ? 1.15 : 1.0),
          S * 0.94,
          treatScale,
          ry,
          jitter(0.12),
          jitter(0.12),
        );
      }
    }
  }

  // Hero sculpted details: Expressive Amber Eyes, Frosted Brow Flecks, Glossy Nose & Purple Bone Tag!
  // Amber eyes
  pushTreat(-0.52, 7.36, 2.58, 'kibble', 'amberEye', 4, 0.28, 0.26, 0.26, 0.2, 0, 0);
  pushTreat(0.52, 7.36, 2.58, 'kibble', 'amberEye', 4, 0.28, 0.26, 0.26, -0.2, 0, 0);
  // Frosted senior eyebrows
  pushTreat(-0.48, 7.6, 2.52, 'bone', 'frostedCream', 4, 0.3, 0.15, 0.18, 0.1, 0, 0.18);
  pushTreat(0.48, 7.6, 2.52, 'bone', 'frostedCream', 4, 0.3, 0.15, 0.18, -0.1, 0, -0.18);
  // Sculpted wet dark carob nose
  pushTreat(0, 6.92, 3.78, 'kibble', 'carobDark', 4, 0.36, 0.28, 0.32, 0, 0, 0);
  // Prominent Purple Bone Collar Tag on chest (Photo 1!)
  pushTreat(0, 5.76, 2.38, 'tag', 'tagPurple', 4, 0.58, 0.58, 0.38, 0, 0, 0.14);

  // Sort physically: Phase -> Y layer -> outside-to-inside
  raw.sort((a, b) => {
    if (a.phase !== b.phase) return a.phase - b.phase;
    const dy = Math.round(a.layerY * 5) - Math.round(b.layerY * 5);
    if (dy !== 0) return dy;
    return a.position[2] - b.position[2] || a.position[0] - b.position[0];
  });

  const phaseRanges: Record<1 | 2 | 3 | 4, [number, number]> = {
    1: [0.04, 0.24],
    2: [0.24, 0.42],
    3: [0.42, 0.66],
    4: [0.66, 0.88],
  };

  const countsByPhase: Record<1 | 2 | 3 | 4, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
  for (const b of raw) countsByPhase[b.phase]++;

  const seenInPhase: Record<1 | 2 | 3 | 4, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
  const countsByShape: Record<TreatShape, number> = {
    bone: 0,
    kibble: 0,
    wafer: 0,
    jerky: 0,
    frosted: 0,
    collar: 0,
    tag: 0,
  };

  let maxY = 0;
  const blocks: TreatBlock[] = raw.map((item, idx) => {
    const p = item.phase;
    const total = countsByPhase[p];
    const indexInPhase = seenInPhase[p]++;
    const [start, end] = phaseRanges[p];
    const t = total <= 1 ? start : start + ((indexInPhase + 0.5) / total) * (end - start);

    countsByShape[item.shape]++;
    if (item.layerY > maxY) maxY = item.layerY;

    return {
      ...item,
      id: idx,
      placeTime: t,
    };
  });

  return {
    blocks,
    countsByShape,
    countsByPhase,
    maxY,
  };
}
