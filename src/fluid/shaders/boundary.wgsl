struct SimUniforms {
  resolution: vec2<f32>,
  texelSize: vec2<f32>,
  dt: f32,
  curlStrength: f32,
  time: f32,
  inletSpeed: f32,
}

@group(0) @binding(0) var<uniform> sim: SimUniforms;
@group(0) @binding(1) var velocityTexture: texture_2d<f32>;
@group(0) @binding(2) var obstacleTexture: texture_2d<f32>;
@group(0) @binding(3) var outputTexture: texture_storage_2d<rgba16float, write>;

fn isSolid(coordinate: vec2<i32>, maximum: vec2<i32>) -> bool {
  if (coordinate.y <= 0 || coordinate.y >= maximum.y) {
    return true;
  }
  if (coordinate.x < 0 || coordinate.x > maximum.x) {
    return false;
  }
  return textureLoad(obstacleTexture, coordinate, 0).r > 0.5;
}

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3<u32>) {
  if (id.x >= u32(sim.resolution.x) || id.y >= u32(sim.resolution.y)) {
    return;
  }

  let coordinate = vec2<i32>(id.xy);
  let maximum = vec2<i32>(sim.resolution) - vec2<i32>(1);
  let isOuterWall = coordinate.y == 0 || coordinate.y == maximum.y;

  if (isSolid(coordinate, maximum) || isOuterWall) {
    textureStore(outputTexture, coordinate, vec4<f32>(0.0));
    return;
  }

  let sourceVelocity = textureLoad(velocityTexture, coordinate, 0);
  var velocity = sourceVelocity.xy;
  if (coordinate.x == maximum.x) {
    velocity = vec2<f32>(
      -max(0.0, sim.inletSpeed) * sim.resolution.y,
      0.0,
    );
  }
  if (
    isSolid(coordinate + vec2<i32>(-1, 0), maximum) ||
    isSolid(coordinate + vec2<i32>(1, 0), maximum)
  ) {
    velocity.x = 0.0;
  }
  if (
    isSolid(coordinate + vec2<i32>(0, -1), maximum) ||
    isSolid(coordinate + vec2<i32>(0, 1), maximum)
  ) {
    velocity.y = 0.0;
  }
  textureStore(
    outputTexture,
    coordinate,
    vec4<f32>(velocity, sourceVelocity.zw),
  );
}
