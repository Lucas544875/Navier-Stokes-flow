# Implementation status

Last updated: 2026-07-31

Status values: `done`, `in progress`, `planned`.

| Area | Status | Evidence / acceptance |
|---|---|---|
| Design and status harness | done | `docs/`, `npm run verify` |
| Static Vite/TypeScript shell | done | Production build emits `dist/` |
| WebGPU initialization | done | Adapter/device/context, validation scope, device-loss handling |
| Fluid resource lifecycle | done | Grid-sized texture pairs are recreated on viewport tier changes |
| Stable-fluid compute passes | done | Advection, curl, divergence, pressure, projection, boundary WGSL |
| Binary text obstacle | done | Per-glyph threshold mask uploads as `r8unorm` |
| No-slip boundary | done | Solid and outer-wall velocity is zero; normal projection removed |
| Kinematic viscosity | done | Implicit velocity diffusion with configurable `ν` and iteration count |
| Sharp text presentation | done | Self-hosted DINish Black v4.007 renders independent glyphs on a high-DPI Canvas 2D overlay |
| Text editing | done | Sanitized, debounced input preserves an empty obstacle state |
| Glyph dragging | done | Each glyph moves independently; simulation awaits submitted boundary work |
| Glyph rotation | done | Centre grabs translate; outer grabs rotate with a circular guide |
| Pointer fluid input | done | Button-independent pointer motion injects velocity and dye |
| Ambient forcing extension | done | Solver-independent `ForcingProgram` and replaceable default |
| Automated unit/type/build checks | done | 24 tests plus typecheck and production build via `npm run verify` |
| WebGPU browser smoke test | planned | Manual or Playwright-compatible GPU environment |
| Performance tuning | planned | Stable frame pacing on representative desktop/mobile GPUs |
| Final chaos art direction | planned | Replace/tune default forcing without solver changes |

## Current milestone

Run the complete vertical slice in a real WebGPU browser, then tune numerical
parameters and frame pacing from captured results.

## Update protocol

When a milestone changes:

1. update its row and acceptance evidence;
2. record limitations under the relevant design section;
3. run `npm run verify`;
4. include the verification result in the handoff or commit message.
