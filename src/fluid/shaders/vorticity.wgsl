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
@group(0) @binding(2) var curlTexture: texture_2d<f32>;
@group(0) @binding(3) var obstacleTexture: texture_2d<f32>;
@group(0) @binding(4) var outputTexture: texture_storage_2d<rgba16float, write>;

fn curlAt(coordinate: vec2<i32>, maximum: vec2<i32>) -> f32 {
  return textureLoad(curlTexture, clamp(coordinate, vec2<i32>(0), maximum), 0).r;
}

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3<u32>) {
  if (id.x >= u32(sim.resolution.x) || id.y >= u32(sim.resolution.y)) {
    return;
  }
  let coordinate = vec2<i32>(id.xy);
  if (textureLoad(obstacleTexture, coordinate, 0).r > 0.5) {
    textureStore(outputTexture, coordinate, vec4<f32>(0.0));
    return;
  }
  let maximum = vec2<i32>(sim.resolution) - vec2<i32>(1);
  let left = abs(curlAt(coordinate + vec2<i32>(-1, 0), maximum));
  let right = abs(curlAt(coordinate + vec2<i32>(1, 0), maximum));
  let bottom = abs(curlAt(coordinate + vec2<i32>(0, -1), maximum));
  let top = abs(curlAt(coordinate + vec2<i32>(0, 1), maximum));
  let magnitude = curlAt(coordinate, maximum);
  var gradient = vec2<f32>(right - left, top - bottom);
  gradient = gradient / max(length(gradient), 0.0001);
  let force = vec2<f32>(gradient.y, -gradient.x) * magnitude * sim.curlStrength;
  let velocity = textureLoad(velocityTexture, coordinate, 0) + vec4<f32>(force * sim.dt, 0.0, 0.0);
  textureStore(outputTexture, coordinate, velocity);
}
