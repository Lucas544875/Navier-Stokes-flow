struct SimUniforms {
  resolution: vec2<f32>,
  texelSize: vec2<f32>,
  dt: f32,
  curlStrength: f32,
  time: f32,
  _padding: f32,
}

@group(0) @binding(0) var<uniform> sim: SimUniforms;
@group(0) @binding(1) var pressureTexture: texture_2d<f32>;
@group(0) @binding(2) var divergenceTexture: texture_2d<f32>;
@group(0) @binding(3) var obstacleTexture: texture_2d<f32>;
@group(0) @binding(4) var outputTexture: texture_storage_2d<r32float, write>;

fn solid(coordinate: vec2<i32>, maximum: vec2<i32>) -> bool {
  if (coordinate.y <= 0 || coordinate.y >= maximum.y) {
    return true;
  }
  if (coordinate.x < 0 || coordinate.x > maximum.x) { return false; }
  return textureLoad(obstacleTexture, coordinate, 0).r > 0.5;
}

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3<u32>) {
  if (id.x >= u32(sim.resolution.x) || id.y >= u32(sim.resolution.y)) {
    return;
  }
  let coordinate = vec2<i32>(id.xy);
  let maximum = vec2<i32>(sim.resolution) - vec2<i32>(1);
  if (solid(coordinate, maximum)) {
    textureStore(outputTexture, coordinate, vec4<f32>(0.0));
    return;
  }
  let center = textureLoad(pressureTexture, coordinate, 0).r;
  var left = textureLoad(pressureTexture, max(coordinate + vec2<i32>(-1, 0), vec2<i32>(0)), 0).r;
  var right = textureLoad(pressureTexture, min(coordinate + vec2<i32>(1, 0), maximum), 0).r;
  var bottom = textureLoad(pressureTexture, max(coordinate + vec2<i32>(0, -1), vec2<i32>(0)), 0).r;
  var top = textureLoad(pressureTexture, min(coordinate + vec2<i32>(0, 1), maximum), 0).r;
  if (solid(coordinate + vec2<i32>(-1, 0), maximum)) { left = center; }
  if (solid(coordinate + vec2<i32>(1, 0), maximum)) { right = center; }
  if (solid(coordinate + vec2<i32>(0, -1), maximum)) { bottom = center; }
  if (solid(coordinate + vec2<i32>(0, 1), maximum)) { top = center; }
  let divergence = textureLoad(divergenceTexture, coordinate, 0).r;
  let pressure = (left + right + bottom + top - divergence) * 0.25;
  textureStore(outputTexture, coordinate, vec4<f32>(pressure, 0.0, 0.0, 0.0));
}
