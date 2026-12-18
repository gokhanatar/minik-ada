/**
 * Screen ray -> ground point (m). First the y = 0 plane, then settled onto the terrain height with a few fixed-point
 * iterations (on stepped terrain, the top of the tapped step). Pure.
 */
export interface RayLike {
  o: { x: number; y: number; z: number };
  d: { x: number; y: number; z: number };
}

export function groundHit(ray: RayLike, heightAt: (x: number, z: number) => number): { x: number; z: number } | null {
  if (ray.d.y > -1e-4) return null;
  let h = 0;
  let x = 0;
  let z = 0;
  for (let i = 0; i < 4; i++) {
    const t = (h - ray.o.y) / ray.d.y;
    if (t < 0) return null;
    x = ray.o.x + ray.d.x * t;
    z = ray.o.z + ray.d.z * t;
    const nh = heightAt(x, z);
    if (Math.abs(nh - h) < 1e-3) break;
    h = nh;
  }
  return { x, z };
}
