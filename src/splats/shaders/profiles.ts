// Use the same cutout in the colour, surface and lamp passes.
export const PROFILE_COVERAGE = /* glsl */ `
  float profileAlpha(int pid, vec2 u, float seed, inout vec3 normalPerturb) {
    float alpha;
    float s = u.x + (pid == 7 ? .12 * sin(u.y * 3. + seed * 6.) : 0.);
    float phase = s * (pid == 6 ? 17. : 26.) + seed * 32.;
    float resolved = 1. - smoothstep(.9, 3., fwidth(phase));
    float stripe = mix(.65, smoothstep(-.8, .3, cos(phase)), resolved);
    float edge = dot(u, u);
    if (pid == 6) {
      edge = max(abs(s), abs(u.y) + .16 * sin(phase * .4) * resolved);
      alpha = mix(.22, 1., stripe);
    } else if (pid == 7) {
      edge = s*s + u.y*u.y;
      alpha = .22 + .78 * stripe;
    } else if (pid == 8) {
      edge = dot(u, u) + .55 * u.y * u.x * u.x;
      alpha = 1.;
      normalPerturb = vec3(-u.x, .32 - u.y, 0.) * .55;
    } else {
      edge = max(abs(s), abs(u.y)) + .18 * resolved * sin(phase + u.y);
      alpha = mix(.95, stripe, smoothstep(.08, .68, dot(u,u)));
    }
    alpha *= 1. - smoothstep(.65, 1., edge);
    normalPerturb.x += .24 * sin(phase) * resolved;
    return alpha;
  }
`;
