@group(0) @binding(0) var sourceTexture: texture_2d<f32>;
@group(0) @binding(1) var outputTexture: texture_storage_2d<rgba16float, write>;

@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id: vec3<u32>) {
  let dimensions = textureDimensions(sourceTexture);
  if (id.x >= dimensions.x || id.y >= dimensions.y) {
    return;
  }
  let coordinate = vec2<i32>(id.xy);
  textureStore(
    outputTexture,
    coordinate,
    textureLoad(sourceTexture, coordinate, 0),
  );
}
