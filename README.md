# Monument to Tolik — Building Monuments (Day 11)

An interactive 3D web experience built for Day 11 (**"Building monuments"**) of [Advent of AI Slop](https://advent-of-slop.quesma.com).

Watch a crew of 14 human builders, wheelbarrows, steel-pipe scaffolding, and a lattice tower crane construct a monumental dog-treat statue of **Tolik** on an open sunlit meadow—using 2,456 individual sculpted dog treats (honey-oat bone biscuits, carob wafers, organic kibble nuggets, yogurt-frosted muzzle & paw treats, smoked jerky plinth beams, a blueberry-glazed collar, and a purple bone tag), while real-life Tolik trots around the field supervising.

## Controls

- **Timeline & Phase Pills**: Scrub anywhere from surveying the field (`0%`) through plinth, paws, saddle & tail, collar/snout/ears, and scaffolding removal/grand unveiling (`100%`).
- **Playback**: Play/Pause, `1x / 2x / 5x` speed, Rebuild, **Toss Treats!** celebration burst, and procedural Web Audio sound toggle.
- **Camera**: Drag to orbit, scroll to zoom, or switch between **Wide Field**, **Builders**, **Tolik Cam**, and **Orbit** turntable presets.

## Sources

- [Three.js](https://threejs.org/) (`three` v0.187.0, including `OrbitControls` and physical atmospheric `Sky`) — MIT License.
- All 3D dog treat geometries, baked biscuit/oat/jerky/meadow textures, wildflower foliage, human builders, and Web Audio API sound effects are generated procedurally in-browser with no external image or audio assets.

## How it was made

- **Model**: Gemini 4 Hydrogen
- **Agent**: Antigravity
- **Tokens used**: Not directly exposed by the runtime environment.

## Commands

```sh
pnpm install
pnpm dev      # http://localhost:5173/
pnpm build    # typecheck and build to dist/
```
