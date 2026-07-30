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
@group(0) @binding(3) var outputTexture: texture_storage_2d<rgba16float, write>;

fn fieldAt(coordinate: vec2<i32>, maximum: vec2<i32>) -> f32 {
  return textureLoad(
    obstacleTexture,
    clamp(coordinate, vec2<i32>(0), maximum),
    0,
  ).r;
}

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3<u32>) {
  if (id.x >= u32(sim.resolution.x) || id.y >= u32(sim.resolution.y)) {
    return;
  }

  let coordinate = vec2<i32>(id.xy);
  let maximum = vec2<i32>(sim.resolution) - vec2<i32>(1);
  let field = fieldAt(coordinate, maximum);
  if (field > 0.5) {
    textureStore(outputTexture, coordinate, vec4<f32>(0.0));
    return;
  }

  let sourceVelocity = textureLoad(velocityTexture, coordinate, 0);
  var velocity = sourceVelocity.xy;

  let fieldLeft = fieldAt(coordinate + vec2<i32>(-1, 0), maximum);
  let fieldRight = fieldAt(coordinate + vec2<i32>(1, 0), maximum);
  let fieldBottom = fieldAt(coordinate + vec2<i32>(0, -1), maximum);
  let fieldTop = fieldAt(coordinate + vec2<i32>(0, 1), maximum);
  let gradient = vec2<f32>(
    fieldRight - fieldLeft,
    fieldTop - fieldBottom,
  );
  let gradientLength = length(gradient);

  if (gradientLength > 0.0001) {
    // The signed-distance gradient points from fluid into the solid. Remove
    // only the velocity component approaching the wall, preserving tangential
    // motion along sloped glyph surfaces.
    let normal = gradient / gradientLength;
    let approachingSpeed = max(0.0, dot(velocity, normal));
    let boundaryInfluence = smoothstep(0.32, 0.47, field);
    velocity -= normal * approachingSpeed * boundaryInfluence;
  }

  // Keep the outer viewport closed independently of the glyph distance field.
  if (coordinate.x == 0 || coordinate.x == maximum.x) {
    velocity.x = 0.0;
  }
  if (coordinate.y == 0 || coordinate.y == maximum.y) {
    velocity.y = 0.0;
  }
  textureStore(
    outputTexture,
    coordinate,
    vec4<f32>(velocity, sourceVelocity.zw),
  );
}
