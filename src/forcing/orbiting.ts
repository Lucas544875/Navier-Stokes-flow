import type { FluidImpulse } from "../fluid/types";
import type { ForcingFrame, ForcingProgram } from "./types";

export interface OrbitingForcingSettings {
  sourceCount: number;
  radiusCells: number;
  force: number;
  dyeAmount: number;
}

const DEFAULT_SETTINGS: OrbitingForcingSettings = {
  sourceCount: 2,
  radiusCells: 15,
  force: 52,
  dyeAmount: 0.055,
};

export class OrbitingForcingProgram implements ForcingProgram {
  private seed = 0x51f15e;
  private readonly settings: OrbitingForcingSettings;

  constructor(settings: Partial<OrbitingForcingSettings> = {}) {
    this.settings = { ...DEFAULT_SETTINGS, ...settings };
  }

  reset(seed = 0x51f15e): void {
    this.seed = seed >>> 0;
  }

  update(frame: ForcingFrame): readonly FluidImpulse[] {
    const motionScale = frame.reducedMotion ? 0.22 : 1;
    const impulses: FluidImpulse[] = [];

    for (let index = 0; index < this.settings.sourceCount; index += 1) {
      const phase = hashUnit(this.seed + index * 101) * Math.PI * 2;
      const frequency = 0.13 + hashUnit(this.seed + index * 211) * 0.09;
      const t = frame.elapsed * frequency + phase;
      const direction = index % 2 === 0 ? 1 : -1;
      const point: readonly [number, number] = [
        0.5 + Math.cos(t * direction) * (0.22 + index * 0.035),
        0.5 + Math.sin(t * 1.31) * (0.2 + index * 0.025),
      ];
      const tangent: readonly [number, number] = [
        -Math.sin(t * direction) * direction,
        Math.cos(t * 1.31) * 1.31,
      ];
      const hue = (hashUnit(this.seed + index * 307) + frame.elapsed * 0.01) % 1;
      const color = hueToRgb(hue);

      impulses.push({
        point,
        velocity: [
          tangent[0] *
            this.settings.force *
            frame.deltaTime *
            motionScale,
          tangent[1] *
            this.settings.force *
            frame.deltaTime *
            motionScale,
        ],
        radius: this.settings.radiusCells,
        color,
        dyeAmount:
          this.settings.dyeAmount *
          Math.min(1, frame.deltaTime * 60) *
          motionScale,
      });
    }

    return impulses;
  }
}

function hashUnit(value: number): number {
  let state = value >>> 0;
  state ^= state >>> 16;
  state = Math.imul(state, 0x7feb352d);
  state ^= state >>> 15;
  state = Math.imul(state, 0x846ca68b);
  state ^= state >>> 16;
  return (state >>> 0) / 0xffffffff;
}

function hueToRgb(hue: number): readonly [number, number, number] {
  const wave = (offset: number): number => {
    const value = Math.abs(((hue + offset) * 6) % 6 - 3) - 1;
    return 0.18 + Math.min(1, Math.max(0, value)) * 0.82;
  };
  return [wave(0), wave(2 / 3), wave(1 / 3)];
}
