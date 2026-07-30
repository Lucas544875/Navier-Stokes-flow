import type { FluidImpulse, SimulationSize } from "../fluid/types";

export interface ForcingFrame {
  elapsed: number;
  deltaTime: number;
  simulationSize: SimulationSize;
  reducedMotion: boolean;
}

export interface ForcingProgram {
  reset(seed?: number): void;
  update(frame: ForcingFrame): readonly FluidImpulse[];
}
