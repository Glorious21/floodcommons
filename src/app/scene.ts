// The 3D waterfront house. Loaded only when needed, so the rest of the app stays small.
// One scene unit is 100 cm, and y = 0 is outside ground level.
import {
  BoxGeometry, BufferAttribute, CanvasTexture, Color, CylinderGeometry, DirectionalLight, DoubleSide, ExtrudeGeometry,
  Fog, Group, HemisphereLight, MathUtils, Mesh, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera,
  PlaneGeometry, Scene, Shape, SphereGeometry, SRGBColorSpace, Vector3, WebGLRenderer,
  type BufferGeometry, type Object3D,
} from "three";

export interface SceneValues {
  flood: number;
  floor: number;
  socket: number;
  stilt: boolean;
  wall: string;
}
/** Where the house should sit inside a wide view, in pixels from the canvas corner. */
export interface Spot {
  x: number;
  y: number;
  width: number;
  height: number;
}
export type Anchors = Record<"flood" | "floor" | "socket", [number, number]>;

const WALL = 2.2;
const BED = -0.5;
const LOW_WATER = -0.2;
const HAZE = 0x3f9191;
const TILT = 0.115; // how far the wide view looks down

// Wall patterns, each drawn once when it is first chosen.
function drawWall(kind: string) {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const pen = canvas.getContext("2d")!;
  const fill = (color: string, x = 0, y = 0, w = size, h = size) => {
    pen.fillStyle = color;
    pen.fillRect(x, y, w, h);
  };
  if (kind === "brick" || kind === "sandcrete_block") {
    const brick = kind === "brick";
    const [w, h, joint] = brick ? [52, 24, 4] : [104, 52, 5];
    const tones = brick ? ["#b4583a", "#a84e33", "#bf6646"] : ["#cdc7b6", "#c3bdab", "#d6d1c2"];
    fill(brick ? "#d9c9b4" : "#a59f8e");
    for (let row = 0; row * h! < size; row++) {
      for (let i = -1; i * w! < size; i++) {
        fill(tones[(row * 7 + i * 5 + 5) % 3]!, i * w! + (row % 2 ? w! / 2 : 0), row * h!, w! - joint!, h! - joint!);
      }
    }
  } else if (kind === "timber") {
    const tones = ["#a8703f", "#9a6336", "#b57d4a", "#a06a3a"];
    for (let i = 0; i < 13; i++) {
      fill(tones[(i * 3) % 4]!, i * 40, 0, 40, size);
      fill("#5f3a1f", i * 40, 0, 4, size);
    }
  } else if (kind === "zinc_sheet") {
    for (let x = 0; x < size; x++) {
      const light = 178 + Math.round(Math.sin(x / 3.2) * 26);
      fill(`rgb(${light - 12},${light},${light + 2})`, x, 0, 1, size);
    }
    fill("rgba(181,103,63,.55)", 120, 0, 46, size);
  } else if (kind === "concrete") {
    fill("#bfc5c2");
    for (const y of [170, 340]) fill("#a4aba8", 0, y, size, 4);
  } else fill("#fbf4e4");
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export function createScene(
  canvas: HTMLCanvasElement,
  initial: SceneValues,
  still: boolean,
  onFrame: (anchors: Anchors) => void,
  wide = false,
) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  const camera = new PerspectiveCamera(26, 1, 0.1, 400);
  const world = new Group();
  scene.add(world);

  const paint = (color: number, roughness = 0.85) => new MeshStandardMaterial({ color, roughness });
  const ink = paint(0x0b2b2f);
  const wallPaint = paint(0xffffff);
  const walls = new Map<string, CanvasTexture>();
  let wallShown: string | null = null;
  const band = paint(0x1f9c93);
  const coral = paint(0xee5a3a);
  const timber = paint(0x7b4a2d);
  const yellow = paint(0xffc629, 0.5);
  const white = paint(0xffffff);

  function add(geometry: BufferGeometry, material: MeshStandardMaterial, parent: Object3D, x = 0, y = 0, z = 0) {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  const box = (w: number, h: number, d: number) => new BoxGeometry(w, h, d);

  const haze = new Fog(HAZE);
  if (wide) {
    // Open lagoon: a sloping plot of land, the lagoon bed, and neighbours on stilts fading into haze
    scene.fog = haze;
    add(new CylinderGeometry(3.4, 4.3, 0.7, 40), paint(0xb5603a), world, 0, -0.35, -1).scale.z = 0.68;
    const bed = add(new PlaneGeometry(400, 400), paint(0x0a4a50), scene, 0, -0.7, 0);
    bed.rotation.x = -Math.PI / 2;
    const roofShape = new Shape();
    roofShape.moveTo(-1.25, 0);
    roofShape.lineTo(1.25, 0);
    roofShape.lineTo(0, 0.8);
    const farRoof = new ExtrudeGeometry(roofShape, { depth: 3, bevelEnabled: false });
    const farBody = box(2.5, 1.5, 1.9);
    const farPost = box(0.12, 2, 0.12);
    const farWalls = [paint(0x8a6a4c), paint(0x5f8f8c), paint(0xa39a86)];
    const farZinc = paint(0x9fb0ae);
    const neighbours = [
      // x, z, turn, size
      [-6.2, -34, 0.35, 1], [-9.8, -42, -0.3, 1.15], [-22, -46, 0.2, 1], [-27, -44, -0.2, 1.2],
      [-1.6, -46, -0.15, 1.1], [7.4, -30, -0.45, 0.95], [11.5, -38, 0.25, 1.2], [17, -44, -0.1, 1],
    ] as const;
    neighbours.forEach(([x, z, angle, size], i) => {
      const home = new Group();
      home.position.set(x, 0, z);
      home.rotation.y = angle;
      home.scale.set(size, size * (i % 2 ? 0.9 : 1.05), size);
      scene.add(home);
      add(farBody, farWalls[i % 3]!, home, 0, 1.95, 0);
      for (const wx of [-0.7, 0.75]) add(box(0.5, 0.6, 0.04), ink, home, wx, 2, 0.95);
      add(farRoof, farZinc, home, -1.5, 2.7, 0).rotation.y = Math.PI / 2;
      for (const px of [-1.1, 0, 1.1]) for (const pz of [-0.8, 0.8]) add(farPost, timber, home, px, 0.3, pz);
    });
  } else {
    // Land, and the lagoon channel in front of it
    add(box(5.6, 0.7, 3.6), paint(0xa9502c), world, 0, -0.35, -0.9);
    add(box(5.6, 0.2, 1.8), paint(0x6d3a25), world, 0, -0.6, 1.8);
    add(box(5.3, 0.02, 3.3), paint(0xc96f3f), world, 0, 0.005, -0.95);
  }

  // House
  const house = new Group();
  house.position.set(0.1, 0, -0.95);
  world.add(house);
  const plinth = add(box(2.95, 1, 2.35), paint(0xb9b3a4), house);
  const stilts = new Group();
  house.add(stilts);
  for (const x of [-1.3, -0.43, 0.43, 1.3]) {
    for (const z of [-1, 1]) add(new CylinderGeometry(0.06, 0.07, 1, 8), timber, stilts, x, 0.5, z);
  }
  const steps = new Group();
  house.add(steps);
  [0.75, 0.5, 0.25].forEach((h, i) => add(box(0.7, h, 0.2), timber, steps, -0.6, h / 2, 1.27 + i * 0.2));

  const body = new Group();
  house.add(body);
  const deck = add(box(3, 0.07, 2.4), timber, body, 0, -0.035, 0);
  add(box(2.6, WALL, 2), wallPaint, body, 0, WALL / 2, 0);
  const stripe = add(box(2.62, 0.55, 2.02), band, body, 0, 0.275, 0);
  add(box(0.66, 1.46, 0.04), white, body, -0.6, 0.73, 1.01);
  add(box(0.54, 1.38, 0.06), coral, body, -0.6, 0.69, 1.02);
  add(new SphereGeometry(0.03, 8, 8), yellow, body, -0.42, 0.7, 1.07);
  const windowAt = (parent: Group, x: number) => {
    add(box(0.62, 0.68, 0.04), white, parent, x, 1.35, 1.01);
    add(box(0.5, 0.56, 0.05), ink, parent, x, 1.35, 1.015);
    for (const side of [-1, 1]) {
      const shutter = add(box(0.27, 0.6, 0.03), band, parent, x + side * 0.42, 1.35, 1.08);
      shutter.rotation.y = side * -0.5;
    }
  };
  windowAt(body, 0.45);
  const sideWindow = new Group();
  sideWindow.rotation.y = Math.PI / 2;
  sideWindow.position.x = 0.3;
  body.add(sideWindow);
  windowAt(sideWindow, 0);

  // Corrugated zinc roof, a few sheets rusted
  const slope = Math.hypot(1.25, 0.75);
  const sheet = new PlaneGeometry(3.15, slope, 126, 1);
  const points = sheet.getAttribute("position");
  const shades = new Float32Array(points.count * 3);
  const zinc = new Color(0xc7d0cd);
  const rust = new Color(0xb5673f);
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i);
    points.setZ(i, Math.sin(x * 52) * 0.018);
    const n = Math.floor((x + 1.6) / 0.35);
    const shade = n === 2 || n === 6 ? zinc.clone().lerp(rust, 0.75) : zinc.clone().multiplyScalar(n % 2 ? 1 : 0.93);
    shade.toArray(shades, i * 3);
  }
  sheet.setAttribute("color", new BufferAttribute(shades, 3));
  sheet.computeVertexNormals();
  const roofPaint = new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: 0.5, metalness: 0.25 });
  for (const turn of [0, Math.PI]) {
    const half = new Group();
    half.rotation.y = turn;
    const roof = add(sheet, roofPaint, half, 0, WALL + 0.26, 0.625);
    roof.rotation.x = -Math.atan2(1.25, 0.75);
    body.add(half);
  }
  const triangle = new Shape();
  triangle.moveTo(-1, 0);
  triangle.lineTo(1, 0);
  triangle.lineTo(0, 0.6);
  const gable = new ExtrudeGeometry(triangle, { depth: 0.04, bevelEnabled: false });
  for (const x of [-1.3, 1.26]) add(gable, coral, body, x, WALL, 0).rotation.y = Math.PI / 2;

  // The lowest electrical point: a meter box on the front wall
  const meter = add(box(0.24, 0.3, 0.1), yellow, house, 1.08, 0.5, 1.06);
  add(box(0.14, 0.1, 0.02), ink, meter, 0, 0.04, 0.055);

  // Water level staff, marked every 25 cm
  for (let i = 0; i < 10; i++) add(box(0.15, 0.25, 0.07), i % 2 ? white : ink, world, -2.35, i * 0.25 + 0.125, 1.15);
  add(box(0.08, 0.6, 0.05), ink, world, -2.35, -0.25, 1.15);

  // Jetty
  add(box(0.7, 0.06, 1.5), timber, world, 2.1, 0.05, 1.5);
  for (const x of [1.8, 2.4]) for (const z of [1.1, 2.15]) add(new CylinderGeometry(0.045, 0.045, 0.75, 8), timber, world, x, -0.2, z);

  // Palm
  const palm = new Group();
  palm.position.set(2.2, 0, -2.2);
  world.add(palm);
  add(new CylinderGeometry(0.06, 0.1, 2.9, 8), timber, palm, 0, 1.45, 0).rotation.z = -0.05;
  const leaf = new PlaneGeometry(1.25, 0.26, 8, 1);
  const leafPoints = leaf.getAttribute("position");
  for (let i = 0; i < leafPoints.count; i++) {
    const t = leafPoints.getX(i) / 1.25 + 0.5;
    leafPoints.setXYZ(i, t * 1.25, 0.28 * t - 0.85 * t * t, leafPoints.getY(i) * Math.sin(Math.PI * (0.12 + t * 0.85)));
  }
  leaf.computeVertexNormals();
  const green = new MeshStandardMaterial({ color: 0x1d7a4f, side: DoubleSide, roughness: 0.8 });
  for (let i = 0; i < 9; i++) add(leaf, green, palm, 0.07, 2.88, 0).rotation.y = (i / 9) * Math.PI * 2;

  // Canoe: it floats, so it rises with the water
  const canoe = new Group();
  world.add(canoe);
  const hullPaint = new MeshStandardMaterial({ color: 0x5a3220, side: DoubleSide, roughness: 0.8 });
  const hull = add(new SphereGeometry(1, 28, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), hullPaint, canoe, 0, 0.14, 0);
  hull.scale.set(0.95, 0.25, 0.23);
  const inside = add(new CylinderGeometry(1, 1, 0.01, 28), timber, canoe, 0, 0.06, 0);
  inside.scale.set(0.88, 1, 0.2);
  for (const x of [-0.4, 0.25]) add(box(0.1, 0.03, 0.4), yellow, canoe, x, 0.14, 0);

  // Water
  const waterShape = wide ? new PlaneGeometry(2, 2, 72, 72).rotateX(-Math.PI / 2) : new BoxGeometry(5.58, 1, 5.38, 28, 1, 28);
  const waterPoints = waterShape.getAttribute("position");
  const isTop = Array.from({ length: waterPoints.count }, (_, i) => wide || waterPoints.getY(i) > 0);
  // The open lagoon has fine ripples near the house and wide, flat water far away.
  const spread = (v: number) => v * 9 + v ** 7 * 190;
  const calm = Array.from({ length: waterPoints.count }, (_, i) => {
    if (!wide) return 1;
    const x = spread(waterPoints.getX(i));
    const z = spread(waterPoints.getZ(i));
    waterPoints.setXYZ(i, x, 0, z);
    return MathUtils.clamp(1.6 - Math.hypot(x, z) / 10, 0, 1);
  });
  const water = new Mesh(
    waterShape,
    new MeshStandardMaterial({ color: 0x14a0be, transparent: true, opacity: 0.87, roughness: 0.18, metalness: 0.1, depthWrite: false }),
  );
  water.receiveShadow = true;
  water.frustumCulled = false;
  world.add(water);
  const wave = (x: number, z: number, t: number) =>
    0.016 * Math.sin(x * 2.1 + t * 1.3) + 0.013 * Math.sin(z * 2.7 - t * 1.1) + 0.008 * Math.sin((x + z) * 4.3 + t * 2);

  scene.add(new HemisphereLight(0xfff4d6, 0x2a6f70, 1.9));
  const sun = new DirectionalLight(0xfff1d0, 2.7);
  sun.position.set(-4, 7, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 6, bottom: -4, near: 1, far: 20 });
  scene.add(sun);

  let target = initial;
  const now = { flood: initial.flood / 100, floor: initial.floor / 100, socket: initial.socket / 100 };
  let turn = -0.5;
  let turnTarget = -0.5;
  let width = 1;
  let height = 1;
  let spot: Spot | null = null;
  let last = 0;
  let running = false;

  const project = (point: Vector3): [number, number] => {
    world.localToWorld(point).project(camera);
    return [((point.x + 1) / 2) * width, ((1 - point.y) / 2) * height];
  };

  function draw(time: number) {
    const t = time / 1000;
    const step = still ? 1 : 1 - Math.exp(-Math.min(t - last, 0.1) * 6);
    last = t;
    let moving = false;
    for (const key of ["flood", "floor", "socket"] as const) {
      const goal = target[key] / 100;
      now[key] = MathUtils.lerp(now[key], goal, step);
      if (Math.abs(now[key] - goal) < 0.001) now[key] = goal;
      else moving = true;
    }
    turn = MathUtils.lerp(turn, turnTarget, still ? 1 : step);
    if (Math.abs(turn - turnTarget) > 0.001) moving = true;
    world.rotation.y = turn + (still ? 0 : Math.sin(t * 0.25) * 0.05);

    if (wallShown !== target.wall) {
      wallShown = target.wall;
      if (!walls.has(wallShown)) walls.set(wallShown, drawWall(wallShown));
      wallPaint.map = walls.get(wallShown)!;
      wallPaint.needsUpdate = true;
      stripe.visible = ["", "other", "concrete"].includes(wallShown);
    }
    const raised = Math.max(now.floor, 0.001);
    plinth.visible = !target.stilt;
    plinth.scale.y = raised;
    plinth.position.y = raised / 2;
    stilts.visible = target.stilt;
    stilts.scale.y = raised;
    deck.visible = target.stilt;
    steps.visible = now.floor > 0.04;
    steps.scale.y = raised;
    body.position.y = raised;
    meter.position.y = Math.min(now.socket, now.floor + WALL - 0.15);

    // With no flood the lagoon sits below the land. It meets the true level by 6 cm.
    const level = MathUtils.lerp(LOW_WATER, now.flood, Math.min(now.flood / 0.06, 1));
    const clock = still ? 0 : t;
    for (let i = 0; i < waterPoints.count; i++) {
      waterPoints.setY(i, isTop[i] ? level + calm[i]! * wave(waterPoints.getX(i), waterPoints.getZ(i), clock) : BED);
    }
    waterPoints.needsUpdate = true;
    waterShape.computeVertexNormals();
    canoe.position.set(0.35, level + wave(0.35, 1.95, clock), 1.95);
    canoe.rotation.set(Math.sin(clock * 1.2) * 0.05, 0.12, Math.sin(clock * 0.9) * 0.03);

    const top = Math.max(now.floor + WALL + 0.75, now.flood + 0.3);
    const half = Math.tan(MathUtils.degToRad(camera.fov / 2));
    if (wide && spot) {
      // Size the house to its spot, then shift the picture so the house lands there.
      const perPixel = Math.max(4.7 / spot.height, 6.7 / spot.width);
      const distance = (perPixel * height) / 2 / half;
      const middle = 1.35;
      camera.position.set(0, middle + distance * TILT, distance);
      camera.lookAt(0, middle, 0);
      haze.near = distance + 4;
      haze.far = distance + 62;
    } else {
      const distance = Math.max((top + 2.5) / 2 / half, 3.75 / (half * camera.aspect)) + 2.4;
      const middle = (top - 1.3) / 2;
      camera.position.set(0, middle + distance * 0.3, distance * 0.954);
      camera.lookAt(0, middle, 0);
    }
    scene.updateMatrixWorld();
    renderer.render(scene, camera);
    onFrame({
      flood: project(new Vector3(-2.1, level, 2.69)),
      floor: project(new Vector3(1.6, now.floor, 0.25)),
      socket: project(new Vector3(1.18, meter.position.y, 0.15)),
    });
    if (still && !moving) stop();
  }
  function stop() {
    running = false;
    renderer.setAnimationLoop(null);
  }
  function start() {
    if (running) return;
    running = true;
    last = performance.now() / 1000;
    renderer.setAnimationLoop(draw);
  }

  return {
    start,
    stop,
    set(values: SceneValues) {
      target = values;
      if (still) start();
    },
    rotate(by: number) {
      turnTarget = MathUtils.clamp(turnTarget + by, -1.3, 0.6);
      if (still) start();
    },
    resize(w: number, h: number, place?: Spot) {
      width = w;
      height = h;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, wide ? 1.5 : 1.75));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      if (place) {
        spot = place;
        const x = place.x + place.width / 2;
        const y = place.y + place.height / 2;
        camera.setViewOffset(w, h, w / 2 - x, h / 2 - y, w, h);
        // The sky is a plain gradient that meets the haze at the horizon.
        const horizon = y - (TILT * h) / 2 / Math.tan(MathUtils.degToRad(camera.fov / 2));
        canvas.style.background = `linear-gradient(#075057, #${HAZE.toString(16)} ${Math.max(horizon, 0)}px)`;
      }
      camera.updateProjectionMatrix();
      if (still) start();
    },
    dispose() {
      stop();
      scene.traverse((item) => {
        if (item instanceof Mesh) {
          item.geometry.dispose();
          item.material.dispose();
        }
      });
      walls.forEach((texture) => texture.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
