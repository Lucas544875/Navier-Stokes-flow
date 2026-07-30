# Architecture and design

Last updated: 2026-07-30

## Product boundary

This project is a single static page and assumes a WebGPU-capable browser. The
fluid is an artistic, stable two-dimensional approximation of incompressible
Navier–Stokes flow rather than an engineering solver.

Each glyph in the word has its own normalized center and rotation angle. The
combined word is represented as:

1. a binary solid mask plus a per-cell glyph id at simulation resolution; and
2. a high-DPI Canvas 2D overlay at display resolution.

Both representations use the same normalized position and font-fitting
formula. This deliberately decouples numerical resolution from typographic
sharpness.

## Runtime architecture

```text
DOM input ───────────────┐
Pointer events ──────────┼─> AppController
                         │      ├─> TextMask (CPU Canvas 2D)
                         │      ├─> TextOverlay (high-DPI Canvas 2D)
                         │      ├─> ForcingProgram
                         │      └─> FluidSolver (WebGPU)
                         │                 │
                         └─────────────────┴─> composited full-screen output
```

The HTML layer owns only controls and status. A WebGPU canvas renders dye and
the high-DPI transparent Canvas 2D layer renders the word.

## Numerical model

The solver uses a regular Eulerian grid and semi-Lagrangian advection. One
simulation step contains:

1. queued user and ambient impulses;
2. velocity advection;
3. curl calculation and vorticity confinement;
4. obstacle boundary enforcement;
5. divergence calculation;
6. Jacobi pressure solve;
7. pressure-gradient subtraction;
8. obstacle boundary enforcement;
9. dye advection.

Velocity, dye, and pressure use ping-pong textures. All interpolation used by
the simulation is explicit in WGSL so the implementation does not depend on
optional float-filtering features.

The timestep is capped. Simulation resolution is independent of display
resolution and selected from the viewport:

- small/mobile: approximately 256 cells across;
- normal desktop: approximately 512 cells across;
- large desktop: at most 640 cells across.

The grid preserves the viewport aspect ratio.

## Obstacle representation

`TextMaskGenerator` renders every glyph at its independent center to a CPU
canvas. A binary mask and parallel topmost-glyph id array are retained for hit
testing. For the solver, the glyphs are rendered at 2× simulation resolution,
converted to a signed-distance field, and downsampled to an
`r8unorm`-compatible boundary texture. Because the intended typeface is heavy,
no multi-cell dilation is used.

The visible word is not upscaled from this mask. `TextOverlayRenderer` draws
the word directly at device resolution, preserving a sharp outline on high-DPI
displays.

Obstacle changes are transactional:

```text
pause → build mask → upload mask → enforce wall → solve pressure/project
      → await submitted GPU work → resume
```

During a glyph interaction, only the selected glyph changes while the old
simulation state remains frozen. A grab in the inner 70% of the glyph's
rotation-aware bounding ellipse translates it. A grab farther from the centre
rotates it from accumulated pointer-angle changes. Hit testing samples the
per-cell glyph id in the CPU copy of the current mask.

## Boundary approximation

Solid cells have zero velocity. In nearby fluid cells, the gradient of the
signed-distance field supplies a smooth local surface normal. The boundary pass
removes only velocity directed into that normal, preserving tangential velocity
so flow follows diagonal and curved glyph surfaces. At a solid neighbour, the
pressure solve uses the current-cell pressure (Neumann boundary), and velocity
projection avoids sampling pressure across the wall.

The pressure solve remains a regular-grid approximation rather than a full
cut-cell discretization, but surface deflection is no longer restricted to
horizontal and vertical normals.

## Ambient forcing extension point

The solver does not generate autonomous motion. It accepts generic
`FluidImpulse` values.

`ForcingProgram` is an independent interface:

```ts
interface ForcingProgram {
  reset(seed?: number): void;
  update(frame: ForcingFrame): readonly FluidImpulse[];
}
```

The initial `OrbitingForcingProgram` is only a default implementation. Colour,
paths, source count, noise, audio reactivity, or scripted sequences can be
changed without editing the solver, interaction controller, or WGSL passes.

## Interaction state

The controller has four explicit states:

- `running`
- `dragging-word` (one selected glyph)
- `rebuilding-boundary`
- `suspended`

Pointer Events and pointer capture are used for mouse, touch, and pen input.
Pointer movement outside the mask queues Gaussian velocity and dye impulses;
no button press is required. Pointer capture and dragging are reserved for
moving or rotating an individual glyph. Translate and rotate regions use
different cursors, and rotation displays a circular guide.

Text input is sanitized to printable Latin letters, numbers, spaces, hyphens,
and underscores, limited to 18 characters. Updates are debounced before the
same transactional obstacle rebuild is run. An empty value is preserved and
produces an empty obstacle field rather than restoring the default word.

## Failure and lifecycle handling

- Missing WebGPU produces a visible unsupported-environment message.
- Device loss suspends the animation and reports the reason.
- Page visibility pauses frame submission.
- Resize rebuilds size-dependent GPU resources and the obstacle.
- Reduced-motion preference lowers autonomous forcing rather than disabling
  the interactive artwork.

## Verification strategy

Pure logic is unit tested:

- aspect-preserving grid sizing;
- normalized text layout;
- mask hit testing;
- ambient forcing determinism and output bounds.

Type checking validates WebGPU bindings through `@webgpu/types`. A production
build ensures WGSL raw imports and font assets are packaged correctly.
Browser smoke and visual checks remain a tracked milestone because WebGPU
cannot be meaningfully exercised in the default DOM-only unit environment.

## Deliberate non-goals for the first implementation

- WebGL fallback
- engineering-grade viscosity or boundary accuracy
- vector glyph parsing
- signed-distance-field text rendering
- Worker/OffscreenCanvas execution
- final ambient chaos art direction
