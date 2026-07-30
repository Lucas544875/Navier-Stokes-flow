struct SimUniforms {
  resolution: vec2<f32>,
  texelSize: vec2<f32>,
  dt: f32,
  curlStrength: f32,
  time: f32,
  _padding: f32,
}

struct AdvectUniforms {
  dissipation: f32,
  _padding0: f32,
  _padding1: vec2<f32>,
}

@group(0) @binding(0) var<uniform> sim: SimUniforms;
@group(0) @binding(1) var<uniform> params: AdvectUniforms;
@group(0) @binding(2) var sourceTexture: texture_2d<f32>;
@group(0) @binding(3) var velocityTexture: texture_2d<f32>;
@group(0) @binding(4) var obstacleTexture: texture_2d<f32>;
@group(0) @binding(5) var outputTexture: texture_storage_2d<rgba16float, write>;

fn sampleBilinear(texture: texture_2d<f32>, position: vec2<f32>) -> vec4<f32> {
  let dimensions = vec2<i32>(textureDimensions(texture));
  let maximum = vec2<f32>(dimensions - vec2<i32>(1));
  let pixel = clamp(position * vec2<f32>(dimensions) - vec2<f32>(0.5), vec2<f32>(0.0), maximum);
  let low = vec2<i32>(floor(pixel));
  let high = min(low + vec2<i32>(1), dimensions - vec2<i32>(1));
  let fraction = fract(pixel);
  let a = mix(textureLoad(texture, low, 0), textureLoad(texture, vec2<i32>(high.x, low.y), 0), fraction.x);
  let b = mix(textureLoad(texture, vec2<i32>(low.x, high.y), 0), textureLoad(texture, high, 0), fraction.x);
  return mix(a, b, fraction.y);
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

  let uv = (vec2<f32>(id.xy) + vec2<f32>(0.5)) * sim.texelSize;
  let velocity = textureLoad(velocityTexture, coordinate, 0).xy;
  let previousUv = uv - velocity * sim.dt * sim.texelSize;
  let value = sampleBilinear(sourceTexture, previousUv) * params.dissipation;
  textureStore(outputTexture, coordinate, value);
}
