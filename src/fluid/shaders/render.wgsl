struct VertexOutput {
  @builtin(position) position: vec4<f32>,
  @location(0) uv: vec2<f32>,
}

@group(0) @binding(0) var dyeTexture: texture_2d<f32>;
@group(0) @binding(1) var velocityTexture: texture_2d<f32>;

fn sampleBilinear(texture: texture_2d<f32>, uv: vec2<f32>) -> vec4<f32> {
  let dimensions = vec2<i32>(textureDimensions(texture));
  let maximum = vec2<f32>(dimensions - vec2<i32>(1));
  let pixel = clamp(uv * vec2<f32>(dimensions) - vec2<f32>(0.5), vec2<f32>(0.0), maximum);
  let low = vec2<i32>(floor(pixel));
  let high = min(low + vec2<i32>(1), dimensions - vec2<i32>(1));
  let fraction = fract(pixel);
  let a = mix(textureLoad(texture, low, 0), textureLoad(texture, vec2<i32>(high.x, low.y), 0), fraction.x);
  let b = mix(textureLoad(texture, vec2<i32>(low.x, high.y), 0), textureLoad(texture, high, 0), fraction.x);
  return mix(a, b, fraction.y);
}

@vertex
fn vertexMain(@builtin(vertex_index) vertexIndex: u32) -> VertexOutput {
  let positions = array<vec2<f32>, 3>(
    vec2<f32>(-1.0, -1.0),
    vec2<f32>(3.0, -1.0),
    vec2<f32>(-1.0, 3.0),
  );
  var output: VertexOutput;
  output.position = vec4<f32>(positions[vertexIndex], 0.0, 1.0);
  output.uv = positions[vertexIndex] * vec2<f32>(0.5, -0.5) + vec2<f32>(0.5);
  return output;
}

@fragment
fn fragmentMain(input: VertexOutput) -> @location(0) vec4<f32> {
  let dye = sampleBilinear(dyeTexture, input.uv);
  let velocity = sampleBilinear(velocityTexture, input.uv).xy;
  let speed = clamp(length(velocity) * 0.018, 0.0, 1.0);
  let background = vec3<f32>(0.018, 0.022, 0.032);
  let colour = background + dye.rgb * 1.36 + speed * vec3<f32>(0.015, 0.02, 0.035);
  let mapped = vec3<f32>(1.0) - exp(-colour * 1.35);
  let vignette = smoothstep(0.92, 0.2, distance(input.uv, vec2<f32>(0.5)));
  return vec4<f32>(mapped * (0.74 + vignette * 0.26), 1.0);
}
