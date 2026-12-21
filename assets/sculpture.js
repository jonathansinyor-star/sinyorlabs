const SECTORS = {
  bespoke: {
    caption: "BESPOKE AI SYSTEMS · BUILT AROUND YOUR LIVE WORKFLOWS",
    body: 0x080a10,
    metal: 0xc5d0de,
    glass: 0x7ea0ff,
    rimA: 0x2f62ff,
    rimB: 0xe8eef8,
    glow: 0x2a4dff,
    rot: [0.18, 0.42, 0.08],
    twist: 1.15,
    fallback: {
      bg: "#050507",
      a: "rgba(61,107,255,0.55)",
      b: "rgba(216,222,232,0.42)",
      c: "rgba(18,20,28,0.95)",
      spec: "rgba(210,224,255,0.85)"
    }
  },
  accounting: {
    caption: "ACCOUNTING FIRMS · TRIAL BALANCE, AUDIT PREP & ONBOARDING",
    body: 0x080a10,
    metal: 0xf3d7a0,
    glass: 0xffe2a0,
    rimA: 0xffc15a,
    rimB: 0xffefc8,
    glow: 0xe8b45a,
    rot: [0.32, -0.55, -0.12],
    twist: 0.82,
    fallback: {
      bg: "#070605",
      a: "rgba(212,180,131,0.58)",
      b: "rgba(243,230,196,0.4)",
      c: "rgba(22,18,12,0.95)",
      spec: "rgba(255,236,196,0.88)"
    }
  },
  care: {
    caption: "UK CARE HOMES · CARE-RECORD ALERTS, CQC & HANDOVERS",
    body: 0x080a10,
    metal: 0xd7e4dc,
    glass: 0xb7e0cc,
    rimA: 0x3dba8b,
    rimB: 0xe8f2ea,
    glow: 0x4ecf9a,
    rot: [-0.22, 0.78, 0.16],
    twist: 1.42,
    fallback: {
      bg: "#080b0c",
      a: "rgba(61,186,139,0.5)",
      b: "rgba(232,242,234,0.4)",
      c: "rgba(16,22,24,0.95)",
      spec: "rgba(214,245,228,0.86)"
    }
  },
  operations: {
    caption: "COMMERCIAL OPS · OUTBOUND PIPELINES & INBOX TRIAGE",
    body: 0x080a10,
    metal: 0xd5dbe2,
    glass: 0xffc4a0,
    rimA: 0xc5ccd4,
    rimB: 0xe08a4a,
    glow: 0xd4783a,
    rot: [0.08, 1.12, -0.2],
    twist: 0.64,
    fallback: {
      bg: "#080808",
      a: "rgba(197,204,212,0.5)",
      b: "rgba(224,138,74,0.48)",
      c: "rgba(18,18,20,0.95)",
      spec: "rgba(255,214,180,0.84)"
    }
  }
};

const state = {
  sector: "bespoke",
  pointer: { x: 0, y: 0 },
  inertia: { x: 0, y: 0 },
  scroll: 0
};

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function damp(current, target, lambda, dt) {
  return lerp(current, target, 1 - Math.exp(-lambda * dt));
}

function bindPointer() {
  if (bindPointer.bound) return;
  bindPointer.bound = true;

  const onMove = (event) => {
    const point = event.touches ? event.touches[0] : event;
    if (!point) return;
    state.pointer.x = (point.clientX / window.innerWidth) * 2 - 1;
    state.pointer.y = (point.clientY / window.innerHeight) * 2 - 1;
  };

  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("touchmove", onMove, { passive: true });
  window.addEventListener(
    "scroll",
    () => {
      state.scroll = Math.min(1.4, window.scrollY / Math.max(1, window.innerHeight));
    },
    { passive: true }
  );
}

function setCaption(text) {
  document.querySelectorAll("[data-caption]").forEach((node) => {
    node.textContent = text;
  });
}

function swapCanvas(oldCanvas) {
  const next = oldCanvas.cloneNode(false);
  oldCanvas.replaceWith(next);
  return next;
}

function watchVisibility(target, onChange) {
  let inView = true;
  let pageVisible = !document.hidden;

  const emit = () => onChange(inView && pageVisible);

  const observer = new IntersectionObserver(
    (entries) => {
      inView = entries.some((entry) => entry.isIntersecting);
      emit();
    },
    { threshold: 0.01 }
  );
  observer.observe(target);

  const onVis = () => {
    pageVisible = !document.hidden;
    emit();
  };
  document.addEventListener("visibilitychange", onVis);

  emit();

  return () => {
    observer.disconnect();
    document.removeEventListener("visibilitychange", onVis);
  };
}

function mountFallback(canvas, mode) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return { setSector() {} };

  let width = 0;
  let height = 0;
  let dpr = 1;
  let elapsed = 0;
  let last = 0;
  let raf = 0;
  let running = false;
  let active = true;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    width = canvas.clientWidth || window.innerWidth;
    height = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function ribbon(cx, cy, rx, ry, rot, color, widthPx) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.strokeStyle = color;
    ctx.lineWidth = widthPx;
    ctx.stroke();
    ctx.restore();
  }

  function drawFrame(dt) {
    elapsed += dt;
    const t = elapsed;
    state.inertia.x = damp(state.inertia.x, state.pointer.x, 4.2, dt);
    state.inertia.y = damp(state.inertia.y, state.pointer.y, 4.2, dt);
    const sector = SECTORS[state.sector] || SECTORS.bespoke;
    const pal = sector.fallback;
    const zoom = (width < 768 ? 0.72 : 1) + state.scroll * 0.18;
    const narrow = width < 768;
    const cx = width * (narrow ? 0.54 : 0.5) + state.inertia.x * 28;
    const cy = height * (narrow ? 0.58 : 0.46) + state.inertia.y * 18;
    const twist = sector.twist;

    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, width, height);

    const glow = ctx.createRadialGradient(cx, cy, 20, cx, cy, Math.max(width, height) * 0.48 * zoom);
    glow.addColorStop(0, pal.a);
    glow.addColorStop(0.35, "rgba(255,255,255,0.04)");
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(zoom, zoom);
    ctx.rotate(state.inertia.x * 0.12 + Math.sin(t * 0.4) * 0.04);

    for (let i = 0; i < 7; i += 1) {
      const k = i / 6;
      ribbon(
        0,
        0,
        150 + i * 28,
        62 + i * 10,
        t * 0.25 * twist + k * 0.9 + sector.rot[1],
        i % 2 === 0 ? pal.a : pal.b,
        10 - i * 0.7
      );
    }

    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const ang = (Math.PI / 3) * i + t * 0.15 + sector.rot[0];
      const r = 118 + Math.sin(t + i) * 8;
      const x = Math.cos(ang) * r;
      const y = Math.sin(ang) * r * 0.72;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    const metal = ctx.createLinearGradient(-140, -90, 140, 110);
    metal.addColorStop(0, pal.b);
    metal.addColorStop(0.45, pal.c);
    metal.addColorStop(1, pal.a);
    ctx.fillStyle = metal;
    ctx.globalAlpha = 0.88;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = pal.spec;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -92);
    ctx.lineTo(78, 18);
    ctx.lineTo(0, 96);
    ctx.lineTo(-78, 18);
    ctx.closePath();
    const glass = ctx.createLinearGradient(-40, -80, 50, 90);
    glass.addColorStop(0, "rgba(255,255,255,0.28)");
    glass.addColorStop(0.5, pal.a);
    glass.addColorStop(1, "rgba(255,255,255,0.06)");
    ctx.fillStyle = glass;
    ctx.fill();
    ctx.strokeStyle = pal.spec;
    ctx.stroke();

    const spec = ctx.createRadialGradient(-46, -58, 4, -20, -30, 120);
    spec.addColorStop(0, pal.spec);
    spec.addColorStop(0.25, "rgba(255,255,255,0.12)");
    spec.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = spec;
    ctx.beginPath();
    ctx.ellipse(-18, -24, 150, 90, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function tick(now) {
    if (!running) return;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000 || 0.016));
    last = now;
    drawFrame(reduceMotion ? 0 : dt);
    if (!reduceMotion) raf = requestAnimationFrame(tick);
    else running = false;
  }

  function start() {
    if (running || !active) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }

  resize();
  window.addEventListener("resize", resize);
  watchVisibility(canvas, (visible) => {
    active = visible;
    if (visible) start();
    else stop();
  });

  return {
    setSector(name) {
      if (SECTORS[name]) {
        state.sector = name;
        setCaption(SECTORS[name].caption);
        if (!running && active) {
          drawFrame(0.016);
        }
      }
    },
    destroy() {
      stop();
    },
    mode
  };
}

function makeStudioEnv(THREE) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  const sky = ctx.createLinearGradient(0, 0, 0, 128);
  sky.addColorStop(0, "#e8eef8");
  sky.addColorStop(0.42, "#7d8494");
  sky.addColorStop(1, "#101218");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = "rgba(255,255,255,0.96)";
  ctx.fillRect(28, 16, 78, 26);
  ctx.fillRect(168, 22, 54, 20);
  ctx.fillStyle = "rgba(180,200,255,0.55)";
  ctx.fillRect(96, 70, 64, 18);
  const texture = new THREE.CanvasTexture(canvas);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

async function mountThree(canvas) {
  const THREE = await import("https://esm.sh/three@0.170.0");
  let RoomEnvironment = null;
  try {
    ({ RoomEnvironment } = await import("https://esm.sh/three@0.170.0/examples/jsm/environments/RoomEnvironment.js"));
  } catch (error) {
    RoomEnvironment = null;
  }

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    powerPreference: "high-performance"
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setClearColor(0x050507, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x050507, 0.045);

  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 80);
  camera.position.set(0, 0.15, 6.4);

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  if (RoomEnvironment) {
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  } else {
    const studio = makeStudioEnv(THREE);
    scene.environment = pmrem.fromEquirectangular(studio).texture;
    studio.dispose();
  }
  pmrem.dispose();

  const ambient = new THREE.AmbientLight(0x8a90a0, 0.16);
  scene.add(ambient);

  const key = new THREE.DirectionalLight(0xffffff, 0.55);
  key.position.set(2.4, 3.2, 4.2);
  scene.add(key);

  const rimA = new THREE.DirectionalLight(0x2f62ff, 2.4);
  rimA.position.set(-4.4, 2.0, -2.6);
  scene.add(rimA);

  const rimB = new THREE.DirectionalLight(0xe8eef8, 1.5);
  rimB.position.set(4.2, -1.2, 2.2);
  scene.add(rimB);

  const rimPoint = new THREE.PointLight(0x2f62ff, 28, 22, 2);
  rimPoint.position.set(-3.4, 1.6, -1.8);
  scene.add(rimPoint);

  const group = new THREE.Group();
  scene.add(group);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x080a10,
    metalness: 0.92,
    roughness: 0.16,
    envMapIntensity: 1.05,
    flatShading: false
  });

  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xc5d0de,
    metalness: 0.92,
    roughness: 0.16,
    envMapIntensity: 1.2,
    flatShading: false
  });

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x9eb6ff,
    metalness: 0.22,
    roughness: 0.12,
    transparent: true,
    opacity: 0.74,
    envMapIntensity: 1.15
  });

  const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(1.12, 0.34, 128, 32, 2, 3), bodyMat);
  group.add(knot);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.72, 0.045, 32, 128), metalMat);
  ring.rotation.x = Math.PI / 2.4;
  group.add(ring);

  const ringB = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.028, 32, 128), metalMat);
  ringB.rotation.y = Math.PI / 3.1;
  ringB.rotation.x = 0.6;
  group.add(ringB);

  const prism = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 1), glassMat);
  group.add(prism);

  const shard = new THREE.Mesh(new THREE.SphereGeometry(0.28, 32, 24), metalMat);
  shard.position.set(0.92, -0.42, 0.28);
  group.add(shard);

  const glowGeo = new THREE.SphereGeometry(2.6, 24, 16);
  const glowMat = new THREE.MeshBasicMaterial({
    color: 0x2a4dff,
    transparent: true,
    opacity: 0.07,
    depthWrite: false
  });
  const glow = new THREE.Mesh(glowGeo, glowMat);
  scene.add(glow);

  const targetRot = { x: 0.18, y: 0.42, z: 0.08 };
  const currentRot = { x: 0.18, y: 0.42, z: 0.08 };
  const targetColor = {
    body: new THREE.Color(0x080a10),
    metal: new THREE.Color(0xc5d0de),
    glass: new THREE.Color(0x7ea0ff),
    rimA: new THREE.Color(0x2f62ff),
    rimB: new THREE.Color(0xe8eef8),
    glow: new THREE.Color(0x2a4dff)
  };

  function applySector(name, instant) {
    const sector = SECTORS[name] || SECTORS.bespoke;
    state.sector = name in SECTORS ? name : "bespoke";
    targetRot.x = sector.rot[0];
    targetRot.y = sector.rot[1];
    targetRot.z = sector.rot[2];
    targetColor.body.setHex(sector.body);
    targetColor.metal.setHex(sector.metal);
    targetColor.glass.setHex(sector.glass);
    targetColor.rimA.setHex(sector.rimA);
    targetColor.rimB.setHex(sector.rimB);
    targetColor.glow.setHex(sector.glow);
    setCaption(sector.caption);
    if (instant) {
      currentRot.x = targetRot.x;
      currentRot.y = targetRot.y;
      currentRot.z = targetRot.z;
      bodyMat.color.copy(targetColor.body);
      metalMat.color.copy(targetColor.metal);
      glassMat.color.copy(targetColor.glass);
      rimA.color.copy(targetColor.rimA);
      rimB.color.copy(targetColor.rimB);
      rimPoint.color.copy(targetColor.rimA);
      glowMat.color.copy(targetColor.glow);
    }
  }

  function isMobile() {
    return (canvas.clientWidth || window.innerWidth) < 768;
  }

  function resize() {
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height, false);
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
    const mobile = isMobile();
    group.scale.setScalar(mobile ? 0.56 : 1);
    group.position.set(mobile ? 0.12 : 0, mobile ? -0.42 : 0, 0);
    glow.scale.setScalar(mobile ? 0.7 : 1);
  }

  let raf = 0;
  let running = false;
  let active = true;
  let elapsed = 0;
  const clock = new THREE.Clock();

  function renderFrame(dt) {
    elapsed += dt;
    const t = elapsed;
    state.inertia.x = damp(state.inertia.x, state.pointer.x, 3.8, dt);
    state.inertia.y = damp(state.inertia.y, state.pointer.y, 3.8, dt);

    currentRot.x = damp(currentRot.x, targetRot.x, 6.5, dt);
    currentRot.y = damp(currentRot.y, targetRot.y, 6.5, dt);
    currentRot.z = damp(currentRot.z, targetRot.z, 6.5, dt);

    group.rotation.x = currentRot.x + state.inertia.y * 0.28 + Math.sin(t * 0.22) * 0.04;
    group.rotation.y = currentRot.y + t * 0.12 + state.inertia.x * 0.38;
    group.rotation.z = currentRot.z + state.inertia.x * 0.08;
    knot.rotation.z = t * 0.08;
    prism.rotation.y = -t * 0.18;
    prism.rotation.x = t * 0.1;
    ring.rotation.z = t * 0.06;
    shard.rotation.y = t * 0.3;

    const colorMix = 1 - Math.exp(-8 * dt);
    bodyMat.color.lerp(targetColor.body, colorMix);
    metalMat.color.lerp(targetColor.metal, colorMix);
    glassMat.color.lerp(targetColor.glass, colorMix);
    rimA.color.lerp(targetColor.rimA, colorMix);
    rimB.color.lerp(targetColor.rimB, colorMix);
    rimPoint.color.lerp(targetColor.rimA, colorMix);
    glowMat.color.lerp(targetColor.glow, colorMix);

    const mobile = isMobile();
    camera.position.z = (mobile ? 8.1 : 6.4) - state.scroll * (mobile ? 0.7 : 1.35);
    camera.position.x = state.inertia.x * (mobile ? 0.1 : 0.18);
    camera.position.y = (mobile ? -0.08 : 0.15) - state.inertia.y * (mobile ? 0.06 : 0.12);
    camera.lookAt(0, 0, 0);

    renderer.render(scene, camera);
  }

  function tick() {
    if (!running) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    renderFrame(reduceMotion ? 0.016 : dt);
    if (!reduceMotion) raf = requestAnimationFrame(tick);
    else running = false;
  }

  function start() {
    if (running || !active) return;
    running = true;
    clock.getDelta();
    raf = requestAnimationFrame(tick);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }

  applySector("bespoke", true);
  resize();
  window.addEventListener("resize", resize);
  watchVisibility(canvas, (visible) => {
    active = visible;
    if (visible) start();
    else stop();
  });

  return {
    setSector(name) {
      if (SECTORS[name]) {
        applySector(name, false);
        if (!running && active) renderFrame(0.016);
      }
    },
    destroy() {
      stop();
      renderer.dispose();
    }
  };
}

export async function mountHeroSculpture(canvas) {
  bindPointer();
  setCaption(SECTORS.bespoke.caption);

  const probe = document.createElement("canvas");
  const gl = probe.getContext("webgl2") || probe.getContext("webgl");
  if (!gl) {
    return mountFallback(swapCanvas(canvas), "fallback");
  }

  try {
    return await mountThree(canvas);
  } catch (error) {
    return mountFallback(swapCanvas(canvas), "fallback");
  }
}

export function mountAmbientCanvas(canvas) {
  bindPointer();
  return mountFallback(canvas, "ambient");
}

export function setSculptureSector(api, name) {
  if (api && typeof api.setSector === "function") api.setSector(name);
}

export { SECTORS };
