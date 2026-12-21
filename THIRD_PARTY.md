# Coastal Home credits and licenses

Wenhao Yu releases the original code, illustrations, rendered cabin previews, baked lighting and audio under the [MIT license](LICENSE). The SVG prints and opening views were made for this project. The two instrumental loops (`shore` and `dusk`) and the `surf` ambience were synthesized from notes and generated noise with the original site's `scripts/audio/score.py`.

## Models, materials and skies

[Poly Haven](https://polyhaven.com/license) provides these assets under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). See [the model inventory](public/models/SOURCES.md) for the eleven GLB files and their source meshes.

| Files in `public/finishes/` | Original asset |
| --- | --- |
| `white_maple_veneer_Diffuse.webp` | [White Maple Veneer](https://polyhaven.com/a/white_maple_veneer) |
| `ash_veneer_Diffuse.webp`, `ash_veneer_nor_gl.webp` | [Ash Veneer](https://polyhaven.com/a/ash_veneer) |
| `rough_linen_nor_gl.webp` | [Rough Linen](https://polyhaven.com/a/rough_linen) |
| `coast_sand_02_Diffuse.webp`, `coast_sand_02_nor_gl.webp` | [Coast Sand 02](https://polyhaven.com/a/coast_sand_02) |
| `kloofendal_48d_partly_cloudy.webp` | [Kloofendal 48d Partly Cloudy](https://polyhaven.com/a/kloofendal_48d_partly_cloudy) |
| `evening_road_01.webp` | [Evening Road 01](https://polyhaven.com/a/evening_road_01) |

## Browser code

### Three.js 0.187.0

The [Three.js distribution](https://github.com/mrdoob/three.js/tree/r187) includes `GLTFLoader`, `SkeletonUtils`, `BufferGeometryUtils`, `RoundedBoxGeometry`, `RoomEnvironment` and `FullScreenQuad`.

```text
The MIT License

Copyright © 2010-2026 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

### Earcut 3.0.2

Three.js uses [Mapbox Earcut](https://github.com/mapbox/earcut/blob/v3.0.2/LICENSE) to triangulate the camper shell.

```text
ISC License

Copyright (c) 2024, Mapbox

Permission to use, copy, modify, and/or distribute this software for any purpose
with or without fee is hereby granted, provided that the above copyright notice
and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND
FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS
OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER
TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF
THIS SOFTWARE.
```

### Vite 7.3.2

[Vite](https://github.com/vitejs/vite/tree/v7.3.2) emits module preloading helpers in the production build.

```text
MIT License

Copyright (c) 2019-present, VoidZero Inc. and Vite contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
