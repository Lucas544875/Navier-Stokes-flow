# Architecture and design

Last updated: 2026-08-01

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

Initial glyph centers use the font's native pair-kerning measurements rather
than the sum of isolated character advances. The fitted word width uses the
same measurements, producing the tightest typeface-designed spacing without
adding arbitrary negative tracking or coupling the glyphs after placement.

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
5. implicit kinematic-viscosity diffusion;
6. obstacle boundary enforcement;
7. divergence calculation;
8. Jacobi pressure solve;
9. pressure-gradient subtraction;
10. obstacle boundary enforcement;
11. dye advection.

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
canvas. The alpha-thresholded binary mask is uploaded as an `r8unorm` obstacle
texture. A parallel topmost-glyph id array is retained on the CPU for hit
testing. Because the intended typeface is heavy, no multi-cell dilation is
used.

The visible word is not upscaled from this mask. `TextOverlayRenderer` draws
the word directly at device resolution, preserving a sharp outline on high-DPI
displays.

The obstacle and overlay use the self-hosted static DINish Black v4.007
webfont at weight 900. The application awaits that exact font face before
measuring or rasterizing glyphs, so the CPU obstacle mask and visible overlay
share the same metrics. DINish is distributed under the SIL Open Font License
1.1; the license text is copied into production as
`/licenses/DINish-OFL.txt`.

Obstacle changes are transactional:

```text
pause → build mask → upload mask → reset relative pressure → enforce wall
      → solve pressure/project → await submitted GPU work → resume
```

During a glyph interaction, only the selected glyph changes while the old
simulation state remains frozen. A grab in the inner 70% of the glyph's
rotation-aware bounding ellipse translates it. A grab farther from the centre
rotates it from accumulated pointer-angle changes. Hit testing samples the
per-cell glyph id in the CPU copy of the current mask.

Cells released by a moved glyph already contain zero velocity and no dye from
the previous solid-boundary passes. Before projecting the rebuilt geometry,
both pressure textures are cleared to zero relative pressure. This prevents an
arbitrary warm-start pressure offset in the surrounding fluid from becoming a
spurious pressure gradient across the newly released cells.

## Boundary approximation

Solid cells and the upper and lower viewport boundaries have zero velocity.
The right boundary prescribes a uniform leftward inlet velocity, while the
left boundary uses clamped zero-gradient ghost samples and does not zero its
horizontal velocity, allowing the wind-tunnel flow to leave the simulation.
Fluid cells adjacent to the binary mask have their grid-face normal velocity
set to zero, enforcing non-penetration without estimating a signed-distance
normal. The viscosity solve treats solid neighbours as zero-velocity Dirichlet
samples, providing a grid-based no-slip wall and viscous boundary layer. The
pressure solve uses the current-cell pressure at a solid neighbour (Neumann
pressure boundary).

The previous signed-distance normal projection has been removed. Geometry
remains aligned to the simulation grid rather than using a cut-cell
discretization.

## Kinematic viscosity

`kinematicViscosity` is expressed in viewport-height² per second. The default
is `5.5e-5`, with eight Jacobi iterations. Since simulation cells are square
and viewport height is one length unit:

```text
Δx = 1 / gridHeight
α  = ν Δt / Δx² = ν Δt gridHeight²
uⁿ⁺¹ᵏ⁺¹ = (u₀ + α Σneighbours(uⁿ⁺¹ᵏ)) / (1 + 4α)
```

The advected velocity is retained in a third texture while the Jacobi estimate
ping-pongs. `velocityDissipation` is `1.0`; velocity smoothing therefore comes
from the explicit physical coefficient rather than uniform artistic damping.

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

The default `WindTunnelForcingProgram` places five fixed white dye tracers
along the right edge without adding velocity. The uniform flow is instead
prescribed independently by the solver's right boundary, and the open left
boundary lets velocity and dye leave naturally. This separates the velocity
field from its sparse visualization: the inlet remains uniform while the white
lines reveal flow separation around the glyphs.

The older `OrbitingForcingProgram` remains available as an alternate forcing
implementation. Colour, paths, source count, noise, audio reactivity, or
scripted sequences can be changed without editing the interaction controller.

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

The Wind toggle controls the two autonomous inputs as one unit. Disabling it
sets the prescribed inlet-speed scale to zero and skips white tracer impulses;
the existing simulated state and pointer interaction continue to evolve.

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
- engineering-grade cut-cell boundary accuracy
- vector glyph parsing
- signed-distance-field text rendering
- Worker/OffscreenCanvas execution
- final validation and tuning of the ambient art direction
