// Editor-only treatment in display space. Keep the luminance variations
// of the surroundings for orientation, leave the active model untouched.
export const ISOLATION = /* glsl */ `
  vec3 quiet(vec3 c) {
    float luma = dot(c, vec3(.2126, .7152, .0722));
    return mix(.12 * c + .88 * luma * vec3(.96, .99, 1.06), vec3(.13, .16, .22), .35);
  }
`;
