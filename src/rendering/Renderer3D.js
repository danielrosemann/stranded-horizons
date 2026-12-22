import { queryByKind } from '../core/EntityStore.js';
import { buildingSprite, hanauGroundTexture } from './SpriteFactory.js';

// Renderer3D: real Three.js mode (?renderer=3d), the GTA-demo step.
// Three.js loads from CDN only in this mode, so the default game stays
// dependency-free; if the CDN fails, main.js falls back to 2.5D.
// Same sim state, boxes for buildings/actors, angled follow camera.
export async function createRenderer3D(canvas) {
  const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a0d20);
  scene.fog = new THREE.Fog(0x0a0d20, 700, 1600);
  const camera = new THREE.PerspectiveCamera(50, 1, 1, 3000);

  scene.add(new THREE.AmbientLight(0x8899cc, 0.85));
  const moon = new THREE.DirectionalLight(0xbfd4ff, 1.6);
  moon.position.set(300, 500, 200);
  scene.add(moon);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(4000, 4000),
    new THREE.MeshStandardMaterial({ color: 0x141830 })
  );
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  let groundKey = null;
  function syncGround(state) {
    const key = state.arena && state.arena.map ? `hanau:${state.world.width}x${state.world.height}` : 'plain';
    if (key === groundKey) return;
    groundKey = key;
    if (state.arena && state.arena.map) {
      const tex = new THREE.CanvasTexture(hanauGroundTexture(state.arena.map));
      tex.colorSpace = THREE.SRGBColorSpace;
      ground.material = new THREE.MeshStandardMaterial({ map: tex });
      ground.scale.set(state.world.width / 4000, state.world.height / 4000, 1);
      ground.position.set(state.world.width / 2, 0, state.world.height / 2);
    } else {
      ground.material = new THREE.MeshStandardMaterial({ color: 0x141830 });
      ground.scale.set(1, 1, 1);
      ground.position.set(0, 0, 0);
    }
  }

  const meshes = new Map();
  let arenaKey = null;
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const sphereGeo = new THREE.SphereGeometry(1, 14, 12);

  function syncBuildings(state) {
    const key = state.arena ? `${state.arena.seed}:${state.arena.buildings.length}:${state.world.width}` : 'none';
    if (key === arenaKey) return;
    arenaKey = key;
    for (const [id, mesh] of meshes) {
      if (id.startsWith('building:')) { scene.remove(mesh); meshes.delete(id); }
    }
    if (!state.arena) return;
    state.arena.buildings.forEach((b, i) => {
      const tex = new THREE.CanvasTexture(buildingSprite(b));
      tex.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        emissive: new THREE.Color().setHSL(0.11, 0.8, 0.05 * b.litRatio),
        emissiveMap: tex
      });
      const mesh = new THREE.Mesh(boxGeo, mat);
      mesh.scale.set(b.w, b.height * 2.2, b.h);
      mesh.position.set(b.x + b.w / 2, b.height * 1.1, b.y + b.h / 2);
      scene.add(mesh);
      meshes.set(`building:${i}`, mesh);
    });
  }

  function upsert(id, geo, color, x, y, z, sx, sy, sz) {
    let mesh = meshes.get(id);
    if (!mesh) {
      mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color }));
      scene.add(mesh);
      meshes.set(id, mesh);
    }
    mesh.material.color.set(color);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    return mesh;
  }

  const enemyColors = { basic: 0xf06595, fast: 0xffe066, tank: 0x74c0fc, ranged: 0x63e6be, exploder: 0xff922b };

  function render(state) {
    renderer.setSize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight, false);
    camera.aspect = renderer.domElement.width / renderer.domElement.height;
    camera.updateProjectionMatrix();
    syncGround(state);
    syncBuildings(state);
    const seen = new Set();
    const p = state.player;
    seen.add('player');
    upsert('player', boxGeo, 0x4dabf7, p.position.x, 26, p.position.y, 30, 52, 30);
    for (const e of queryByKind(state.store, 'enemy')) {
      seen.add(e.id);
      const flash = state.timeMs < e.data.hitFlashUntilMs;
      upsert(e.id, sphereGeo, flash ? 0xffffff : (enemyColors[e.typeId] || 0xff0000),
        e.position.x, e.radius, e.position.y, e.radius, e.radius, e.radius);
    }
    for (const ped of queryByKind(state.store, 'pedestrian')) {
      seen.add(ped.id);
      upsert(ped.id, boxGeo, new THREE.Color().setHSL(ped.data.hue / 360, 0.6, 0.55).getHex(),
        ped.position.x, 18, ped.position.y, 16, 36, 16);
    }
    for (const car of queryByKind(state.store, 'car')) {
      seen.add(car.id);
      const horiz = Math.abs(car.data.vx) > Math.abs(car.data.vy);
      upsert(car.id, boxGeo, new THREE.Color().setHSL(car.data.hue / 360, 0.55, 0.45).getHex(),
        car.position.x, 14, car.position.y, horiz ? 68 : 34, 28, horiz ? 34 : 68);
    }
    for (const bus of queryByKind(state.store, 'bus')) {
      seen.add(bus.id);
      const horiz = Math.abs(Math.cos(bus.data.heading || 0)) > 0.5;
      upsert(bus.id, boxGeo, 0xe8ecf2, bus.position.x, 22, bus.position.y, horiz ? 92 : 40, 44, horiz ? 40 : 92);
    }
    for (const pr of queryByKind(state.store, 'projectile')) {
      seen.add(pr.id);
      upsert(pr.id, sphereGeo, pr.data.faction === 'enemy' ? 0xff6b6b : 0xffe066,
        pr.position.x, 24, pr.position.y, 6, 6, 6);
    }
    for (const [id, mesh] of meshes) {
      if (!id.startsWith('building:') && !seen.has(id)) { scene.remove(mesh); meshes.delete(id); }
    }
    const shake = state.run.shake || 0;
    camera.position.set(
      p.position.x + (Math.random() - 0.5) * shake,
      620,
      p.position.y + 460 + (Math.random() - 0.5) * shake
    );
    camera.lookAt(p.position.x, 0, p.position.y);
    renderer.render(scene, camera);
  }

  // Correct mouse aim: raycast the screen point onto the ground plane.
  function screenToWorld(sx, sy) {
    const rect = canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((sx - rect.left) / rect.width) * 2 - 1,
      -((sy - rect.top) / rect.height) * 2 + 1
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, camera);
    const t = -ray.ray.origin.y / ray.ray.direction.y;
    if (!Number.isFinite(t) || t < 0) return null;
    const hit = ray.ray.origin.clone().add(ray.ray.direction.clone().multiplyScalar(t));
    return { x: hit.x, y: hit.z };
  }

  return { render, name: '3d', screenToWorld };
}
