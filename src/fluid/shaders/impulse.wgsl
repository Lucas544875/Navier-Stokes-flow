struct SimUniforms {
  resolution: vec2<f32>,
  texelSize: vec2<f32>,
  dt: f32,
  curlStrength: f32,
  time: f32,
  _padding: f32,
}

struct ImpulseUniforms {
  point: vec2<f32>,
  velocity: vec2<f32>,
  radius: f32,
  dyeAmount: f32,
  _padding: vec2<f32>,
  color: vec4<f32>,
}

@group(0) @binding(0) var<uniform> sim: SimUniforms;
@group(0) @binding(1) var<uniform> impulse: ImpulseUniforms;
@group(0) @binding(2) var velocityTexture: texture_2d<f32>;
@group(0) @binding(3) var dyeTexture: texture_2d<f32>;
@group(0) @binding(4) var obstacleTexture: texture_2d<f32>;
@group(0) @binding(5) var outputVelocity: texture_storage_2d<rgba16float, write>;
@group(0) @binding(6) var outputDye: texture_storage_2d<rgba16float, write>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3<u32>) {
  if (id.x >= u32(sim.resolution.x) || id.y >= u32(sim.resolution.y)) {
    return;
  }
  let coordinate = vec2<i32>(id.xy);
  if (textureLoad(obstacleTexture, coordinate, 0).r > 0.5) {
    textureStore(outputVelocity, coordinate, vec4<f32>(0.0));
    textureStore(outputDye, coordinate, vec4<f32>(0.0));
    return;
  }

  let cell = vec2<f32>(id.xy) + vec2<f32>(0.5);
  let sourceCell = impulse.point * sim.resolution;
  let distanceSquared = dot(cell - sourceCell, cell - sourceCell);
  let falloff = exp(-distanceSquared / max(1.0, impulse.radius * impulse.radius));
  let velocity = textureLoad(velocityTexture, coordinate, 0);
  let dye = textureLoad(dyeTexture, coordinate, 0);
  let injectedVelocity = velocity.xy + impulse.velocity * falloff;
  let injectedColor = dye.rgb + impulse.color.rgb * impulse.dyeAmount * falloff;
  let injectedAlpha = min(1.0, dye.a + impulse.dyeAmount * falloff);
  textureStore(outputVelocity, coordinate, vec4<f32>(injectedVelocity, velocity.zw));
  textureStore(outputDye, coordinate, vec4<f32>(injectedColor, injectedAlpha));
}
