struct SimUniforms {
  resolution: vec2<f32>,
  texelSize: vec2<f32>,
  dt: f32,
  curlStrength: f32,
  time: f32,
  _padding: f32,
}

struct DiffusionUniforms {
  kinematicViscosity: f32,
  _padding0: f32,
  _padding1: vec2<f32>,
}

@group(0) @binding(0) var<uniform> sim: SimUniforms;
@group(0) @binding(1) var<uniform> params: DiffusionUniforms;
@group(0) @binding(2) var sourceTexture: texture_2d<f32>;
@group(0) @binding(3) var estimateTexture: texture_2d<f32>;
@group(0) @binding(4) var obstacleTexture: texture_2d<f32>;
@group(0) @binding(5) var outputTexture: texture_storage_2d<rgba16float, write>;

fn isSolid(coordinate: vec2<i32>, maximum: vec2<i32>) -> bool {
  if (coordinate.y <= 0 || coordinate.y >= maximum.y) {
    return true;
  }
  if (coordinate.x < 0 || coordinate.x > maximum.x) {
    return false;
  }
  return textureLoad(obstacleTexture, coordinate, 0).r > 0.5;
}

fn estimateAt(coordinate: vec2<i32>, maximum: vec2<i32>) -> vec2<f32> {
  if (isSolid(coordinate, maximum)) {
    return vec2<f32>(0.0);
  }
  return textureLoad(
    estimateTexture,
    clamp(coordinate, vec2<i32>(0), maximum),
    0,
  ).xy;
}

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3<u32>) {
  if (id.x >= u32(sim.resolution.x) || id.y >= u32(sim.resolution.y)) {
    return;
  }

  let coordinate = vec2<i32>(id.xy);
  let maximum = vec2<i32>(sim.resolution) - vec2<i32>(1);
  if (isSolid(coordinate, maximum)) {
    textureStore(outputTexture, coordinate, vec4<f32>(0.0));
    return;
  }

  // The numerical grid uses square cells with viewport height as one length
  // unit, so Δx = 1 / resolution.y in both directions.
  let inverseCellSizeSquared = sim.resolution.y * sim.resolution.y;
  let alpha =
    max(0.0, params.kinematicViscosity) *
    sim.dt *
    inverseCellSizeSquared;
  let left = estimateAt(coordinate + vec2<i32>(-1, 0), maximum);
  let right = estimateAt(coordinate + vec2<i32>(1, 0), maximum);
  let bottom = estimateAt(coordinate + vec2<i32>(0, -1), maximum);
  let top = estimateAt(coordinate + vec2<i32>(0, 1), maximum);
  let source = textureLoad(sourceTexture, coordinate, 0).xy;
  let velocity =
    (source + alpha * (left + right + bottom + top)) /
    (1.0 + 4.0 * alpha);
  textureStore(outputTexture, coordinate, vec4<f32>(velocity, 0.0, 0.0));
}
