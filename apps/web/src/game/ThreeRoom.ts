import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  WORLD,
  SUIT_COLORS,
  getPlayerName,
  getPlayerSuitColor,
  type SuitColorId,
} from './layout';
import { focusTimer } from './timer-store';
import { nearDesk, playerPos, roomNotice } from './signals';

interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

interface Zone3D {
  x: number;
  z: number;
  radius: number;
  label: string;
}

const CABIN_BOUNDS = { minX: -7.2, maxX: 7.2, minZ: -4.2, maxZ: 4.4 };

const COLLIDERS: BoxCollider[] = [
  // Central globe dais
  { minX: -2.15, maxX: 1.55, minZ: -1.15, maxZ: 2.35 },
  // Curved sofa (left)
  { minX: -6.3, maxX: -3.5, minZ: -1.6, maxZ: 2.1 },
  // Raised desk (right)
  { minX: 2.6, maxX: 6.8, minZ: -3.9, maxZ: -1.1 },
  // Bookshelf (bottom-right)
  { minX: 4.2, maxX: 6.9, minZ: 2.8, maxZ: 4.3 },
  // Rocket stand (top-left)
  { minX: -6.7, maxX: -5.0, minZ: -4.0, maxZ: -2.4 },
];

const ZONES: Zone3D[] = [
  { x: 4.5, z: -0.2, radius: 2.2, label: 'Focus Timer' },
  { x: -0.3, z: 0.6, radius: 2.7, label: 'View Galaxy' },
  { x: -4.1, z: 0.3, radius: 2.2, label: 'Rest' },
];

function suitHex(id: SuitColorId): number {
  const found = SUIT_COLORS.find((c) => c.id === id);
  return found ? parseInt(found.primary.replace('#', ''), 16) : 0x8b5cf6;
}

function makeLabelSprite(text: string, isPlayer = false): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.font = isPlayer ? '700 26px Inter, system-ui, sans-serif' : '600 24px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#070b18';
  ctx.strokeText(text, 128, 32);
  ctx.fillStyle = isPlayer ? '#7fe7ff' : '#f1f5f9';
  ctx.fillText(text, 128, 32);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.3, 0.58, 1);
  sprite.position.y = 2.15;
  return sprite;
}

function makeBillboardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 256);
  grad.addColorStop(0, '#0c1638');
  grad.addColorStop(1, '#1e1b4b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle glow circle
  const rad = ctx.createRadialGradient(130, 128, 10, 130, 128, 90);
  rad.addColorStop(0, 'rgba(56,189,248,0.65)');
  rad.addColorStop(1, 'rgba(56,189,248,0)');
  ctx.fillStyle = rad;
  ctx.fillRect(20, 20, 220, 220);

  // Mini ringed planet
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(125, 128, 36, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#a855f7';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(125, 128, 62, 16, -0.3, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 32px Inter, system-ui, sans-serif';
  ctx.fillText('Focus Together.', 215, 112);
  ctx.fillStyle = '#7dd3fc';
  ctx.font = '600 28px Inter, system-ui, sans-serif';
  ctx.fillText('Achieve More.', 215, 152);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildPlant(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28 * scale, 0.2 * scale, 0.42 * scale, 12),
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.6 })
  );
  pot.position.y = 0.21 * scale;
  pot.castShadow = true;
  g.add(pot);

  const leafMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.5 });
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.22 * scale, 10, 10), leafMat);
    leaf.scale.set(1.2, 0.6, 0.8);
    leaf.position.set(
      Math.cos(angle) * 0.18 * scale,
      (0.5 + (i % 2) * 0.14) * scale,
      Math.sin(angle) * 0.18 * scale
    );
    leaf.castShadow = true;
    g.add(leaf);
  }
  return g;
}

function buildAstronaut(color: number, name: string, isPlayer = false): {
  group: THREE.Group;
  body: THREE.Group;
  arrow?: THREE.Mesh;
} {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const suitMat = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.15 });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.5,
    roughness: 0.3,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xfad4b8, roughness: 0.55 });
  const hairMat = new THREE.MeshStandardMaterial({
    color: isPlayer ? 0x1e1b4b : color === 0xf97316 ? 0xfbbf24 : 0x064e3b,
    roughness: 0.8,
  });
  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    roughness: 0.08,
    metalness: 0.05,
    transmission: 0.5,
    transparent: true,
    opacity: 0.48,
  });

  // Contact shadow disc
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.48, 24),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  group.add(shadow);

  // Boots
  const bootGeo = new THREE.CapsuleGeometry(0.14, 0.16, 4, 8);
  const leftBoot = new THREE.Mesh(bootGeo, darkMat);
  leftBoot.position.set(-0.16, 0.2, 0);
  leftBoot.castShadow = true;
  const rightBoot = new THREE.Mesh(bootGeo, darkMat);
  rightBoot.position.set(0.16, 0.2, 0);
  rightBoot.castShadow = true;
  body.add(leftBoot, rightBoot);

  // Torso + chest badge
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.36, 8, 16), suitMat);
  torso.position.y = 0.68;
  torso.castShadow = true;
  body.add(torso);

  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.06), trimMat);
  badge.position.set(0, 0.72, 0.31);
  body.add(badge);

  // Oxygen backpack
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 0.24), suitMat);
  pack.position.set(0, 0.72, -0.3);
  pack.castShadow = true;
  body.add(pack);

  // Arms
  const armGeo = new THREE.CapsuleGeometry(0.1, 0.24, 4, 8);
  const leftArm = new THREE.Mesh(armGeo, suitMat);
  leftArm.position.set(-0.39, 0.68, 0);
  leftArm.rotation.z = 0.25;
  const rightArm = new THREE.Mesh(armGeo, suitMat);
  rightArm.position.set(0.39, 0.68, 0);
  rightArm.rotation.z = -0.25;
  body.add(leftArm, rightArm);

  // Head + hair + eyes
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 16), skinMat);
  head.position.set(0, 1.24, 0.04);
  body.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
  hair.position.set(0, 1.27, 0.02);
  body.add(hair);

  const eyeGeo = new THREE.SphereGeometry(0.032, 8, 8);
  const eyeL = new THREE.Mesh(eyeGeo, darkMat);
  eyeL.position.set(-0.08, 1.24, 0.25);
  const eyeR = new THREE.Mesh(eyeGeo, darkMat);
  eyeR.position.set(0.08, 1.24, 0.25);
  body.add(eyeL, eyeR);

  // Bubble helmet
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.37, 24, 24), visorMat);
  helmet.position.set(0, 1.24, 0.02);
  body.add(helmet);

  // Rim collar
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.048, 8, 24), trimMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.98, 0);
  body.add(collar);

  const label = makeLabelSprite(name, isPlayer);
  group.add(label);

  let arrow: THREE.Mesh | undefined;
  if (isPlayer) {
    arrow = new THREE.Mesh(
      new THREE.ConeGeometry(0.12, 0.22, 4),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    arrow.rotation.x = Math.PI;
    arrow.position.y = 1.82;
    group.add(arrow);
  }

  return { group, body, arrow };
}

export function mountThreeRoom(container: HTMLElement): () => void {
  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050816);
  scene.fog = new THREE.FogExp2(0x070b1a, 0.015);

  const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 140);
  camera.position.set(0, 10.2, 14.2);
  camera.lookAt(0, 0.9, 0);

  // Post-processing with subtle UnrealBloom + OutputPass
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.45, 0.55, 0.72);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minDistance = 9;
  controls.maxDistance = 20;
  controls.minPolarAngle = Math.PI * 0.18;
  controls.maxPolarAngle = Math.PI * 0.43;
  controls.minAzimuthAngle = -Math.PI * 0.25;
  controls.maxAzimuthAngle = Math.PI * 0.25;
  controls.target.set(0, 0.9, 0);

  // ========== LIGHTING ==========
  scene.add(new THREE.HemisphereLight(0x8bb4ff, 0x1e1836, 1.35));

  const keyLight = new THREE.DirectionalLight(0xeef2ff, 2.4);
  keyLight.position.set(6, 13, 9);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 36;
  keyLight.shadow.camera.left = -10;
  keyLight.shadow.camera.right = 10;
  keyLight.shadow.camera.top = 10;
  keyLight.shadow.camera.bottom = -10;
  scene.add(keyLight);

  const globeLight = new THREE.PointLight(0x38bdf8, 4.5, 9);
  globeLight.position.set(-0.3, 1.9, 0.6);
  scene.add(globeLight);

  const deskLight = new THREE.PointLight(0xf59e0b, 3.6, 10);
  deskLight.position.set(4.8, 3.0, -2.2);
  scene.add(deskLight);

  const windowRim = new THREE.PointLight(0x6366f1, 3.2, 11);
  windowRim.position.set(-1.5, 2.8, -4.5);
  scene.add(windowRim);

  // ========== MATERIALS ==========
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x1d2647, roughness: 0.68, metalness: 0.25 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x171f3d, roughness: 0.58, metalness: 0.35 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x2f3e70, roughness: 0.38, metalness: 0.65 });
  const cyanEmissive = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    emissive: 0x0ea5e9,
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });
  const amberEmissive = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.5,
    roughness: 0.3,
  });
  const warmWood = new THREE.MeshStandardMaterial({ color: 0xa16236, roughness: 0.55 });
  const sofaMat = new THREE.MeshStandardMaterial({ color: 0x334ea1, roughness: 0.65 });

  // ========== CABIN FLOOR & WALLS (WITH REAL WINDOW CUTOUT) ==========
  const floor = new THREE.Mesh(new THREE.BoxGeometry(16, 0.3, 10), floorMat);
  floor.position.y = -0.15;
  floor.receiveShadow = true;
  scene.add(floor);

  const grid = new THREE.GridHelper(16, 16, 0x364c8a, 0x23315e);
  grid.position.y = 0.01;
  scene.add(grid);

  // Glowing floor accent strips
  const floorStripL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 8.6), cyanEmissive);
  floorStripL.position.set(-7.4, 0.01, 0);
  const floorStripR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 8.6), amberEmissive);
  floorStripR.position.set(7.4, 0.01, 0);
  scene.add(floorStripL, floorStripR);

  // Back wall built around panoramic window opening (x: -4.2 to +1.2, y: 1.3 to 3.9)
  const backLeft = new THREE.Mesh(new THREE.BoxGeometry(3.8, 4.6, 0.4), wallMat);
  backLeft.position.set(-6.1, 2.3, -5.0);
  const backRight = new THREE.Mesh(new THREE.BoxGeometry(6.8, 4.6, 0.4), wallMat);
  backRight.position.set(4.6, 2.3, -5.0);
  const backBottom = new THREE.Mesh(new THREE.BoxGeometry(5.4, 1.3, 0.4), wallMat);
  backBottom.position.set(-1.5, 0.65, -5.0);
  const backTop = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.7, 0.4), wallMat);
  backTop.position.set(-1.5, 4.25, -5.0);
  scene.add(backLeft, backRight, backBottom, backTop);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.6, 10), wallMat);
  leftWall.position.set(-8.0, 2.3, 0);
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.6, 10), wallMat);
  rightWall.position.set(8.0, 2.3, 0);
  scene.add(leftWall, rightWall);

  // Cyan wall light strips & window bezel
  const backStrip = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.09, 0.12), cyanEmissive);
  backStrip.position.set(0, 4.35, -4.76);
  scene.add(backStrip);

  const winTop = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.14, 0.5), trimMat);
  winTop.position.set(-1.5, 3.9, -4.95);
  const winBot = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.14, 0.5), trimMat);
  winBot.position.set(-1.5, 1.3, -4.95);
  scene.add(winTop, winBot);

  const windowGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(5.4, 2.6),
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.08,
      roughness: 0.1,
    })
  );
  windowGlass.position.set(-1.5, 2.6, -4.85);
  scene.add(windowGlass);

  // ========== DEEP SPACE VISTA OUTSIDE WINDOW ==========
  const planet = new THREE.Mesh(
    new THREE.SphereGeometry(2.3, 36, 36),
    new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.95,
      roughness: 0.5,
    })
  );
  planet.position.set(-1.4, 3.1, -9.2);
  scene.add(planet);

  const planetRing = new THREE.Mesh(
    new THREE.TorusGeometry(3.4, 0.09, 12, 64),
    new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.1,
      transparent: true,
      opacity: 0.75,
    })
  );
  planetRing.position.copy(planet.position);
  planetRing.rotation.set(Math.PI * 0.42, 0.25, -0.2);
  scene.add(planetRing);

  const starPos = new Float32Array(260 * 3);
  for (let i = 0; i < 260; i++) {
    starPos[i * 3] = (Math.random() - 0.5) * 34;
    starPos[i * 3 + 1] = Math.random() * 14 - 1;
    starPos[i * 3 + 2] = -6.5 - Math.random() * 14;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xe0f2fe, size: 0.1 })));

  // ========== "FOCUS TOGETHER. ACHIEVE MORE." WALL BILLBOARD ==========
  const billboardFrame = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.85, 0.15), trimMat);
  billboardFrame.position.set(-2.3, 2.35, -4.65);
  const billboardScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(3.35, 1.6),
    new THREE.MeshBasicMaterial({ map: makeBillboardTexture() })
  );
  billboardScreen.position.set(-2.3, 2.35, -4.56);
  scene.add(billboardFrame, billboardScreen);

  // ========== CENTRAL HOLOGRAPHIC GLOBE DAIS ==========
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.0, 0.3, 36), trimMat);
  dais.position.set(-0.3, 0.15, 0.6);
  dais.receiveShadow = true;
  dais.castShadow = true;
  scene.add(dais);

  const daisRing = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.045, 12, 48), cyanEmissive);
  daisRing.rotation.x = Math.PI / 2;
  daisRing.position.set(-0.3, 0.31, 0.6);
  scene.add(daisRing);

  const holoGlobe = new THREE.Mesh(
    new THREE.SphereGeometry(0.78, 24, 24),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.6,
      wireframe: true,
      transparent: true,
      opacity: 0.9,
    })
  );
  holoGlobe.position.set(-0.3, 1.4, 0.6);
  scene.add(holoGlobe);

  const holoCore = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 20, 20),
    new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.85,
      transparent: true,
      opacity: 0.45,
    })
  );
  holoCore.position.copy(holoGlobe.position);
  scene.add(holoCore);

  const holoOrbit = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.03, 8, 48), cyanEmissive);
  holoOrbit.position.copy(holoGlobe.position);
  holoOrbit.rotation.set(Math.PI * 0.38, 0.2, 0);
  scene.add(holoOrbit);

  // ========== LEFT SOFA, ROCKET & PLANTS ==========
  const sofaBase = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.45, 3.3), sofaMat);
  sofaBase.position.set(-4.8, 0.25, 0.3);
  sofaBase.castShadow = true;
  sofaBase.receiveShadow = true;
  const sofaBack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.88, 3.3), sofaMat);
  sofaBack.position.set(-5.32, 0.56, 0.3);
  sofaBack.castShadow = true;
  const sofaTrim = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 3.2), cyanEmissive);
  sofaTrim.position.set(-4.18, 0.44, 0.3);
  scene.add(sofaBase, sofaBack, sofaTrim);

  // Rocket prop (top-left)
  const rocketGroup = new THREE.Group();
  rocketGroup.position.set(-5.9, 0, -3.3);
  const rocketPad = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.75, 0.18, 16), amberEmissive);
  rocketPad.position.y = 0.09;
  const rocketBody = new THREE.Mesh(
    new THREE.ConeGeometry(0.46, 1.7, 16),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35 })
  );
  rocketBody.position.y = 1.15;
  rocketBody.castShadow = true;
  const rocketNose = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 0.52, 16),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 })
  );
  rocketNose.position.y = 1.95;
  rocketGroup.add(rocketPad, rocketBody, rocketNose);
  scene.add(rocketGroup);

  const plantLeft = buildPlant(1.1);
  plantLeft.position.set(-4.6, 0, -3.8);
  const plantRight = buildPlant(0.9);
  plantRight.position.set(2.3, 0.22, -3.6);
  const plantFront = buildPlant(0.85);
  plantFront.position.set(1.8, 0, 3.4);
  scene.add(plantLeft, plantRight, plantFront);

  // ========== RIGHT RAISED DESK PLATFORM & STUDY DESK ==========
  const platform = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.22, 4.4), trimMat);
  platform.position.set(4.8, 0.11, -2.5);
  platform.receiveShadow = true;
  const platformTrim = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.05, 0.06), cyanEmissive);
  platformTrim.position.set(4.8, 0.22, -0.32);
  scene.add(platform, platformTrim);

  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 1.1), warmWood);
  deskTop.position.set(4.8, 1.05, -2.7);
  deskTop.castShadow = true;
  deskTop.receiveShadow = true;
  scene.add(deskTop);

  for (const lx of [3.3, 6.3]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.9, 0.9), trimMat);
    leg.position.set(lx, 0.6, -2.7);
    leg.castShadow = true;
    scene.add(leg);
  }

  for (const mx of [4.1, 5.5]) {
    const monitor = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.58, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x38bdf8, emissiveIntensity: 0.9 })
    );
    monitor.position.set(mx, 1.48, -2.9);
    scene.add(monitor);
  }

  const chairSeat = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.14, 0.7), sofaMat);
  chairSeat.position.set(4.8, 0.68, -1.7);
  const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.75, 0.14), sofaMat);
  chairBack.position.set(4.8, 1.05, -1.4);
  scene.add(chairSeat, chairBack);

  // Bookshelf + Colorful Books + Gold Trophy (bottom-right)
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.5, 0.6), warmWood);
  shelf.position.set(5.5, 0.75, 3.5);
  shelf.castShadow = true;
  scene.add(shelf);

  const bookColors = [0xef4444, 0x3b82f6, 0x22c55e, 0xa855f7, 0xf59e0b];
  bookColors.forEach((c, idx) => {
    const book = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.42, 0.36),
      new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 })
    );
    book.position.set(5.7 + idx * 0.19, 1.71, 3.5);
    scene.add(book);
  });

  const trophy = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.12, 0.5, 16),
    new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.4,
      metalness: 0.85,
      roughness: 0.2,
    })
  );
  trophy.position.set(4.9, 1.76, 3.5);
  scene.add(trophy);

  // ========== FLOATING SPACE DUST PARTICLES ==========
  const dustCount = 90;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 14;
    dustPos[i * 3 + 1] = 0.5 + Math.random() * 3.5;
    dustPos[i * 3 + 2] = (Math.random() - 0.5) * 8;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({ color: 0x7dd3fc, size: 0.06, transparent: true, opacity: 0.55 })
  );
  scene.add(dust);

  // ========== ASTRONAUTS ==========
  const buddy = buildAstronaut(0xf97316, 'StudyBuddy');
  buddy.group.position.set(-3.1, 0, -0.2);
  scene.add(buddy.group);

  const techstar = buildAstronaut(0x22c55e, 'TechStar');
  techstar.group.position.set(3.2, 0.22, -1.8);
  scene.add(techstar.group);

  let currentSuit: SuitColorId = getPlayerSuitColor();
  const player = buildAstronaut(suitHex(currentSuit), getPlayerName(), true);
  const playerState = { x: 1.5, z: 1.9, walkPhase: 0 };
  player.group.position.set(playerState.x, 0, playerState.z);
  scene.add(player.group);

  // ========== INPUT ==========
  const keys = new Set<string>();
  let lastZoneLabel = '';

  const onKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    keys.add(code);
    if (code === 'KeyE' && lastZoneLabel) {
      const status = focusTimer.read().status;
      if (lastZoneLabel === 'Focus Timer') {
        if (status === 'idle') void focusTimer.start();
        else if (status === 'paused') void focusTimer.resume();
      } else if (lastZoneLabel === 'Rest') {
        roomNotice.show('Sofa: Taking a quick breather');
      } else if (lastZoneLabel === 'View Galaxy') {
        roomNotice.show('Galaxy Globe: Scanning deep space');
      }
    }
  };

  const onKeyUp = (e: KeyboardEvent) => {
    keys.delete(e.code);
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  const onResize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
  };
  window.addEventListener('resize', onResize);

  // ========== ANIMATION LOOP ==========
  const timer = new THREE.Timer();
  timer.connect(document);

  const collides = (nx: number, nz: number): boolean => {
    const r = 0.42;
    if (nx < CABIN_BOUNDS.minX || nx > CABIN_BOUNDS.maxX || nz < CABIN_BOUNDS.minZ || nz > CABIN_BOUNDS.maxZ) {
      return true;
    }
    return COLLIDERS.some(
      (c) => nx + r > c.minX && nx - r < c.maxX && nz + r > c.minZ && nz - r < c.maxZ
    );
  };

  renderer.setAnimationLoop(() => {
    timer.update();
    const dt = Math.min(Math.max(timer.getDelta(), 0), 0.1);

    const desiredSuit = getPlayerSuitColor();
    if (desiredSuit !== currentSuit) {
      currentSuit = desiredSuit;
    }

    // Animate hologram, planet, and floating dust
    holoGlobe.rotation.y += dt * 0.5;
    holoOrbit.rotation.z += dt * 0.35;
    planet.rotation.y += dt * 0.04;
    dust.rotation.y += dt * 0.03;

    if (player.arrow) {
      player.arrow.position.y = 1.82 + Math.sin(performance.now() * 0.004) * 0.06;
    }

    const locked = focusTimer.read().status === 'running';
    let ix = 0;
    let iz = 0;
    if (!locked) {
      if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) iz -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) iz += 1;
    }

    if (ix !== 0 && iz !== 0) {
      const inv = 1 / Math.SQRT2;
      ix *= inv;
      iz *= inv;
    }

    const speed = 4.2;
    const stepX = ix * speed * dt;
    const stepZ = iz * speed * dt;

    if (!collides(playerState.x + stepX, playerState.z)) {
      playerState.x += stepX;
    }
    if (!collides(playerState.x, playerState.z + stepZ)) {
      playerState.z += stepZ;
    }

    const moving = ix !== 0 || iz !== 0;
    if (moving) {
      playerState.walkPhase += dt * 11;
      player.body.position.y = Math.abs(Math.sin(playerState.walkPhase)) * 0.09;
      player.body.rotation.y = Math.atan2(ix, iz);
    } else {
      playerState.walkPhase += dt * 2;
      player.body.position.y = Math.sin(playerState.walkPhase) * 0.025;
    }

    const onPlatform = playerState.x > 2.0 && playerState.z < -0.3;
    player.group.position.set(playerState.x, onPlatform ? 0.22 : 0, playerState.z);

    const mapX = ((playerState.x - CABIN_BOUNDS.minX) / (CABIN_BOUNDS.maxX - CABIN_BOUNDS.minX)) * WORLD.width;
    const mapY = ((playerState.z - CABIN_BOUNDS.minZ) / (CABIN_BOUNDS.maxZ - CABIN_BOUNDS.minZ)) * WORLD.height;
    playerPos.set(mapX, mapY);

    let nearest: Zone3D | null = null;
    for (const z of ZONES) {
      const d = Math.hypot(playerState.x - z.x, playerState.z - z.z);
      if (d <= z.radius) {
        nearest = z;
        break;
      }
    }
    const nextLabel = nearest ? nearest.label : '';
    if (nextLabel !== lastZoneLabel) {
      lastZoneLabel = nextLabel;
      nearDesk.set(Boolean(nearest), nearest ? nearest.label : 'interact');
    }

    controls.update();
    composer.render();
  });

  return () => {
    renderer.setAnimationLoop(null);
    timer.dispose();
    controls.dispose();
    composer.dispose();
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('resize', onResize);
    renderer.dispose();
    if (renderer.domElement.parentNode === container) {
      container.removeChild(renderer.domElement);
    }
  };
}
