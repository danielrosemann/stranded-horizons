// Kampagne 3 step 3: physics chaos lite. Props are pushable, explosions
// throw everything, NPCs ragdoll-lite on hit. No invisible walls.
export function pushProp(prop, dx, dy, force = 1) {
  prop.vx = (prop.vx ?? 0) + dx * force;
  prop.vy = (prop.vy ?? 0) + dy * force;
  return prop;
}
export function explodeAt(x, y, radius, entities, force = 420) {
  let hit = 0;
  for (const e of entities) {
    const dx = e.x - x, dy = e.y - y, d = Math.hypot(dx, dy) || 1;
    if (d <= radius) { e.vx = (e.vx ?? 0) + (dx / d) * force * (1 - d / radius); e.vy = (e.vy ?? 0) + (dy / d) * force * (1 - d / radius); e.ragdollUntil = Date.now() + 900; hit++; }
  }
  return hit;
}
export function tickProps(props, dt, friction = 0.86) {
  for (const p of props) { p.x += (p.vx ?? 0) * dt; p.y += (p.vy ?? 0) * dt; p.vx *= friction; p.vy *= friction; }
  return props;
}
