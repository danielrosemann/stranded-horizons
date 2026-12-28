// Kampagne 3 step 4: NPC panic / filming / police by heat level.
export function npcReaction(npc, player, heat) {
  const d = Math.hypot(npc.x - player.x, npc.y - player.y);
  if (npc.role === 'police') return heat >= 3 ? 'pursue' : heat >= 1 ? 'watch' : 'patrol';
  if (d < 90 && heat >= 2) return 'panic';
  if (d < 220 && heat >= 1) return 'film';
  return 'ambient';
}
export function heatResponse(heat) {
  if (heat >= 5) return ['roadblock', 'pursuit'];
  if (heat >= 3) return ['pursuit'];
  if (heat >= 1) return ['patrol'];
  return [];
}
