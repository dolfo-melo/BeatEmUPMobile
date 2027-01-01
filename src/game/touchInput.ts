export function joystickKeys(x: number, y: number, radius: number) {
  const keys: string[] = [];
  if (radius <= 0) return keys;
  const threshold = radius * .28;
  if (x > threshold) keys.push('KeyD');
  if (x < -threshold) keys.push('KeyA');
  if (y > threshold) keys.push('KeyS');
  if (y < -threshold) keys.push('KeyW');
  return keys;
}
export function combinedKeys(pointers: ReadonlyMap<number, readonly string[]>) {
  return new Set(Array.from(pointers.values()).flat());
}
