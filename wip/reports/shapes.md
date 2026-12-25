# Shapes of houses and buildings (work in progress)

## Patch needed in src/places/engine.js (2 lines; without it destinations get no new shapes)
```diff
 import { coverChunk } from '../ground-cover.js';
+import { dressStreet } from '../facades.js';
@@ makeChunk(k)
     this.made.populate?.(f);
+    dressStreet(f);
     this.plant(f);
```
Files: src/facades-street.js, src/facades-variants.js, src/facades-pieces.js (new); src/facades.js, src/facades-shader.js.
