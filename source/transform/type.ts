/**
 * A 2D affine transform in tiny-skia's layout (f32): a point (x, y) becomes (sx·x + kx·y + tx, ky·x + sy·y + ty).
 */
export interface Transform {
  sx: number;
  ky: number;
  kx: number;
  sy: number;
  tx: number;
  ty: number;
}
