// ---------------------------------------------------------------------------//
//----------------3D_SOLAR_SYSTEM :: main.js----------------//
// ---------------------------------------------------------------------------//

// ---------- Renderer -------------------------------------------------------
const renderer = new THREE.WebGLRenderer({
  canvas: document.getElementById("solarCanvas"),
  antialias: true,
});
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);

// three r150+: use outputColorSpace instead of deprecated outputEncoding
renderer.outputColorSpace = THREE.SRGBColorSpace;

renderer.physicallyCorrectLights = true;
renderer.toneMapping            = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure    = 1.3;
renderer.setClearColor(0x000000);

// ---------- Scene & Backgrounds -------------------------------------------
const scene  = new THREE.Scene();
const loader = new THREE.TextureLoader();

function tryLoad(path, fallback) {
  const tex = loader.load(
    path,
    undefined,
    undefined,
    () => loader.load(fallback)  
  );
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const bgLight = tryLoad("image/stars.jpg",  "https://i.imgur.com/3fJ1P48.jpg");
const bgDark  = tryLoad("image/dstars.jpg", "https://i.imgur.com/3fJ1P48.jpg");

scene.background  = bgDark;  
scene.environment = bgDark;

// ---------- Camera ---------------------------------------------------------
const camera = new THREE.PerspectiveCamera(
  75,
  window.innerWidth / window.innerHeight,
  0.1,
  1000
);
camera.position.set(0, 0, 20);

// ---------- Lighting (physically‑based) ------------------------------------
const sunLight = new THREE.PointLight(0xffffff, 250, 1000, 2);
sunLight.position.set(0, 0, 0);
scene.add(sunLight);
scene.add(new THREE.AmbientLight(0xffffff, 0.06));

// ---------- Textures -------------------------------------------------------
const textures = {
  Sun         : tryLoad("image/sun.jpg",     "https://i.imgur.com/9rkXBgO.jpg"),
  SaturnRing  : tryLoad("image/sring.png",   "https://i.imgur.com/HTb2iK6.png"),
  NeptuneRing : tryLoad("image/uring.png",   "https://i.imgur.com/HTb2iK6.png"),
  Mercury     : tryLoad("image/mercury.jpg", "https://i.imgur.com/JF6wN7I.jpg"),
  Venus       : tryLoad("image/venus.jpg",   "https://i.imgur.com/T11xvFM.jpg"),
  Earth       : tryLoad("image/earth.jpg",   "https://i.imgur.com/7d0JbKj.jpg"),
  Mars        : tryLoad("image/mars.jpg",    "https://i.imgur.com/p0GNXWX.jpg"),
  Jupiter     : tryLoad("image/jupiter.jpg", "https://i.imgur.com/ifW2tnc.jpg"),
  Saturn      : tryLoad("image/saturn.jpg",  "https://i.imgur.com/PMkCyqM.jpg"),
  Uranus      : tryLoad("image/uranus.jpg",  "https://i.imgur.com/k5UxX3r.jpg"),
  Neptune     : tryLoad("image/neptune.jpg", "https://i.imgur.com/rbgEco8.jpg"),
};

// ---------- Sun mesh -------------------------------------------------------
const sun = new THREE.Mesh(
  new THREE.SphereGeometry(2, 64, 64),
  new THREE.MeshBasicMaterial({ map: textures.Sun })
);
scene.add(sun);

// ---------- Planet definitions --------------------------------------------
const planetsData = [
  { name: "Mercury", size: 0.3, distance: 3,  speed: 0.04  },
  { name: "Venus",   size: 0.5, distance: 5,  speed: 0.015 },
  { name: "Earth",   size: 0.5, distance: 7,  speed: 0.01  },
  { name: "Mars",    size: 0.4, distance: 9,  speed: 0.008 },
  { name: "Jupiter", size: 1.2, distance: 12, speed: 0.004 },
  {
    name: "Saturn",
    size: 1.0,
    distance: 15,
    speed: 0.003,
    ring: { inner: 1.3, outer: 2.0, texture: textures.SaturnRing },
  },
  { name: "Uranus",  size: 0.8, distance: 18, speed: 0.002 },
  {
    name: "Neptune",
    size: 0.8,
    distance: 21,
    speed: 0.0015,
    ring: { inner: 0.9, outer: 1.2, texture: textures.NeptuneRing },
  },
];

const orbitGroups  = [];
const orbitLines   = [];
const planetMeshes = [];
const orbitAngles  = Array(planetsData.length).fill(0);
const labels       = {};
const labelContainer = document.getElementById("labelContainer");

// ---------- Build planets & rings -----------------------------------------
planetsData.forEach((p, idx) => {
  // PBR material
  const mat = new THREE.MeshStandardMaterial({
    map: textures[p.name],
    roughness: 1,
    metalness: 0,
    envMapIntensity: 0.4,
  });
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(p.size, 48, 48),
    mat
  );

  // Orbit group (for revolution)
  const orbit = new THREE.Group();
  orbit.add(mesh);
  scene.add(orbit);
  orbitGroups.push({ group: orbit, speedRef: p, a: p.distance, b: p.distance * 0.8 });
  planetMeshes.push(mesh);

  // Orbit ellipse (toggleable)
  const pts = [];
  for (let t = 0; t <= Math.PI * 2; t += 0.05) {
    pts.push(
      new THREE.Vector3(
        p.distance * Math.cos(t),
        0,
        p.distance * 0.8 * Math.sin(t)
      )
    );
  }
  const line = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 })
  );
  line.visible = false;
  scene.add(line);
  orbitLines.push(line);

  // Planetary ring (NOW child of the planet, so it follows revolution)
  if (p.ring) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(p.ring.inner, p.ring.outer, 64),
      new THREE.MeshBasicMaterial({
        map: p.ring.texture,
        side: THREE.DoubleSide,
        transparent: true,
      })
    );
    ring.rotation.x = Math.PI / 2;
    mesh.add(ring);               
  }

  // Label (hover‑only)
  const lbl = document.createElement("div");
  lbl.className = "planet-label";
  lbl.textContent = p.name;
  lbl.style.display = "none";
  labelContainer.appendChild(lbl);
  labels[p.name] = lbl;
});

// ---------- Twinkling starfield -------------------------------------------
const starGeo = new THREE.BufferGeometry();
const starCnt = 1200;
const positions = new Float32Array(starCnt * 3);
for (let i = 0; i < starCnt; i++) {
  const r = THREE.MathUtils.randFloat(80, 400);
  const theta = Math.random() * Math.PI * 2;
  const phi = Math.acos(THREE.MathUtils.randFloatSpread(2));
  positions[i * 3]     = r * Math.sin(phi) * Math.cos(theta);
  positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
  positions[i * 3 + 2] = r * Math.cos(phi);
}
starGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
const starMat = new THREE.PointsMaterial({
  color: 0xffffff,
  size: 0.7,
  sizeAttenuation: true,
  transparent: true,
  opacity: 0.7,
});
const starField = new THREE.Points(starGeo, starMat);
scene.add(starField);

// ---------- Asteroid belt --------------------------------------------------
const asteroidGroup = new THREE.Group();
scene.add(asteroidGroup);
for (let i = 0; i < 200; i++) {
  const r = THREE.MathUtils.randFloat(10.5, 11.5);
  const a = Math.random() * Math.PI * 2;
  const rock = new THREE.Mesh(
    new THREE.SphereGeometry(
      THREE.MathUtils.randFloat(0.03, 0.07),
      6,
      6
    ),
    new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 1 })
  );
  rock.position.set(
    r * Math.cos(a),
    THREE.MathUtils.randFloat(-0.2, 0.2),
    r * Math.sin(a)
  );
  asteroidGroup.add(rock);
}

// ---------- Interaction: drag‑to‑pan --------------------------------------
let drag = false,
  mX = 0,
  mY = 0,
  tX = 0,
  tY = 0;
window.addEventListener("mousedown", () => (drag = true));
window.addEventListener("mouseup", () => (drag = false));
window.addEventListener("mousemove", (e) => {
  if (!drag) return;
  mX = (e.clientX / window.innerWidth - 0.5) * 2;
  mY = (e.clientY / window.innerHeight - 0.5) * 2;
});

// ---------- Control panel --------------------------------------------------
const panel = document.getElementById("control-panel");

// Global speed slider
let speedMultiplier = 1;
document.getElementById("speedMultiplier").addEventListener("input", (e) => {
  speedMultiplier = parseFloat(e.target.value);
});

// Orbit toggle
const orbitToggle = document.getElementById("orbitToggle");
orbitToggle.addEventListener("change", (e) =>
  orbitLines.forEach((l) => (l.visible = e.target.checked))
);

// Theme toggle
const themeBtn = document.getElementById("themeToggle");
let darkMode = true;
function applyTheme() {
  darkMode = !darkMode;
  document.body.classList.toggle("dark", darkMode);
  document.body.classList.toggle("light", !darkMode);
  scene.background = darkMode ? bgDark : bgLight;
  scene.environment = scene.background;
  renderer.setClearColor(darkMode ? 0x000000 : 0x1a1a1a);
  starMat.opacity = darkMode ? 0.7 : 0.2;
}
themeBtn.addEventListener("click", applyTheme);
applyTheme();

// Pause / Resume -----------------------------------------------------------
let paused = false;
let pauseBtn = document.getElementById("pauseResumeBtn");
if (!pauseBtn) {
  pauseBtn = document.createElement("button");
  pauseBtn.id = "pauseResumeBtn";
  pauseBtn.textContent = "Pause";
  pauseBtn.style.cssText =
    "padding:6px 10px;border:none;border-radius:6px;background:#333;color:#fff;cursor:pointer;font-weight:bold;";
  panel.appendChild(pauseBtn);
}
pauseBtn.onclick = () => {
  paused = !paused;
  pauseBtn.textContent = paused ? "Resume" : "Pause";
};

// ---------- Planet‑specific speed sliders ---------------------------------
let details = document.getElementById("planetSpeedDetails");
if (details) details.remove();
details = document.createElement("details");
details.id = "planetSpeedDetails";
details.style.marginTop = "10px";
details.style.color = "white";
const summary = document.createElement("summary");
summary.textContent = "Individual Speeds";
summary.style.cursor = "pointer";
details.appendChild(summary);
planetsData.forEach((p, idx) => {
  const row = document.createElement("div");
  row.style.cssText =
    "display:flex;align-items:center;gap:8px;margin:4px 0;";
  const lab = document.createElement("label");
  lab.textContent = p.name;
  lab.style.flex = "1";
  const rng = document.createElement("input");
  rng.type = "range";
  rng.min = 0;
  rng.max = (p.speed * 20).toFixed(3);
  rng.step = (p.speed / 10).toFixed(4);
  rng.value = p.speed;
  rng.style.flex = "2";
  rng.oninput = (e) => {
    const val = parseFloat(e.target.value);
    p.speed = val;
    orbitGroups[idx].speedRef.speed = val;
  };
  row.appendChild(lab);
  row.appendChild(rng);
  details.appendChild(row);
});
panel.appendChild(details);

// ---------- Raycaster (hover + click‑zoom) --------------------------------
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
window.addEventListener("mousemove", (e) => {
  mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
  mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
});

let zoomed = false,
  zTimeout = null;
window.addEventListener("click", () => {
  if (zoomed) return;
  raycaster.setFromCamera(mouse, camera);
  const hit = raycaster.intersectObjects(planetMeshes);
  if (!hit.length) return;
  const tgt = hit[0].object.position;
  zoomed = true;
  gsap.to(camera.position, {
    x: tgt.x,
    y: tgt.y + 1,
    z: tgt.z + 3,
    duration: 1.5,
    onUpdate: () => camera.lookAt(tgt),
  });
  clearTimeout(zTimeout);
  zTimeout = setTimeout(
    () =>
      gsap.to(camera.position, {
        x: 0,
        y: 0,
        z: 20,
        duration: 1.5,
        onUpdate: () => camera.lookAt(scene.position),
        onComplete: () => (zoomed = false),
      }),
    5000
  );
});

// ---------- Animation loop -------------------------------------------------
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const elapsed = clock.getElapsedTime();

  // twinkle
  starMat.opacity = darkMode
    ? 0.5 + 0.2 * Math.sin(elapsed * 2)
    : 0.15;

  if (!paused) {
    orbitGroups.forEach(({ group, speedRef, a, b }, i) => {
      orbitAngles[i] += speedRef.speed * speedMultiplier;
      const x = a * Math.cos(orbitAngles[i]);
      const z = b * Math.sin(orbitAngles[i]);
      const m = group.children[0]; 
      m.position.set(x, 0, z);
      m.rotation.y += 0.01;       
    });
    asteroidGroup.rotation.y += 0.001;
  }

  // drag camera (when not zoomed)
  tX += (mX - tX) * 0.1;
  tY += (mY - tY) * 0.1;
  if (!zoomed) {
    camera.position.x = tX * 10;
    camera.position.y = -tY * 6;
    camera.lookAt(scene.position);
  }

  // Hover labels
  raycaster.setFromCamera(mouse, camera);
  const hover = raycaster.intersectObjects(planetMeshes);
  let hIdx = -1;
  if (hover.length) hIdx = planetMeshes.indexOf(hover[0].object);
  planetsData.forEach((p, i) => {
    const lbl = labels[p.name];
    if (i === hIdx) {
      const v = planetMeshes[i]
        .position.clone()
        .project(camera);
      lbl.style.left = `${(v.x + 1) / 2 * innerWidth}px`;
      lbl.style.top = `${(-v.y + 1) / 2 * innerHeight}px`;
      lbl.style.display = "block";
    } else {
      lbl.style.display = "none";
    }
  });

  renderer.render(scene, camera);
}
animate();

window.addEventListener("resize", () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
