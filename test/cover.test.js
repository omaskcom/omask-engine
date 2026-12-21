import test from "node:test";
import assert from "node:assert/strict";
import { toBox, coverPixels, fitScale } from "../src/cover.js";

test("boxes round outwards, work in any drag direction and stay inside the image", () => {
  assert.deepEqual(toBox(10.2, 20.9, 30.1, 40, 100, 100), { x: 10, y: 20, w: 21, h: 20 });
  assert.deepEqual(toBox(30.1, 40, 10.2, 20.9, 100, 100), { x: 10, y: 20, w: 21, h: 20 });
  assert.deepEqual(toBox(-50, -50, 500, 500, 100, 80), { x: 0, y: 0, w: 100, h: 80 });
});

for (const style of ["solid", "mosaic"]) {
  test(`${style} covers every pixel and is fully opaque`, () => {
    for (const [w, h] of [[1, 1], [13, 7], [120, 31]]) {
      const px = coverPixels(w, h, { style, cell: 12, seed: 5 });
      assert.equal(px.length, w * h * 4);
      for (let i = 3; i < px.length; i += 4) assert.equal(px[i], 255);
    }
  });
}

test("the mosaic is stable for a seed and different between seeds", () => {
  const make = (seed) => coverPixels(60, 24, { style: "mosaic", cell: 12, seed });
  assert.deepEqual(make(1), make(1));
  assert.notDeepEqual(make(1), make(2));
});

test("large photos are scaled under the pixel limit, others are untouched", () => {
  assert.equal(fitScale(4000, 3000), 1);
  const s = fitScale(8064, 6048);
  assert.ok(Math.floor(8064 * s) * Math.floor(6048 * s) <= 16_777_216);
});
