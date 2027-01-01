import { INDEX_BITS, INDEX_MASK, MOTION_SLOTS, POSE_MASK, RIBBON_DETAIL, SPLAT_STRIDE } from '../layout.ts';

export const MOTION_UNIFORM = `uniform mat4 uMotion[${MOTION_SLOTS}];`;

export const SPLAT_FRAME = /* glsl */ `
    // Each pair of records shares one texel between the even effect and
    // the odd center. Swizzle its two halves without padding the CPU data.
    int id = int(aIndex & ${INDEX_MASK}u);
    int rowSize = textureSize(uSplats, 0).x * 4 / ${SPLAT_STRIDE};
    ivec2 uv = ivec2((id % rowSize) * ${SPLAT_STRIDE} / 4, id / rowSize);
    vec4 a = texelFetch(uSplats, uv, 0);
    vec4 b = texelFetch(uSplats, uv + ivec2(1, 0), 0);
    vec4 c = texelFetch(uSplats, uv + ivec2(2, 0), 0);
    vec4 d = texelFetch(uSplats, uv + ivec2(3, 0), 0);
    bool odd = (id & 1) != 0;
    vec4 aCenter = odd ? vec4(a.zw, b.xy) : a;
    vec4 aAxisU = odd ? vec4(b.zw, c.xy) : b;
    vec4 aAxisV = odd ? vec4(c.zw, d.xy) : c;
    int slot = int((aIndex >> ${INDEX_BITS}u) & ${POSE_MASK}u);
    #ifdef EDIT_PREVIEW
      // Playback and editor density tags never share a draw. Selection
      // previews retain their dedicated slot even while editing.
      int detail = !uPlay && slot <= ${RIBBON_DETAIL} ? slot : 0;
      if (detail != 0) slot = 0;
    #endif
    if (slot > 0 && slot <= ${MOTION_SLOTS}) {
      mat4 pose = uMotion[slot - 1];
      aCenter.xyz = (pose * vec4(aCenter.xyz, 1.)).xyz;
      aAxisU.xyz = mat3(pose) * aAxisU.xyz;
      aAxisV.xyz = mat3(pose) * aAxisV.xyz;
    }
`;
