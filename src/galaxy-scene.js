import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createStarHaloTexture(coreHex, coronaHex) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const grad = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
  grad.addColorStop(0.0, '#FFFFFF');
  grad.addColorStop(0.14, coreHex);
  grad.addColorStop(0.36, `${coronaHex}88`);
  grad.addColorStop(0.68, `${coronaHex}1E`);
  grad.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPlanetTexture(planet) {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const rand = mulberry32(planet.seed || 42);
  const arch = planet.archetype;

  // Base gradient
  const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
  baseGrad.addColorStop(0, arch.darkColor);
  baseGrad.addColorStop(0.28, arch.primaryColor);
  baseGrad.addColorStop(0.5, arch.secondaryColor);
  baseGrad.addColorStop(0.72, arch.primaryColor);
  baseGrad.addColorStop(1, arch.darkColor);
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  if (arch.id === 'gas' || arch.id === 'terracotta') {
    // Rich turbulent zonal atmospheric bands
    for (let y = 0; y < h; y += 3) {
      const n = Math.sin(y * 0.08 + rand() * 6.28) * 0.5 + 0.5;
      const alpha = 0.08 + rand() * 0.24;
      ctx.fillStyle =
        n > 0.62
          ? arch.secondaryColor
          : n > 0.34
            ? arch.primaryColor
            : arch.darkColor;
      ctx.globalAlpha = alpha;
      ctx.fillRect(0, y, w, 2 + rand() * 6);
    }
    // Storm ovals
    ctx.globalAlpha = 0.36;
    for (let i = 0; i < 6; i += 1) {
      ctx.beginPath();
      ctx.ellipse(rand() * w, h * (0.2 + rand() * 0.6), 14 + rand() * 34, 6 + rand() * 12, 0, 0, Math.PI * 2);
      ctx.fillStyle = i % 2 === 0 ? arch.secondaryColor : arch.darkColor;
      ctx.fill();
    }
  } else if (arch.id === 'forge') {
    // Basalt crust with incandescent magma fissures
    ctx.globalAlpha = 0.86;
    ctx.fillStyle = arch.darkColor;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 28; i += 1) {
      ctx.beginPath();
      let x = rand() * w;
      let y = rand() * h;
      ctx.moveTo(x, y);
      const segs = 5 + Math.floor(rand() * 8);
      for (let s = 0; s < segs; s += 1) {
        x += (rand() - 0.3) * 46;
        y += (rand() - 0.5) * 32;
        ctx.lineTo(x, y);
      }
      ctx.strokeStyle = i % 3 === 0 ? arch.secondaryColor : arch.primaryColor;
      ctx.lineWidth = 1.2 + rand() * 3.4;
      ctx.globalAlpha = 0.55 + rand() * 0.4;
      ctx.stroke();
    }

    for (let i = 0; i < 16; i += 1) {
      const rx = rand() * w;
      const ry = rand() * h;
      const rg = ctx.createRadialGradient(rx, ry, 1, rx, ry, 16 + rand() * 26);
      rg.addColorStop(0, arch.secondaryColor);
      rg.addColorStop(0.45, `${arch.primaryColor}88`);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.72;
      ctx.fillStyle = rg;
      ctx.fillRect(rx - 44, ry - 44, 88, 88);
    }
  } else if (arch.id === 'ocean' || arch.id === 'bio') {
    // Continents / thermal currents + wispy clouds
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = arch.darkColor;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 38; i += 1) {
      ctx.beginPath();
      const cx = rand() * w;
      const cy = h * (0.14 + rand() * 0.72);
      ctx.ellipse(cx, cy, 18 + rand() * 52, 8 + rand() * 28, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fillStyle = i % 4 === 0 ? arch.secondaryColor : arch.primaryColor;
      ctx.globalAlpha = 0.34 + rand() * 0.38;
      ctx.fill();
    }

    // Swirl cloud wisps
    for (let i = 0; i < 20; i += 1) {
      ctx.beginPath();
      const cx = rand() * w;
      const cy = rand() * h;
      ctx.ellipse(cx, cy, 28 + rand() * 70, 3 + rand() * 7, (rand() - 0.5) * 0.25, 0, Math.PI * 2);
      ctx.fillStyle = '#F3F8FF';
      ctx.globalAlpha = 0.14 + rand() * 0.18;
      ctx.fill();
    }
  } else {
    // Cryo-crystalline glacial bands & facets
    for (let i = 0; i < 26; i += 1) {
      ctx.beginPath();
      const x = rand() * w;
      const y = rand() * h;
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 90, y + (rand() - 0.5) * 50);
      ctx.lineTo(x + (rand() - 0.5) * 90, y + (rand() - 0.5) * 50);
      ctx.closePath();
      ctx.fillStyle = i % 2 === 0 ? arch.secondaryColor : arch.primaryColor;
      ctx.globalAlpha = 0.22 + rand() * 0.25;
      ctx.fill();
    }
  }

  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createRingTexture(hexColor) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = 1;
  const ctx = canvas.getContext('2d');
  const col = new THREE.Color(hexColor);
  const r = Math.round(col.r * 255);
  const g = Math.round(col.g * 255);
  const b = Math.round(col.b * 255);

  for (let x = 0; x < size; x += 1) {
    const t = x / size;
    const band =
      Math.sin(t * 48) * 0.25 +
      Math.sin(t * 112) * 0.14 +
      0.62;
    const fade = Math.sin(t * Math.PI);
    const gap = t > 0.58 && t < 0.65 ? 0.12 : 1.0;
    const alpha = Math.max(0, Math.min(0.82, band * fade * gap * 0.85));
    ctx.fillStyle = `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
    ctx.fillRect(x, 0, 1, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const STAR_VERTEX_SHADER = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vPosition;
  varying vec3 vWorldPos;
  uniform float uTime;
  uniform float uAudioEnergy;

  void main() {
    vNormal = normalize(normalMatrix * normal);
    vPosition = position;
    float pulse = sin(position.x * 2.4 + uTime * 2.2) * cos(position.y * 2.4 - uTime * 1.7) * 0.045;
    float audioPulse = uAudioEnergy * 0.16;
    vec3 displaced = position * (1.0 + pulse * (0.6 + uAudioEnergy * 1.6) + audioPulse);
    vec4 wp = modelMatrix * vec4(displaced, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const STAR_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vPosition;
  uniform float uTime;
  uniform float uAudioEnergy;
  uniform vec3 uCoreColor;
  uniform vec3 uSecondaryColor;
  uniform vec3 uCoronaColor;

  // Compact 3D value noise / fbm for boiling solar plasma
  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
          mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
      mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
          mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
      f.z
    );
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.52;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.06 + vec3(0.4, -0.3, 0.2);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 p = normalize(vPosition) * 2.75;
    float n1 = fbm(p + vec3(uTime * 0.18, -uTime * 0.12, uTime * 0.09));
    float n2 = fbm(p * 1.9 - vec3(uTime * 0.24, uTime * 0.15, -uTime * 0.1));
    float plasma = clamp(n1 * 0.65 + n2 * 0.55, 0.0, 1.0);

    vec3 col = mix(uCoronaColor, uCoreColor, smoothstep(0.18, 0.65, plasma));
    col = mix(col, uSecondaryColor, smoothstep(0.62, 0.94, plasma + uAudioEnergy * 0.22));

    float fresnel = pow(1.0 - max(0.0, dot(normalize(vNormal), vec3(0.0, 0.0, 1.0))), 2.6);
    col += uCoronaColor * fresnel * (1.25 + uAudioEnergy * 1.8);
    col *= 1.08 + uAudioEnergy * 0.55;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const CORONA_VERTEX_SHADER = /* glsl */ `
  varying vec3 vNormal;
  uniform float uAudioEnergy;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    vec3 p = position * (1.0 + uAudioEnergy * 0.12);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const CORONA_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vNormal;
  uniform vec3 uCoronaColor;
  uniform float uAudioEnergy;
  void main() {
    float intensity = pow(max(0.0, 0.64 - dot(vNormal, vec3(0.0, 0.0, 1.0))), 3.4);
    gl_FragColor = vec4(uCoronaColor * (1.1 + uAudioEnergy * 1.2), intensity * (0.78 + uAudioEnergy * 0.45));
  }
`;

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vDir;
  void main() {
    float band = exp(-pow(vDir.y * 2.6 + sin(vDir.x * 2.2) * 0.28, 2.0));
    float swirl = 0.5 + 0.5 * sin(vDir.x * 3.8 + vDir.z * 2.9);
    vec3 voidCol = vec3(0.016, 0.022, 0.036);
    vec3 slateTeal = vec3(0.025, 0.068, 0.095);
    vec3 warmDust = vec3(0.082, 0.048, 0.026);
    vec3 col = voidCol + band * mix(slateTeal, warmDust, swirl * 0.52) * 0.72;
    gl_FragColor = vec4(col, 1.0);
  }
`;

export class GalaxyScene {
  constructor(canvas, labelsLayer, callbacks = {}) {
    this.canvas = canvas;
    this.labelsLayer = labelsLayer;
    this.onSelectPlanet = callbacks.onSelectPlanet || (() => {});
    this.onCinemaEnd = callbacks.onCinemaEnd || (() => {});

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#05070B');

    this.camera = new THREE.PerspectiveCamera(48, window.innerWidth / Math.max(1, window.innerHeight), 0.1, 700);
    const homePos = this.getHomeCameraPosition();
    this.camera.position.copy(homePos);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.composer = null;
    this.useBloom = true;
    try {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight),
        0.54,
        0.42,
        0.38
      );
      this.composer.addPass(bloomPass);
    } catch {
      this.useBloom = false;
    }

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.minDistance = 4.2;
    this.controls.maxDistance = 135;
    this.controls.maxPolarAngle = Math.PI * 0.88;
    const isNarrow = window.innerWidth <= 768;
    this.controls.rotateSpeed = isNarrow ? 0.82 : 1.0;
    this.controls.enablePan = !isNarrow;
    this._wasPortrait = window.innerWidth / Math.max(1, window.innerHeight) < 0.85;

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2(-10, -10);
    this.pointerDownPos = { x: 0, y: 0 };

    this.galaxyGroup = new THREE.Group();
    this.scene.add(this.galaxyGroup);

    this.planetEntries = [];
    this.planetById = new Map();
    this.planetMeshes = [];
    this.labelElements = new Map();
    this.constellationLine = null;
    this.constellationPairs = [];
    this.constellationsVisible = true;
    this.starUniforms = null;
    this.coronaUniforms = null;
    this.starHalo = null;
    this.starLight = null;
    this.selectedPlanetId = null;
    this.hoveredPlanetId = null;

    this.desiredTarget = new THREE.Vector3(0, 0, 0);
    this.desiredCamPos = null;
    this.cameraLerpActive = false;

    this.warpActive = false;
    this.warpProgress = 0;
    this.warpLines = null;

    this.cinemaActive = false;
    this.cinemaStartMs = 0;
    this.cinemaDurationSec = 22;
    this.cinemaTargets = [];
    this.cinemaFocusId = null;

    this.elapsed = 0;
    this.lastFrameMs = performance.now();
    this.tmpVec = new THREE.Vector3();
    this.tmpWorld = new THREE.Vector3();

    this._buildAmbientBackdrop();
    this._bindEvents();
  }

  _buildAmbientBackdrop() {
    // Deep sky nebula dome
    const skyGeo = new THREE.SphereGeometry(280, 32, 20);
    const skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERTEX_SHADER,
      fragmentShader: SKY_FRAGMENT_SHADER,
      side: THREE.BackSide,
      depthWrite: false,
    });
    this.scene.add(new THREE.Mesh(skyGeo, skyMat));

    // Subtle ambient fill so dark planet hemispheres still hold sculptural relief
    this.scene.add(new THREE.AmbientLight('#8FB4CC', 0.24));
    this.scene.add(new THREE.HemisphereLight('#FFF0D4', '#0F1A26', 0.32));

    this.starLight = new THREE.PointLight('#F7B955', 68, 180, 1.05);
    this.starLight.position.set(0, 0, 0);
    this.scene.add(this.starLight);

    // Multi-temperature background starfield
    const starCount = 3400;
    const starPos = new Float32Array(starCount * 3);
    const starCols = new Float32Array(starCount * 3);
    const rand = mulberry32(1997);
    const palette = [
      new THREE.Color('#FFF6E3'),
      new THREE.Color('#D5EEFF'),
      new THREE.Color('#F7C87E'),
      new THREE.Color('#A6E4F7'),
      new THREE.Color('#FFFFFF'),
    ];
    for (let i = 0; i < starCount; i += 1) {
      const r = 85 + rand() * 165;
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      const c = palette[Math.floor(rand() * palette.length)];
      const dim = 0.45 + rand() * 0.55;
      starCols[i * 3] = c.r * dim;
      starCols[i * 3 + 1] = c.g * dim;
      starCols[i * 3 + 2] = c.b * dim;
    }
    const starsGeo = new THREE.BufferGeometry();
    starsGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starsGeo.setAttribute('color', new THREE.BufferAttribute(starCols, 3));
    const starsMat = new THREE.PointsMaterial({
      size: 0.55,
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    this.scene.add(new THREE.Points(starsGeo, starsMat));

    // Faint outer asteroid / stardust disc
    const dustCount = 580;
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i += 1) {
      const rad = 28 + rand() * 24;
      const ang = rand() * Math.PI * 2;
      dustPos[i * 3] = Math.cos(ang) * rad;
      dustPos[i * 3 + 1] = (rand() - 0.5) * 2.2;
      dustPos[i * 3 + 2] = Math.sin(ang) * rad;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dustMat = new THREE.PointsMaterial({
      color: '#D8E3EB',
      size: 0.14,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
    this.dustBelt = new THREE.Points(dustGeo, dustMat);
    this.scene.add(this.dustBelt);

    // Hyperdrive Warp Streak Lines
    const streakCount = 900;
    const streakPos = new Float32Array(streakCount * 6);
    this.warpSeeds = [];
    for (let i = 0; i < streakCount; i += 1) {
      const ang = rand() * Math.PI * 2;
      const rad = 3 + rand() * 34;
      const z = (rand() - 0.5) * 120;
      const speed = 0.7 + rand() * 1.1;
      this.warpSeeds.push({ x: Math.cos(ang) * rad, y: Math.sin(ang) * rad, z, speed });
      streakPos[i * 6] = Math.cos(ang) * rad;
      streakPos[i * 6 + 1] = Math.sin(ang) * rad;
      streakPos[i * 6 + 2] = z;
      streakPos[i * 6 + 3] = Math.cos(ang) * rad;
      streakPos[i * 6 + 4] = Math.sin(ang) * rad;
      streakPos[i * 6 + 5] = z + 2;
    }
    const warpGeo = new THREE.BufferGeometry();
    warpGeo.setAttribute('position', new THREE.BufferAttribute(streakPos, 3));
    const warpMat = new THREE.LineBasicMaterial({
      color: '#A4F0FA',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.warpLines = new THREE.LineSegments(warpGeo, warpMat);
    this.warpLines.visible = false;
    this.scene.add(this.warpLines);
  }

  loadGalaxy(galaxy) {
    // Clean up previous system geometries & label DOM nodes
    while (this.galaxyGroup.children.length > 0) {
      const child = this.galaxyGroup.children[0];
      this.galaxyGroup.remove(child);
      child.traverse?.((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            m.map?.dispose();
            m.dispose();
          }
        }
      });
    }
    this.labelsLayer.textContent = '';
    this.labelElements.clear();
    this.planetEntries = [];
    this.planetById.clear();
    this.planetMeshes = [];
    this.constellationLine = null;
    this.selectedPlanetId = null;
    this.hoveredPlanetId = null;

    const { star, planets, constellations, flagships } = galaxy;
    this.cinemaTargets = flagships.slice(0, 3).map((f) => f.id);

    // Update main starlight tint
    this.starLight.color.set(star.coreColor);

    // Central Star Plasma Sphere
    const coreColor = new THREE.Color(star.coreColor);
    const secondaryColor = new THREE.Color(star.secondaryColor);
    const coronaColor = new THREE.Color(star.coronaColor);

    this.starUniforms = {
      uTime: { value: 0 },
      uAudioEnergy: { value: 0 },
      uCoreColor: { value: coreColor },
      uSecondaryColor: { value: secondaryColor },
      uCoronaColor: { value: coronaColor },
    };

    const starMesh = new THREE.Mesh(
      new THREE.SphereGeometry(star.starRadius, 64, 64),
      new THREE.ShaderMaterial({
        vertexShader: STAR_VERTEX_SHADER,
        fragmentShader: STAR_FRAGMENT_SHADER,
        uniforms: this.starUniforms,
      })
    );
    this.galaxyGroup.add(starMesh);

    // Additive Fresnel Corona Shell
    this.coronaUniforms = {
      uCoronaColor: { value: coronaColor },
      uAudioEnergy: { value: 0 },
    };
    const coronaMesh = new THREE.Mesh(
      new THREE.SphereGeometry(star.starRadius * 1.38, 48, 48),
      new THREE.ShaderMaterial({
        vertexShader: CORONA_VERTEX_SHADER,
        fragmentShader: CORONA_FRAGMENT_SHADER,
        uniforms: this.coronaUniforms,
        transparent: true,
        blending: THREE.AdditiveBlending,
        side: THREE.BackSide,
        depthWrite: false,
      })
    );
    this.galaxyGroup.add(coronaMesh);

    // Optical Radial Halo Sprite
    const haloTex = createStarHaloTexture(star.coreColor, star.coronaColor);
    const haloMat = new THREE.SpriteMaterial({
      map: haloTex,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.starHalo = new THREE.Sprite(haloMat);
    const haloScale = star.starRadius * 6.8;
    this.starHalo.scale.set(haloScale, haloScale, 1);
    this.galaxyGroup.add(this.starHalo);

    // Subtle Proton equatorial ring around PROTON CORE stars
    if (star.spectralShort === 'PROTON CORE') {
      const protonRing = new THREE.Mesh(
        new THREE.TorusGeometry(star.starRadius * 1.62, 0.032, 12, 128),
        new THREE.MeshBasicMaterial({
          color: '#FFF0C2',
          transparent: true,
          opacity: 0.42,
        })
      );
      protonRing.rotation.x = Math.PI * 0.44;
      protonRing.rotation.y = 0.22;
      this.galaxyGroup.add(protonRing);
    }

    // Build Keplerian Planets, Orbits, Rings, Moons, and Projected Callout Pins
    for (const p of planets) {
      const orbitPlane = new THREE.Group();
      orbitPlane.rotation.z = p.inclination;
      orbitPlane.rotation.x = p.inclination * 0.45;
      this.galaxyGroup.add(orbitPlane);

      const a = p.orbitRadius;
      const b = p.orbitRadius * (1 - p.eccentricity);

      // Orbit ellipse hairline
      const segs = 128;
      const pts = [];
      for (let i = 0; i < segs; i += 1) {
        const ang = (i / segs) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(ang) * a, 0, Math.sin(ang) * b));
      }
      const orbitGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const orbitMat = new THREE.LineBasicMaterial({
        color: p.isFlagship ? p.archetype.primaryColor : '#FFFFFF',
        transparent: true,
        opacity: p.isFlagship ? 0.22 : 0.065,
      });
      const orbitLine = new THREE.LineLoop(orbitGeo, orbitMat);
      orbitPlane.add(orbitLine);

      // Planet pivot
      const pivot = new THREE.Group();
      orbitPlane.add(pivot);

      const pTex = createPlanetTexture(p);
      const planetGeo = new THREE.SphereGeometry(p.planetRadius, 36, 36);
      const planetMat = new THREE.MeshStandardMaterial({
        map: pTex,
        roughness: p.archetype.id === 'forge' ? 0.56 : 0.72,
        metalness: p.archetype.id === 'cryo' ? 0.35 : 0.08,
        emissive: new THREE.Color(
          p.archetype.id === 'forge' ? p.archetype.primaryColor : p.archetype.darkColor
        ),
        emissiveIntensity: p.archetype.id === 'forge' ? 0.38 : 0.14,
      });
      const mesh = new THREE.Mesh(planetGeo, planetMat);
      mesh.rotation.z = p.axialTilt;
      mesh.userData = { planetId: p.id };
      pivot.add(mesh);
      this.planetMeshes.push(mesh);

      // Thin atmospheric glow shell for larger / flagship worlds
      if (p.isFlagship || p.planetRadius > 0.9) {
        const atmo = new THREE.Mesh(
          new THREE.SphereGeometry(p.planetRadius * 1.11, 24, 24),
          new THREE.MeshBasicMaterial({
            color: p.archetype.atmosphereColor,
            transparent: true,
            opacity: p.isFlagship ? 0.17 : 0.1,
            blending: THREE.AdditiveBlending,
            side: THREE.BackSide,
            depthWrite: false,
          })
        );
        pivot.add(atmo);
      }

      // Optional Saturnian Rings
      if (p.hasRings) {
        const innerR = p.planetRadius * 1.42;
        const outerR = p.planetRadius * 2.28;
        const ringGeo = new THREE.RingGeometry(innerR, outerR, 72);
        // Map UVs radially so 1D alpha band texture wraps concentrically
        const uv = ringGeo.attributes.uv;
        const pos = ringGeo.attributes.position;
        for (let i = 0; i < pos.count; i += 1) {
          const x = pos.getX(i);
          const y = pos.getY(i);
          const rad = Math.sqrt(x * x + y * y);
          uv.setXY(i, (rad - innerR) / (outerR - innerR), 0.5);
        }
        const ringMat = new THREE.MeshBasicMaterial({
          map: createRingTexture(p.archetype.ringColor),
          side: THREE.DoubleSide,
          transparent: true,
          opacity: p.isFlagship ? 0.72 : 0.48,
          depthWrite: false,
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = Math.PI * 0.5;
        ring.rotation.y = p.axialTilt * 0.8 + 0.18;
        pivot.add(ring);
      }

      // Orbiting Moons (derived from forks/stars)
      const moons = [];
      for (let m = 0; m < p.moonCount; m += 1) {
        const moonMesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.11 + (m % 2) * 0.04, 12, 12),
          new THREE.MeshStandardMaterial({
            color: m === 0 ? '#E8EDF2' : p.archetype.secondaryColor,
            roughness: 0.85,
          })
        );
        pivot.add(moonMesh);
        moons.push({
          mesh: moonMesh,
          radius: p.planetRadius * (p.hasRings ? 2.55 : 1.75) + m * 0.42,
          speed: 0.9 + m * 0.34,
          angle: m * 1.9 + p.seed * 0.01,
        });
      }

      const entry = {
        data: p,
        a,
        b,
        angle: p.initialAngle,
        pivot,
        mesh,
        orbitMat,
        baseOrbitOpacity: p.isFlagship ? 0.22 : 0.065,
        moons,
      };
      this.planetEntries.push(entry);
      this.planetById.set(p.id, entry);

      // Projected 3D callout pin for flagship worlds
      if (p.isFlagship) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'planet-callout';
        btn.dataset.planetId = p.id;
        const dot = document.createElement('span');
        dot.className = 'planet-callout-dot';
        dot.style.background = p.archetype.primaryColor;
        const nameSpan = document.createElement('span');
        nameSpan.className = 'planet-callout-name';
        nameSpan.textContent = p.name;
        const langSpan = document.createElement('span');
        langSpan.className = 'planet-callout-lang';
        langSpan.textContent = p.archetype.shortLabel;
        btn.append(dot, nameSpan, langSpan);
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.focusPlanet(p.id);
          this.onSelectPlanet(p);
        });
        this.labelsLayer.appendChild(btn);
        this.labelElements.set(p.id, btn);
      }
    }

    // Dynamic Constellation Filament Links
    this.constellationPairs = constellations
      .filter((c) => this.planetById.has(c.from) && this.planetById.has(c.to));
    const linkPositions = new Float32Array(Math.max(1, this.constellationPairs.length) * 6);
    const linkGeo = new THREE.BufferGeometry();
    linkGeo.setAttribute('position', new THREE.BufferAttribute(linkPositions, 3));
    const linkMat = new THREE.LineBasicMaterial({
      color: '#56D9EC',
      transparent: true,
      opacity: 0.26,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.constellationLine = new THREE.LineSegments(linkGeo, linkMat);
    this.constellationLine.visible = this.constellationsVisible && this.constellationPairs.length > 0;
    this.galaxyGroup.add(this.constellationLine);

    this.resetCamera(false);
  }

  setConstellationsVisible(visible) {
    this.constellationsVisible = visible;
    if (this.constellationLine) {
      this.constellationLine.visible = visible && this.constellationPairs.length > 0;
    }
  }

  triggerWarp() {
    this.warpActive = true;
    this.warpProgress = 0;
    this.warpLines.visible = true;
  }

  focusPlanet(planetId) {
    const entry = this.planetById.get(planetId);
    if (!entry) return;
    this.selectedPlanetId = planetId;
    this.cameraLerpActive = true;
    this.cinemaActive = false;

    for (const [id, el] of this.labelElements.entries()) {
      el.classList.toggle('is-selected', id === planetId);
    }
    this._updateOrbitHighlights();
  }

  getHomeCameraPosition() {
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    if (aspect < 0.8) {
      return new THREE.Vector3(0, 38, 72);
    }
    if (aspect < 1.15) {
      return new THREE.Vector3(0, 31, 58);
    }
    return new THREE.Vector3(0, 26, 48);
  }

  getPortraitScale() {
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    if (aspect < 0.8) return 1.48;
    if (aspect < 1.15) return 1.2;
    return 1.0;
  }

  resetCamera(smooth = true) {
    this.selectedPlanetId = null;
    this.cinemaFocusId = null;
    this.desiredTarget.set(0, 0, 0);
    for (const el of this.labelElements.values()) {
      el.classList.remove('is-selected');
    }
    this._updateOrbitHighlights();

    const homePos = this.getHomeCameraPosition();
    if (smooth) {
      this.desiredCamPos = homePos;
      this.cameraLerpActive = true;
    } else {
      this.desiredCamPos = null;
      this.cameraLerpActive = false;
      this.camera.position.copy(homePos);
      this.controls.target.set(0, 0, 0);
      this.controls.update();
    }
  }

  startCinemaTour(durationSec = 22) {
    this.cinemaActive = true;
    this.cinemaStartMs = performance.now();
    this.cinemaDurationSec = Math.max(12, durationSec);
    this.cameraLerpActive = false;
    this.selectedPlanetId = null;
  }

  stopCinemaTour() {
    if (!this.cinemaActive) return;
    this.cinemaActive = false;
    this.cinemaFocusId = null;
    for (const el of this.labelElements.values()) {
      el.classList.remove('is-selected');
    }
    this.resetCamera(true);
  }

  _updateOrbitHighlights() {
    for (const entry of this.planetEntries) {
      const isActive =
        entry.data.id === this.selectedPlanetId ||
        entry.data.id === this.hoveredPlanetId ||
        entry.data.id === this.cinemaFocusId;
      entry.orbitMat.opacity = isActive ? 0.72 : entry.baseOrbitOpacity;
    }
  }

  _bindEvents() {
    this._onResize = () => {
      const w = window.innerWidth;
      const h = Math.max(1, window.innerHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.composer?.setSize(w, h);

      const isNarrow = w <= 768;
      this.controls.rotateSpeed = isNarrow ? 0.82 : 1.0;
      this.controls.enablePan = !isNarrow;

      const isPortrait = w / h < 0.85;
      if (isPortrait !== this._wasPortrait) {
        this._wasPortrait = isPortrait;
        if (!this.selectedPlanetId && !this.cinemaActive) {
          this.resetCamera(true);
        }
      }
    };

    this._onPointerMove = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      if (this.cinemaActive || !this.planetMeshes.length) return;
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.planetMeshes, false);
      const hitId = hits.length > 0 ? hits[0].object.userData.planetId : null;
      if (hitId !== this.hoveredPlanetId) {
        this.hoveredPlanetId = hitId;
        this.canvas.classList.toggle('is-hovering-planet', Boolean(hitId));
        this._updateOrbitHighlights();
      }
    };

    this._onPointerDown = (e) => {
      this.pointerDownPos.x = e.clientX;
      this.pointerDownPos.y = e.clientY;
      // Allow manual orbit drag to stop preset camera lerp immediately
      if (!this.cinemaActive && this.desiredCamPos) {
        this.desiredCamPos = null;
      }
    };

    this._onPointerUp = (e) => {
      if (this.cinemaActive) return;
      const dx = e.clientX - this.pointerDownPos.x;
      const dy = e.clientY - this.pointerDownPos.y;
      const maxTapSlop = e.pointerType === 'touch' ? 12 : 6;
      if (Math.hypot(dx, dy) > maxTapSlop) return;

      const rect = this.canvas.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObjects(this.planetMeshes, false);
      if (hits.length > 0) {
        const planetId = hits[0].object.userData.planetId;
        const entry = this.planetById.get(planetId);
        if (entry) {
          this.focusPlanet(planetId);
          this.onSelectPlanet(entry.data);
        }
      }
    };

    this._onContextLost = (e) => {
      e.preventDefault();
    };

    window.addEventListener('resize', this._onResize);
    this.canvas.addEventListener('pointermove', this._onPointerMove);
    this.canvas.addEventListener('pointerdown', this._onPointerDown);
    this.canvas.addEventListener('pointerup', this._onPointerUp);
    this.canvas.addEventListener('webglcontextlost', this._onContextLost, false);
  }

  _updateCinemaCamera(tNorm, dt) {
    // Shot 1 (0 -> 0.22): High-inclination sweeping orbital reveal
    // Shot 2 (0.22 -> 0.78): Fly closely past top 3 flagship repository planets
    // Shot 3 (0.78 -> 1.00): Heroic crane pullback framing full system
    const pScale = this.getPortraitScale();
    let desiredTarget = this.tmpVec.set(0, 0, 0);
    let camX = 0;
    let camY = 26 * pScale;
    let camZ = 48 * pScale;
    let activeFocus = null;

    if (tNorm < 0.22) {
      const p = tNorm / 0.22;
      const ang = -0.35 + p * 0.95;
      const rad = (52 - p * 10) * pScale;
      camX = Math.sin(ang) * rad;
      camY = (24 - p * 10) * pScale;
      camZ = Math.cos(ang) * rad;
    } else if (tNorm < 0.78 && this.cinemaTargets.length > 0) {
      const segNorm = (tNorm - 0.22) / 0.56;
      const count = this.cinemaTargets.length;
      const idx = Math.min(count - 1, Math.floor(segNorm * count));
      const localT = segNorm * count - idx;
      const targetId = this.cinemaTargets[idx];
      const entry = this.planetById.get(targetId);
      if (entry) {
        activeFocus = targetId;
        entry.pivot.getWorldPosition(this.tmpWorld);
        desiredTarget.copy(this.tmpWorld);
        // Compute hero 3/4 view angle outside the planet slightly facing the central sun
        const outDir = this.tmpWorld.clone().normalize();
        const tangent = new THREE.Vector3(-outDir.z, 0, outDir.x);
        const sweep = (localT - 0.5) * 4.4;
        const dist = Math.max(5.2, entry.data.planetRadius * 4.5) * pScale;
        camX = this.tmpWorld.x + outDir.x * dist + tangent.x * sweep;
        camY = this.tmpWorld.y + entry.data.planetRadius * 1.4 + 1.2 * pScale;
        camZ = this.tmpWorld.z + outDir.z * dist + tangent.z * sweep;
      }
    } else {
      const p = Math.min(1, (tNorm - 0.78) / 0.22);
      const ang = 0.65 + p * 0.55;
      const rad = (32 + p * 22) * pScale;
      camX = Math.sin(ang) * rad;
      camY = (12 + p * 18) * pScale;
      camZ = Math.cos(ang) * rad;
    }

    if (activeFocus !== this.cinemaFocusId) {
      this.cinemaFocusId = activeFocus;
      for (const [id, el] of this.labelElements.entries()) {
        el.classList.toggle('is-selected', id === activeFocus);
      }
      this._updateOrbitHighlights();
    }

    const alpha = Math.min(1, dt * 2.4);
    this.controls.target.lerp(desiredTarget, alpha);
    this.camera.position.lerp(new THREE.Vector3(camX, camY, camZ), alpha);
    this.controls.update();
  }

  _updateLabels() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const isNarrow = w <= 768;

    const topHudEl = !this.cinemaActive ? document.getElementById('top-hud') : null;
    const narratorEl = !this.cinemaActive ? document.getElementById('narrator-console') : null;
    const drawerEl = !this.cinemaActive ? document.getElementById('telemetry-drawer') : null;

    const topLimit = topHudEl ? topHudEl.getBoundingClientRect().bottom + 14 : 68;
    const bottomLimit = narratorEl ? narratorEl.getBoundingClientRect().top - 10 : h - 32;
    const drawerOpenOrDesktop =
      drawerEl &&
      getComputedStyle(drawerEl).display !== 'none' &&
      (!isNarrow || drawerEl.classList.contains('is-sheet-open'));
    const drawerRect = drawerOpenOrDesktop ? drawerEl.getBoundingClientRect() : null;

    for (const [id, el] of this.labelElements.entries()) {
      const entry = this.planetById.get(id);
      if (!entry) continue;
      entry.pivot.getWorldPosition(this.tmpWorld);
      this.tmpWorld.y += entry.data.planetRadius + 0.55;
      this.tmpWorld.project(this.camera);

      const inFront = this.tmpWorld.z < 1 && this.tmpWorld.z > -1;
      const sx = (this.tmpWorld.x * 0.5 + 0.5) * w;
      const sy = (-this.tmpWorld.y * 0.5 + 0.5) * h;

      const overlapsDrawer =
        drawerRect &&
        (isNarrow
          ? sy > drawerRect.top - 16
          : sx > drawerRect.left - 74 &&
            sy > drawerRect.top - 10 &&
            sy < drawerRect.bottom + 20);
      const minY = this.cinemaActive ? 76 : topLimit;
      const maxY = this.cinemaActive ? h - 108 : bottomLimit;
      const onScreen = inFront && sx > 28 && sx < w - 28 && sy > minY && sy < maxY && !overlapsDrawer;

      if (!onScreen) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
      } else {
        el.style.opacity = this.cinemaActive
          ? (id === this.cinemaFocusId ? '1' : '0.45')
          : '0.94';
        el.style.pointerEvents = this.cinemaActive ? 'none' : 'auto';
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
      }
    }
  }

  _updateWarp(dt) {
    if (!this.warpActive || !this.warpLines) return;
    this.warpProgress += dt * 0.92;
    const pos = this.warpLines.geometry.attributes.position.array;
    const stretch = Math.sin(Math.min(1, this.warpProgress) * Math.PI);
    const tailLen = 2 + stretch * 22;

    for (let i = 0; i < this.warpSeeds.length; i += 1) {
      const s = this.warpSeeds[i];
      s.z += s.speed * dt * (45 + stretch * 120);
      if (s.z > 65) s.z = -55;
      pos[i * 6] = s.x;
      pos[i * 6 + 1] = s.y;
      pos[i * 6 + 2] = s.z;
      pos[i * 6 + 3] = s.x;
      pos[i * 6 + 4] = s.y;
      pos[i * 6 + 5] = s.z - tailLen;
    }
    this.warpLines.geometry.attributes.position.needsUpdate = true;
    this.warpLines.material.opacity = stretch * 0.78;
    // Slight FOV warp surge
    this.camera.fov = 48 + stretch * 14;
    this.camera.updateProjectionMatrix();

    if (this.warpProgress >= 1) {
      this.warpActive = false;
      this.warpLines.visible = false;
      this.camera.fov = 48;
      this.camera.updateProjectionMatrix();
    }
  }

  tick(audioEnergy = 0) {
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastFrameMs) / 1000);
    this.lastFrameMs = now;
    this.elapsed += dt;

    // Slow dust belt drift
    if (this.dustBelt) {
      this.dustBelt.rotation.y += dt * 0.012;
    }

    // Audio-reactive central star shaders
    if (this.starUniforms) {
      this.starUniforms.uTime.value = this.elapsed;
      this.starUniforms.uAudioEnergy.value = audioEnergy;
    }
    if (this.coronaUniforms) {
      this.coronaUniforms.uAudioEnergy.value = audioEnergy;
    }
    if (this.starHalo) {
      const pulse = 1 + audioEnergy * 0.34;
      const base = this.starHalo.scale.x / (this._lastHaloPulse || 1);
      this.starHalo.scale.set(base * pulse, base * pulse, 1);
      this._lastHaloPulse = pulse;
      this.starHalo.material.opacity = 0.66 + audioEnergy * 0.28;
    }

    // Orbital kinematics
    const speedFactor = this.cinemaActive ? 0.42 : 0.78;
    for (const entry of this.planetEntries) {
      entry.angle += entry.data.orbitSpeed * dt * speedFactor;
      entry.pivot.position.set(
        Math.cos(entry.angle) * entry.a,
        0,
        Math.sin(entry.angle) * entry.b
      );
      entry.mesh.rotation.y += dt * (0.28 + audioEnergy * 0.16);
      for (const m of entry.moons) {
        m.angle += m.speed * dt;
        m.mesh.position.set(Math.cos(m.angle) * m.radius, Math.sin(m.angle * 0.7) * 0.15, Math.sin(m.angle) * m.radius);
      }
    }

    // Update constellation filaments dynamically in world space
    if (this.constellationLine && this.constellationLine.visible && this.constellationPairs.length > 0) {
      const arr = this.constellationLine.geometry.attributes.position.array;
      for (let i = 0; i < this.constellationPairs.length; i += 1) {
        const pair = this.constellationPairs[i];
        const aEntry = this.planetById.get(pair.from);
        const bEntry = this.planetById.get(pair.to);
        if (!aEntry || !bEntry) continue;
        aEntry.pivot.getWorldPosition(this.tmpVec);
        bEntry.pivot.getWorldPosition(this.tmpWorld);
        arr[i * 6] = this.tmpVec.x;
        arr[i * 6 + 1] = this.tmpVec.y;
        arr[i * 6 + 2] = this.tmpVec.z;
        arr[i * 6 + 3] = this.tmpWorld.x;
        arr[i * 6 + 4] = this.tmpWorld.y;
        arr[i * 6 + 5] = this.tmpWorld.z;
      }
      this.constellationLine.geometry.attributes.position.needsUpdate = true;
    }

    // Camera choreography
    if (this.cinemaActive) {
      const tNorm = Math.min(1, (now - this.cinemaStartMs) / (this.cinemaDurationSec * 1000));
      this._updateCinemaCamera(tNorm, dt);
      if (tNorm >= 1) {
        this.cinemaActive = false;
        this.cinemaFocusId = null;
        this.resetCamera(true);
        this.onCinemaEnd();
      }
    } else if (this.selectedPlanetId) {
      const entry = this.planetById.get(this.selectedPlanetId);
      if (entry) {
        entry.pivot.getWorldPosition(this.tmpWorld);
        this.controls.target.lerp(this.tmpWorld, Math.min(1, dt * 4.5));
        if (this.cameraLerpActive) {
          const pScale = this.getPortraitScale();
          const out = this.tmpWorld.clone().normalize();
          const dist = Math.max(5.5, entry.data.planetRadius * 4.8) * pScale;
          const goalPos = this.tmpWorld
            .clone()
            .addScaledVector(out, dist)
            .add(new THREE.Vector3(0, entry.data.planetRadius * 1.3 + 1.5 * pScale, 0));
          this.camera.position.lerp(goalPos, Math.min(1, dt * 3.1));
          if (this.camera.position.distanceTo(goalPos) < 0.25) {
            this.cameraLerpActive = false;
          }
        }
      }
      this.controls.update();
    } else if (this.cameraLerpActive && this.desiredCamPos) {
      this.controls.target.lerp(this.desiredTarget, Math.min(1, dt * 3.2));
      this.camera.position.lerp(this.desiredCamPos, Math.min(1, dt * 2.6));
      if (this.camera.position.distanceTo(this.desiredCamPos) < 0.4) {
        this.cameraLerpActive = false;
        this.desiredCamPos = null;
      }
      this.controls.update();
    } else {
      this.controls.update();
    }

    this._updateWarp(dt);
    this._updateLabels();

    if (this.useBloom && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  captureFrame() {
    if (this.useBloom && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    return this.canvas;
  }
}
