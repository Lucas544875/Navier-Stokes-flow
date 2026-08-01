# Navier–Stokes Flow Type

A single-page WebGPU artwork in which a word becomes an obstacle in a
two-dimensional incompressible fluid.

## Project harness

The repository keeps design intent, implementation status, and executable
verification together:

- [Architecture and design](docs/design.md)
- [Implementation status](docs/implementation-status.md)
- [流体パラメータ調整リファレンス（日本語）](docs/fluid-parameters.ja.md)
- `npm run verify` — unit tests, TypeScript checks, and a production build
- `npm run dev` — local development server

The implementation status document is the source of truth for completed and
remaining milestones. Update it in the same change as the implementation.

## Requirements

- Node.js 22 or later
- A WebGPU-capable browser
- HTTPS in production (`localhost` is accepted during development)

## Commands

```bash
npm install
npm run dev
npm run verify
```

## Controls

- Edit the text field to change the obstacle word.
- Grab a letter near its centre to move it, or near its outer edge to rotate
  it. Simulation time pauses until the new obstacle has been uploaded and
  projected.
- Move the pointer outside the letters to push the fluid and inject colour.
- Use the Wind toggle to stop or resume both the uniform inlet and white dye
  tracers.
