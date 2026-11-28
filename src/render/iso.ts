/** Projection isométrique : une tuile fait TW × TH pixels à zoom 1. */
export const TW = 64;
export const TH = 32;

export function isoX(x: number, y: number): number {
  return (x - y) * (TW / 2);
}
export function isoY(x: number, y: number): number {
  return (x + y) * (TH / 2);
}

/** Caméra : centre en coordonnées de tuile, zoom, taille de l'écran (px CSS). */
export class Camera {
  x = 32;
  y = 32;
  zoom = 1;
  vw = 800;
  vh = 600;
  minZoom = 0.35;
  maxZoom = 2.6;

  toScreen(tx: number, ty: number): { x: number; y: number } {
    return {
      x: (isoX(tx, ty) - isoX(this.x, this.y)) * this.zoom + this.vw / 2,
      y: (isoY(tx, ty) - isoY(this.x, this.y)) * this.zoom + this.vh / 2,
    };
  }

  /** Coordonnées de tuile (fractionnaires) sous un point de l'écran. */
  toTile(sx: number, sy: number): { x: number; y: number } {
    const wx = (sx - this.vw / 2) / this.zoom + isoX(this.x, this.y);
    const wy = (sy - this.vh / 2) / this.zoom + isoY(this.x, this.y);
    const a = wx / (TW / 2);
    const b = wy / (TH / 2);
    return { x: (a + b) / 2, y: (b - a) / 2 };
  }

  zoomAt(sx: number, sy: number, factor: number): void {
    const before = this.toTile(sx, sy);
    this.zoom = Math.max(this.minZoom, Math.min(this.maxZoom, this.zoom * factor));
    const after = this.toTile(sx, sy);
    this.x += before.x - after.x;
    this.y += before.y - after.y;
  }

  panBy(dxPx: number, dyPx: number): void {
    const a = -dxPx / this.zoom / (TW / 2);
    const b = -dyPx / this.zoom / (TH / 2);
    this.x += (a + b) / 2;
    this.y += (b - a) / 2;
  }

  clamp(size: number): void {
    this.x = Math.max(0, Math.min(size, this.x));
    this.y = Math.max(0, Math.min(size, this.y));
  }
}
