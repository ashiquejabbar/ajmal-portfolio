// The living (cursor-following) portrait: frames in /public/img/living-grid, built from Flow head-sweep clips.
// Three rows of head tilt (r0 looking up, r1 straight, r2 looking down), each a left → right sweep.
import manifest from "../../public/img/living-grid/manifest.json";

export const living = {
  base: "/img/living-grid",
  count: manifest.count,
  center: manifest.center,
  rows: manifest.rows,
  centerRow: manifest.centerRow,
  version: manifest.v,
  alt: "Ajmal Yaseen in a plaid shirt and sunglasses, smiling",
};
