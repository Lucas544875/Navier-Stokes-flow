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

fn velocityAt(coordinate: vec2<i32>, maximum: vec2<i32>) -> vec2<f32> {
  let bounded = clamp(coordinate, vec2<i32>(0), maximum);
  if (textureLoad(obstacleTexture, bounded, 0).r > 0.5) {
    return vec2<f32>(0.0);
  }
  return textureLoad(velocityTexture, bounded, 0).xy;
}

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3<u32>) {
  if (id.x >= u32(sim.resolution.x) || id.y >= u32(sim.resolution.y)) {
    return;
  }
  let coordinate = vec2<i32>(id.xy);
  let maximum = vec2<i32>(sim.resolution) - vec2<i32>(1);
  if (textureLoad(obstacleTexture, coordinate, 0).r > 0.5) {
    textureStore(outputTexture, coordinate, vec4<f32>(0.0));
    return;
  }
  let left = velocityAt(coordinate + vec2<i32>(-1, 0), maximum);
  let right = velocityAt(coordinate + vec2<i32>(1, 0), maximum);
  let bottom = velocityAt(coordinate + vec2<i32>(0, -1), maximum);
  let top = velocityAt(coordinate + vec2<i32>(0, 1), maximum);
  let curl = 0.5 * ((right.y - left.y) - (top.x - bottom.x));
  textureStore(outputTexture, coordinate, vec4<f32>(curl, 0.0, 0.0, 0.0));
}
