@group(0) @binding(0) var outputTexture: texture_storage_2d<r32float, write>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3<u32>) {
  let dimensions = textureDimensions(outputTexture);
  if (id.x >= dimensions.x || id.y >= dimensions.y) {
    return;
  }
  textureStore(outputTexture, vec2<i32>(id.xy), vec4<f32>(0.0));
}
