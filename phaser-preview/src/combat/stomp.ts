// Treat the enemy's upper hitbox as a level edge, independent of its sprite frame.
// A forgiving 10px tolerance covers a patrol's movement between physics samples.
export function crossesEnemyTop(
  player: { x: number; y: number; width: number; height: number; prev: { y: number }; velocity: { y: number } },
  enemy: { x: number; y: number; width: number },
): boolean {
  const feet = player.y + player.height;
  const previousFeet = player.prev.y + player.height;
  const overlap = Math.min(player.x + player.width, enemy.x + enemy.width) - Math.max(player.x, enemy.x);
  return player.velocity.y > 0 && feet >= enemy.y && previousFeet <= enemy.y + 10 && overlap >= 4;
}
