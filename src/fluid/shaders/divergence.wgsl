struct SimUniforms {
  resolution: vec2<f32>,
  texelSize: vec2<f32>,
  dt: f32,
  curlStrength: f32,
  time: f32,
  _padding: f32,
}

@group(0) @binding(0) var<uniform> sim: SimUniforms;
@group(0) @binding(1) var velocityTexture: texture_2d<f32>;
@group(0) @binding(2) var obstacleTexture: texture_2d<f32>;
@group(0) @binding(3) var outputTexture: texture_storage_2d<r32float, write>;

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
  let center = textureLoad(velocityTexture, coordinate, 0).xy;
  var left = textureLoad(velocityTexture, max(coordinate + vec2<i32>(-1, 0), vec2<i32>(0)), 0).xy;
  var right = textureLoad(velocityTexture, min(coordinate + vec2<i32>(1, 0), maximum), 0).xy;
  var bottom = textureLoad(velocityTexture, max(coordinate + vec2<i32>(0, -1), vec2<i32>(0)), 0).xy;
  var top = textureLoad(velocityTexture, min(coordinate + vec2<i32>(0, 1), maximum), 0).xy;
  if (solid(coordinate + vec2<i32>(-1, 0), maximum)) { left.x = -center.x; }
  if (solid(coordinate + vec2<i32>(1, 0), maximum)) { right.x = -center.x; }
  if (solid(coordinate + vec2<i32>(0, -1), maximum)) { bottom.y = -center.y; }
  if (solid(coordinate + vec2<i32>(0, 1), maximum)) { top.y = -center.y; }
  let divergence = 0.5 * ((right.x - left.x) + (top.y - bottom.y));
  textureStore(outputTexture, coordinate, vec4<f32>(divergence, 0.0, 0.0, 0.0));
}
