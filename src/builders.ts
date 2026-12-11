import * as THREE from 'three';
import type { TreatBlock } from './tolikBlueprint';
import type { TreatAssets } from './treats';
import { fieldHeight } from './field';

interface HumanRig {
  root: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  carriedTreat?: THREE.Mesh;
  wheelbarrow?: THREE.Group;
}

interface CarrierAgent {
  rig: HumanRig;
  phaseOffset: number;
  speed: number;
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  hasWheelbarrow: boolean;
}

interface MasonAgent {
  rig: HumanRig;
  side: 'left' | 'right' | 'back';
  slotOffset: number;
  speed: number;
  phaseOffset: number;
}

interface CrumbParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

export interface ConstructionCrew {
  group: THREE.Group;
  spawnCrumbBurst: (pos: THREE.Vector3, count?: number) => void;
  update: (
    elapsed: number,
    dt: number,
    progress: number,
    activeBlock: TreatBlock | null,
    cheerBoost: number,
  ) => void;
}

const SKIN_TONES = ['#f0bfa0', '#d7986a', '#b07248', '#784729', '#f2ccb0', '#c48658'];
const HAT_COLORS = ['#f0be1c', '#e86a1f', '#f4f4ef', '#2b7bb8'];
const VEST_COLORS = ['#f77014', '#cde01b', '#f28b1d'];
const PANT_COLORS = ['#2a4563', '#384350', '#544535', '#243547'];

/**
 * Builds an organically proportioned human builder using sculpted capsules, spheres,
 * tapered limbs, reflective safety vest, and brimmed hard hat.
 */
function createHumanRig(
  index: number,
  treats: TreatAssets,
  options: { carryTreat?: boolean; wheelbarrow?: boolean; clipboard?: boolean },
): HumanRig {
  const root = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({
    color: SKIN_TONES[index % SKIN_TONES.length],
    roughness: 0.68,
  });
  const hatMat = new THREE.MeshStandardMaterial({
    color: HAT_COLORS[index % HAT_COLORS.length],
    roughness: 0.28,
    metalness: 0.08,
  });
  const vestMat = new THREE.MeshStandardMaterial({
    color: VEST_COLORS[index % VEST_COLORS.length],
    roughness: 0.62,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: index % 2 === 0 ? '#36587d' : '#466444',
    roughness: 0.78,
  });
  const pantMat = new THREE.MeshStandardMaterial({
    color: PANT_COLORS[index % PANT_COLORS.length],
    roughness: 0.85,
  });
  const bootMat = new THREE.MeshStandardMaterial({ color: '#2b1c14', roughness: 0.82 });
  const darkFeatureMat = new THREE.MeshStandardMaterial({ color: '#2b1c16', roughness: 0.5 });

  // Pelvis
  const pelvis = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.14, 6, 10), pantMat);
  pelvis.rotation.z = Math.PI / 2;
  pelvis.position.y = 0.76;
  pelvis.castShadow = true;
  root.add(pelvis);

  // Articulated realistic legs (tapered thigh/calf + rounded boot)
  const makeLeg = (x: number): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.76, 0);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.48, 6, 10), pantMat);
    leg.position.y = -0.32;
    leg.castShadow = true;
    const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.1, 6, 8), bootMat);
    boot.rotation.x = Math.PI / 2;
    boot.position.set(0, -0.68, 0.04);
    boot.castShadow = true;
    pivot.add(leg, boot);
    return pivot;
  };
  const leftLeg = makeLeg(-0.105);
  const rightLeg = makeLeg(0.105);
  root.add(leftLeg, rightLeg);

  // Contoured torso + safety vest
  const torso = new THREE.Group();
  torso.position.set(0, 0.78, 0);

  const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.165, 0.34, 8, 12), vestMat);
  chest.position.y = 0.28;
  chest.scale.set(1.12, 1.0, 0.72);
  chest.castShadow = true;
  torso.add(chest);

  const stripeMat = new THREE.MeshStandardMaterial({
    color: '#eef5d8',
    emissive: '#3b451c',
    emissiveIntensity: 0.16,
    roughness: 0.3,
  });
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.055, 14), stripeMat);
  stripe.position.y = 0.24;
  stripe.scale.set(1.12, 1.0, 0.74);
  torso.add(stripe);

  // Neck + Sculpted Head + Face + Hard Hat
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.12, 10), skinMat);
  neck.position.y = 0.56;
  torso.add(neck);

  const head = new THREE.Group();
  head.position.set(0, 0.67, 0.01);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 12), skinMat);
  skull.scale.set(0.92, 1.08, 0.98);
  skull.position.y = 0.06;
  skull.castShadow = true;
  head.add(skull);

  // Subtle nose & eyes
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), skinMat);
  nose.position.set(0, 0.055, 0.122);
  head.add(nose);
  for (const ex of [-0.04, 0.04]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.013, 6, 6), darkFeatureMat);
    eye.position.set(ex, 0.085, 0.11);
    head.add(eye);
  }

  // Realistic safety hard hat with front visor brim & ridge crest
  const hatDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.135, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hatMat,
  );
  hatDome.position.y = 0.11;
  hatDome.castShadow = true;
  const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.16, 0.022, 16), hatMat);
  hatBrim.position.set(0, 0.115, 0.025);
  const hatRidge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.18), hatMat);
  hatRidge.position.set(0, 0.245, 0);
  head.add(hatDome, hatBrim, hatRidge);
  torso.add(head);

  // Smooth rounded shoulder + arm + hand
  const makeArm = (x: number): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.51, 0);
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), shirtMat);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.36, 6, 10), shirtMat);
    arm.position.y = -0.22;
    arm.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), skinMat);
    hand.position.y = -0.45;
    pivot.add(shoulder, arm, hand);
    return pivot;
  };
  const leftArm = makeArm(-0.24);
  const rightArm = makeArm(0.24);
  torso.add(leftArm, rightArm);

  let carriedTreat: THREE.Mesh | undefined;
  if (options.carryTreat) {
    carriedTreat = new THREE.Mesh(
      index % 2 === 0 ? treats.geometries.bone : treats.geometries.kibble,
      index % 3 === 0 ? treats.materials.carobDark : treats.materials.honeyOat,
    );
    carriedTreat.scale.set(0.32, 0.28, 0.32);
    carriedTreat.position.set(0, 0.44, 0.35);
    carriedTreat.castShadow = true;
    torso.add(carriedTreat);
  }

  let wheelbarrow: THREE.Group | undefined;
  if (options.wheelbarrow) {
    wheelbarrow = new THREE.Group();
    wheelbarrow.position.set(0, 0.32, 0.7);

    const metalMat = new THREE.MeshStandardMaterial({ color: '#46525c', roughness: 0.48, metalness: 0.45 });
    const woodMat = new THREE.MeshStandardMaterial({ color: '#8f6036', roughness: 0.85 });
    const tireMat = new THREE.MeshStandardMaterial({ color: '#222222', roughness: 0.88 });

    // Tapered steel wheelbarrow pan
    const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.22, 0.28, 12), metalMat);
    tray.scale.set(0.92, 1, 1.25);
    tray.position.set(0, 0.14, 0.16);
    tray.castShadow = true;
    wheelbarrow.add(tray);

    for (let i = 0; i < 5; i++) {
      const b = new THREE.Mesh(
        i % 2 === 0 ? treats.geometries.bone : treats.geometries.kibble,
        i === 1 ? treats.materials.carobDark : treats.materials.honeyOat,
      );
      b.scale.set(0.24, 0.22, 0.24);
      b.position.set(((i % 3) - 1) * 0.11, 0.29 + Math.floor(i / 3) * 0.09, 0.12 + (i % 2) * 0.12);
      b.rotation.y = i * 0.7;
      b.castShadow = true;
      wheelbarrow.add(b);
    }

    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.045, 8, 16), tireMat);
    wheel.rotation.y = Math.PI / 2;
    wheel.position.set(0, -0.13, 0.54);
    wheel.castShadow = true;
    wheelbarrow.add(wheel);

    for (const sx of [-0.21, 0.21]) {
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.95, 6), woodMat);
      handle.rotation.x = Math.PI / 2;
      handle.position.set(sx, 0.12, -0.08);
      wheelbarrow.add(handle);
    }
    root.add(wheelbarrow);
  }

  if (options.clipboard) {
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.28, 0.025),
      new THREE.MeshStandardMaterial({ color: '#b58450', roughness: 0.78 }),
    );
    board.position.set(0, -0.42, 0.12);
    board.rotation.x = -0.9;
    rightArm.add(board);
  }

  root.add(torso);
  return { root, torso, head, leftArm, rightArm, leftLeg, rightLeg, carriedTreat, wheelbarrow };
}

export function createConstructionCrew(treats: TreatAssets): ConstructionCrew {
  const group = new THREE.Group();

  // =========================================================================
  // 1. REALISTIC GALVANIZED STEEL-PIPE & TIMBER SCAFFOLDING
  // =========================================================================
  const scaffoldGroup = new THREE.Group();
  const pipeMat = new THREE.MeshStandardMaterial({ color: '#8f98a0', roughness: 0.38, metalness: 0.62 });
  const plankMat = new THREE.MeshStandardMaterial({ color: '#b88952', roughness: 0.86 });

  const tierHeights = [1.9, 4.1, 6.3, 8.2] as const;
  const tierThresholds = [0.16, 0.34, 0.56, 0.7] as const;
  const tierGroups: THREE.Group[] = [];

  const baySpecs: { cx: number; cz: number; w: number; d: number }[] = [
    { cx: -3.25, cz: 0.2, w: 1.25, d: 7.4 },
    { cx: 3.25, cz: 0.2, w: 1.25, d: 7.4 },
    { cx: 0, cz: -4.25, w: 7.6, d: 1.25 },
  ];

  for (let t = 0; t < tierHeights.length; t++) {
    const tg = new THREE.Group();
    const yTop = tierHeights[t] ?? 1.9;
    const yPrev = t === 0 ? 0 : (tierHeights[t - 1] ?? 0);
    const segH = yTop - yPrev;

    for (const bay of baySpecs) {
      const px0 = bay.cx - bay.w / 2;
      const px1 = bay.cx + bay.w / 2;
      const pz0 = bay.cz - bay.d / 2;
      const pz1 = bay.cz + bay.d / 2;

      for (const px of [px0, px1]) {
        for (const pz of [pz0, pz1]) {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.045, segH + 0.35, 8), pipeMat);
          pole.position.set(px, yPrev + segH / 2, pz);
          pole.castShadow = true;
          tg.add(pole);
        }
      }

      // Plank walkway + toeboard
      const deck = new THREE.Mesh(new THREE.BoxGeometry(bay.w + 0.06, 0.08, bay.d + 0.06), plankMat);
      deck.position.set(bay.cx, yTop, bay.cz);
      deck.castShadow = true;
      deck.receiveShadow = true;
      tg.add(deck);

      // Guardrail + midrail
      const railOutX = bay.cx < -1 ? px0 : bay.cx > 1 ? px1 : bay.cx;
      const railOutZ = bay.cz < -1 ? pz0 : bay.cz;
      for (const rh of [0.48, 0.92]) {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(bay.w > bay.d ? bay.w : 0.045, 0.045, bay.d > bay.w ? bay.d : 0.045),
          pipeMat,
        );
        rail.position.set(railOutX, yTop + rh, railOutZ);
        tg.add(rail);
      }

      // Diagonal cross brace for structural realism
      const braceSpan = Math.max(bay.w, bay.d) * 0.48;
      const braceLen = Math.hypot(braceSpan, segH);
      const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, braceLen, 6), pipeMat);
      brace.position.set(railOutX, yPrev + segH / 2, railOutZ);
      if (bay.d > bay.w) {
        brace.rotation.x = Math.atan2(braceSpan, segH);
      } else {
        brace.rotation.z = Math.atan2(braceSpan, segH);
      }
      tg.add(brace);

      if (bay.cx !== 0) {
        const ladderX = bay.cx < 0 ? px0 - 0.14 : px1 + 0.14;
        for (const lz of [-0.21, 0.21]) {
          const sideRail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, segH + 0.45, 6), pipeMat);
          sideRail.position.set(ladderX, yPrev + segH / 2, bay.cz + 2.2 + lz);
          tg.add(sideRail);
        }
        const rungs = Math.max(3, Math.floor(segH / 0.4));
        for (let r = 0; r < rungs; r++) {
          const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 6), pipeMat);
          rung.rotation.x = Math.PI / 2;
          rung.position.set(ladderX, yPrev + 0.34 + r * 0.4, bay.cz + 2.2);
          tg.add(rung);
        }
      }
    }

    scaffoldGroup.add(tg);
    tierGroups.push(tg);
  }
  group.add(scaffoldGroup);

  // =========================================================================
  // 2. REALISTIC LATTICE TOWER CRANE WITH STAYS, CABIN & SLING
  // =========================================================================
  const craneRoot = new THREE.Group();
  craneRoot.position.set(6.5, 0, -2.3);
  const craneSteelMat = new THREE.MeshStandardMaterial({ color: '#c48324', roughness: 0.45, metalness: 0.35 });
  const craneDarkMat = new THREE.MeshStandardMaterial({ color: '#394047', roughness: 0.5, metalness: 0.5 });

  const craneBase = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.4, 2.3), craneDarkMat);
  craneBase.position.y = 0.2;
  craneBase.castShadow = true;
  craneRoot.add(craneBase);

  const mastCorners: [number, number][] = [
    [-0.44, -0.44],
    [0.44, -0.44],
    [-0.44, 0.44],
    [0.44, 0.44],
  ];
  for (const [mx, mz] of mastCorners) {
    const mastPost = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 11.4, 8), craneSteelMat);
    mastPost.position.set(mx, 5.7, mz);
    mastPost.castShadow = true;
    craneRoot.add(mastPost);
  }
  for (let cy = 1.2; cy <= 10.6; cy += 1.45) {
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.07, 0.98), craneSteelMat);
    collar.position.y = cy;
    craneRoot.add(collar);
  }

  const craneJibPivot = new THREE.Group();
  craneJibPivot.position.y = 11.35;

  // Operator cabin
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.15, 1.15), craneSteelMat);
  cab.position.set(0.75, -0.35, 0.4);
  cab.castShadow = true;
  craneJibPivot.add(cab);

  const boom = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.32, 9.6), craneSteelMat);
  boom.position.set(0, 0.2, 2.5);
  boom.castShadow = true;
  craneJibPivot.add(boom);

  const kingPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 2.2, 8), craneSteelMat);
  kingPost.position.set(0, 1.2, 0);
  craneJibPivot.add(kingPost);

  // Diagonal tension stays from apex to boom tip & counterweight
  const stayFront = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 6.9, 6), craneDarkMat);
  stayFront.rotation.x = 1.26;
  stayFront.position.set(0, 1.22, 3.25);
  const stayBack = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.85, 6), craneDarkMat);
  stayBack.rotation.x = -0.84;
  stayBack.position.set(0, 1.22, -1.05);
  craneJibPivot.add(stayFront, stayBack);

  const counterBox = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.85, 1.15), craneDarkMat);
  counterBox.position.set(0, 0.1, -1.9);
  counterBox.castShadow = true;
  craneJibPivot.add(counterBox);

  const cableMat = new THREE.MeshStandardMaterial({ color: '#2b3036', roughness: 0.4, metalness: 0.7 });
  const trolley = new THREE.Group();
  trolley.position.set(0, 0, 5.8);

  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 6), cableMat);
  cable.position.y = -0.5;
  trolley.add(cable);

  const hookGroup = new THREE.Group();
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.03, 8, 12, Math.PI * 1.4), cableMat);
  hookGroup.add(hook);

  // Wooden pallet sling carrying a cluster of real-sized dog treats
  const slingBoard = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.07, 0.75), plankMat);
  slingBoard.position.y = -0.45;
  hookGroup.add(slingBoard);
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(treats.geometries.bone, treats.materials.honeyOat);
    b.scale.set(0.32, 0.28, 0.32);
    b.position.set((i - 1) * 0.2, -0.34, 0);
    b.castShadow = true;
    hookGroup.add(b);
  }

  trolley.add(hookGroup);
  craneJibPivot.add(trolley);
  craneRoot.add(craneJibPivot);
  group.add(craneRoot);

  // =========================================================================
  // 3. ARTICULATED HUMAN CREW (14 WORKERS)
  // =========================================================================
  const carriers: CarrierAgent[] = [];
  const depotPos = new THREE.Vector3(-9.8, 0, 5.6);
  const stagingTargets = [
    new THREE.Vector3(-3.8, 0, 2.6),
    new THREE.Vector3(-3.9, 0, -1.8),
    new THREE.Vector3(-2.6, 0, 4.1),
    new THREE.Vector3(2.8, 0, 3.8),
    new THREE.Vector3(4.1, 0, -0.5),
    new THREE.Vector3(0.4, 0, -4.8),
  ];

  for (let i = 0; i < 6; i++) {
    const hasWheelbarrow = i % 2 === 0;
    const endPos = stagingTargets[i];
    if (!endPos) continue;
    const rig = createHumanRig(i, treats, {
      carryTreat: !hasWheelbarrow,
      wheelbarrow: hasWheelbarrow,
    });
    group.add(rig.root);
    carriers.push({
      rig,
      phaseOffset: i / 6,
      speed: 0.13 + (i % 3) * 0.025,
      startPos: depotPos.clone().add(new THREE.Vector3((i % 2) * 0.9, 0, (i - 2) * 0.45)),
      endPos,
      hasWheelbarrow,
    });
  }

  const masons: MasonAgent[] = [];
  const masonSides: ('left' | 'right' | 'back')[] = ['left', 'left', 'right', 'right', 'back', 'back'];
  for (let i = 0; i < 6; i++) {
    const side = masonSides[i] ?? 'left';
    const rig = createHumanRig(i + 6, treats, { carryTreat: true });
    group.add(rig.root);
    masons.push({
      rig,
      side,
      slotOffset: i % 2 === 0 ? -1.4 : 1.4,
      speed: 0.85 + (i % 3) * 0.18,
      phaseOffset: i * 1.15,
    });
  }

  const operator = createHumanRig(12, treats, {});
  operator.root.position.set(5.1, 0, -1.7);
  operator.root.rotation.y = 0.7;
  group.add(operator.root);

  const foreman = createHumanRig(13, treats, { clipboard: true });
  foreman.root.position.set(-5.6, 0, 4.4);
  foreman.root.rotation.y = 2.1;
  group.add(foreman.root);

  // =========================================================================
  // 4. CRUMB DUST PARTICLE POOL
  // =========================================================================
  const particles: CrumbParticle[] = [];
  const crumbGeo = new THREE.DodecahedronGeometry(0.06, 0);

  const spawnCrumbBurst = (pos: THREE.Vector3, count = 6): void => {
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(crumbGeo, treats.crumbMaterial);
      mesh.position.copy(pos).add(
        new THREE.Vector3((Math.random() - 0.5) * 0.3, 0.08, (Math.random() - 0.5) * 0.3),
      );
      group.add(mesh);
      particles.push({
        mesh,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 2.2,
          1.3 + Math.random() * 2.0,
          (Math.random() - 0.5) * 2.2,
        ),
        life: 0,
        maxLife: 0.5 + Math.random() * 0.35,
      });
    }
  };

  const animateWalk = (rig: HumanRig, t: number, speedMult: number, armsLoaded: boolean): void => {
    const stride = Math.sin(t * speedMult) * 0.54;
    rig.leftLeg.rotation.x = stride;
    rig.rightLeg.rotation.x = -stride;
    if (armsLoaded) {
      rig.leftArm.rotation.x = -1.15;
      rig.rightArm.rotation.x = -1.15;
    } else {
      rig.leftArm.rotation.x = -stride * 0.65;
      rig.rightArm.rotation.x = stride * 0.65;
    }
    rig.torso.position.y = 0.78 + Math.abs(Math.sin(t * speedMult)) * 0.035;
  };

  const update = (
    elapsed: number,
    dt: number,
    progress: number,
    activeBlock: TreatBlock | null,
    cheerBoost: number,
  ): void => {
    const isUnveiling = progress >= 0.88;
    const dismantleFactor = isUnveiling ? THREE.MathUtils.clamp((progress - 0.88) / 0.08, 0, 1) : 0;

    for (let t = 0; t < tierGroups.length; t++) {
      const tg = tierGroups[t];
      const thresh = tierThresholds[t];
      if (!tg || thresh === undefined) continue;
      if (progress < thresh - 0.04 || dismantleFactor >= 0.99) {
        tg.visible = false;
      } else {
        tg.visible = true;
        const rise = THREE.MathUtils.clamp((progress - (thresh - 0.04)) / 0.06, 0, 1);
        const scaleY = rise * (1 - dismantleFactor);
        tg.scale.set(1, Math.max(0.01, scaleY), 1);
      }
    }

    const craneActive = progress > 0.12 && progress < 0.9;
    const craneSwing = craneActive ? Math.sin(elapsed * 0.65) * 0.75 + 2.45 : 3.2;
    craneJibPivot.rotation.y = THREE.MathUtils.lerp(craneJibPivot.rotation.y, craneSwing, Math.min(1, dt * 4));
    const targetDrop = craneActive ? 2.4 + Math.sin(elapsed * 1.3) * 1.3 : 1.6;
    cable.scale.y = targetDrop;
    cable.position.y = -targetDrop / 2;
    hookGroup.position.y = -targetDrop;

    // Ground carriers (in unveiling phase, flank left & right clearly above bottom HUD!)
    for (let idx = 0; idx < carriers.length; idx++) {
      const c = carriers[idx];
      if (!c) continue;
      if (isUnveiling) {
        const sideSign = idx < 3 ? -1 : 1;
        const slot = idx % 3;
        const cheerX = sideSign * (3.7 + slot * 0.85);
        const cheerZ = 1.8 + slot * 0.95;
        c.rig.root.position.lerp(new THREE.Vector3(cheerX, fieldHeight(cheerX, cheerZ), cheerZ), Math.min(1, dt * 2.5));
        c.rig.root.lookAt(0, 3.0, 0);
        if (c.rig.carriedTreat) c.rig.carriedTreat.visible = false;
        if (c.rig.wheelbarrow) c.rig.wheelbarrow.visible = false;
        const wave = Math.sin(elapsed * 7 + idx) * 0.45;
        c.rig.leftArm.rotation.x = -2.6 + wave;
        c.rig.rightArm.rotation.x = -2.6 - wave;
        c.rig.leftLeg.rotation.x = 0;
        c.rig.rightLeg.rotation.x = 0;
        c.rig.torso.position.y = 0.78 + Math.abs(Math.sin(elapsed * 5 + idx)) * 0.12;
      } else {
        if (c.rig.wheelbarrow) c.rig.wheelbarrow.visible = true;
        const cycle = (elapsed * c.speed + c.phaseOffset) % 1;
        const outbound = cycle < 0.5;
        const u = outbound ? cycle * 2 : (1 - cycle) * 2;
        const pos = new THREE.Vector3().lerpVectors(c.startPos, c.endPos, u);
        pos.y = fieldHeight(pos.x, pos.z);
        c.rig.root.position.copy(pos);
        const lookTarget = outbound ? c.endPos : c.startPos;
        c.rig.root.lookAt(lookTarget.x, pos.y, lookTarget.z);
        if (c.rig.carriedTreat) c.rig.carriedTreat.visible = outbound;
        animateWalk(c.rig, elapsed + c.phaseOffset * 10, 9.5, outbound || c.hasWheelbarrow);
      }
    }

    const activeTierIdx =
      progress >= tierThresholds[3]
        ? 3
        : progress >= tierThresholds[2]
          ? 2
          : progress >= tierThresholds[1]
            ? 1
            : progress >= tierThresholds[0]
              ? 0
              : -1;

    const currentY =
      activeTierIdx === 0
        ? tierHeights[0]
        : activeTierIdx === 1
          ? tierHeights[1]
          : activeTierIdx === 2
            ? tierHeights[2]
            : activeTierIdx === 3
              ? tierHeights[3]
              : 0;

    for (let i = 0; i < masons.length; i++) {
      const m = masons[i];
      if (!m) continue;
      if (isUnveiling) {
        const sideSign = i < 3 ? -1 : 1;
        const slot = i % 3;
        const cx = sideSign * (4.1 + slot * 0.85);
        const cz = -1.2 + slot * 1.1;
        m.rig.root.position.lerp(new THREE.Vector3(cx, fieldHeight(cx, cz), cz), Math.min(1, dt * 2.4));
        m.rig.root.lookAt(0, 3.0, 0);
        if (m.rig.carriedTreat) m.rig.carriedTreat.visible = false;
        const wave = Math.sin(elapsed * 7.5 + i * 0.9) * 0.5;
        m.rig.leftArm.rotation.x = -2.65 + wave;
        m.rig.rightArm.rotation.x = -2.65 - wave;
        m.rig.leftLeg.rotation.x = 0;
        m.rig.rightLeg.rotation.x = 0;
        m.rig.torso.position.y = 0.78 + Math.abs(Math.sin(elapsed * 5.2 + i)) * 0.14;
      } else {
        const patrol = Math.sin(elapsed * m.speed + m.phaseOffset) * 1.8;
        let mx = 0;
        let mz = 0;
        let lookX = 0;
        let lookZ = 0;

        if (m.side === 'left') {
          mx = activeTierIdx >= 0 ? -3.15 : -3.5;
          mz = m.slotOffset + patrol * 0.7;
          lookX = activeBlock ? activeBlock.position[0] : 0;
          lookZ = mz;
        } else if (m.side === 'right') {
          mx = activeTierIdx >= 0 ? 3.15 : 3.5;
          mz = m.slotOffset - patrol * 0.7;
          lookX = activeBlock ? activeBlock.position[0] : 0;
          lookZ = mz;
        } else {
          mx = m.slotOffset + patrol * 0.8;
          mz = activeTierIdx >= 0 ? -4.15 : -4.4;
          lookX = mx;
          lookZ = activeBlock ? activeBlock.position[2] : 0;
        }

        const my = activeTierIdx >= 0 ? currentY + 0.05 : fieldHeight(mx, mz);
        m.rig.root.position.set(mx, my, mz);
        m.rig.root.lookAt(lookX, my, lookZ);

        const workCycle = Math.sin(elapsed * 4.2 + m.phaseOffset);
        if (m.rig.carriedTreat) {
          m.rig.carriedTreat.visible = workCycle > 0;
        }
        m.rig.leftArm.rotation.x = -1.25 + workCycle * 0.45;
        m.rig.rightArm.rotation.x = -1.45 - Math.abs(Math.sin(elapsed * 7.5 + m.phaseOffset)) * 0.55;
        m.rig.torso.rotation.x = 0.16 + Math.max(0, workCycle) * 0.18;
        m.rig.leftLeg.rotation.x = Math.sin(elapsed * 3.5 + m.phaseOffset) * 0.16;
        m.rig.rightLeg.rotation.x = -m.rig.leftLeg.rotation.x;
      }
    }

    operator.rightArm.rotation.x = craneActive ? -1.2 + Math.sin(elapsed * 5) * 0.45 : -0.4;
    operator.leftArm.rotation.x = craneActive ? -1.1 - Math.sin(elapsed * 5) * 0.35 : -0.4;

    foreman.leftArm.rotation.x =
      isUnveiling || cheerBoost > 0.1 ? -2.6 + Math.sin(elapsed * 7) * 0.4 : -1.5 + Math.sin(elapsed * 2.2) * 0.35;
    foreman.rightArm.rotation.x = -0.85;
    foreman.head.rotation.y = Math.sin(elapsed * 1.1) * 0.3;

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      if (!p) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        group.remove(p.mesh);
        particles.splice(i, 1);
        continue;
      }
      p.vel.y -= 6.5 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 4;
      p.mesh.rotation.y += dt * 5;
      const fade = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(fade);
    }
  };

  return { group, spawnCrumbBurst, update };
}
