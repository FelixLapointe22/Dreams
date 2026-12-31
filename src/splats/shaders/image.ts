import { LOCAL_LIGHTS } from './lights.ts';

export const fullScreen = /* glsl */ `
  varying vec2 st;
  void main() {
    st = uv;
    gl_Position = vec4(position.xy, 0., 1.);
  }
`;

const common = /* glsl */ `
  varying vec2 st;
  uniform sampler2D image;
  uniform vec2 pixel;
  uniform float shortSide;
  const vec3 weights = vec3(.2126,.7152,.0722);
`;
const depth = /* glsl */ `
  uniform highp sampler2D depthMap;
  uniform mat4 inverseProjection, eyeToWorld;
  vec3 eyeAt(vec2 uv) {
    vec4 q = inverseProjection * vec4(uv*2.-1., texture2D(depthMap,uv).r*2.-1.,1.);
    return q.xyz/q.w;
  }
`;

export const probe = common + depth + /* glsl */ `
  uniform vec2 point;
  void main() {
    float z = texture2D(depthMap,point).r;
    vec3 parts = fract(z * vec3(1.,255.,65025.));
    parts.xy -= parts.yz / 255.;
    gl_FragColor = vec4(parts, z < 1. ? 1. : 0.);
  }
`;

export const contacts = common + depth + /* glsl */ `
  uniform sampler2D normals;
  uniform float reach;
  void main() {
    vec4 surface = texture2D(normals,st);
    vec3 p = eyeAt(st);
    vec3 n = (surface.xyz*2.-1.) * mat3(eyeToWorld);
    vec2 radius = reach / max(.02,-p.z) * .5 / vec2(inverseProjection[0][0],inverseProjection[1][1]);
    float sum = 0.;
    for (int i = 0; i < 12; i++) {
      float angle = float(i) * 2.399963;
      vec2 uv = st + vec2(cos(angle),sin(angle)) * radius * (.13 + .065 * float(i));
      if (any(lessThan(uv,vec2(0.))) || any(greaterThan(uv,vec2(1.)))) continue;
      vec3 v = eyeAt(uv) - p;
      float d = length(v);
      float facing = max(0., dot(v,n) - .004 - d * .055) / max(.001, d);
      float coverage = smoothstep(.25,.7,texture2D(normals,uv).a);
      sum += facing * (1. - smoothstep(.12,1.,d / reach)) * coverage;
    }
    gl_FragColor = vec4(min(1.,sum * .43) * smoothstep(.25,.7,surface.a), surface.rgb);
  }
`;

export const focus = common + depth + /* glsl */ `
  uniform vec2 lens;
  uniform bool showFocus;
  float coc(float z) {
    return clamp((z - lens.x) / max(.1,z), -1., 1.) * .015 * shortSide * lens.y;
  }
  void main() {
    float z = -eyeAt(st).z, radius = coc(z);
    vec4 original = texture2D(image,st);
    if (showFocus) {
      float band = 1. - smoothstep(.02,.04,abs(z-lens.x)/lens.x);
      gl_FragColor = mix(original,vec4(.08,1.,.52,1.),band * .45);
      return;
    }
    if (abs(radius) < .45) { gl_FragColor = original; return; }
    vec4 total = original;
    float amount = 1.;
    for (int i=0; i<24; i++) {
      float a = float(i)*2.399963;
      float d = sqrt((float(i)+.5)/24.) * abs(radius);
      vec2 uv = st + vec2(cos(a),sin(a))*d*pixel;
      float other = -eyeAt(uv).z;
      float w = 1.-smoothstep(.015,.075,abs(z-other)/z);
      if (other < z && coc(other) < -d) w = 1.;
      total += w * texture2D(image,uv);
      amount += w;
    }
    gl_FragColor = total / amount;
  }
`;

export const bright = common + /* glsl */ `
  uniform float threshold;
  vec3 source(vec2 at) {
    vec3 c = texture2D(image,at).rgb;
    float l = dot(c,weights);
    float knee = threshold*.15;
    float excess = clamp(l-threshold+knee,0.,2.*knee);
    float gain = max(excess*excess/(4.*knee), l-threshold);
    return c * (gain / max(.0001,l));
  }
  void main() {
    vec2 d = pixel*.5;
    vec3 c = source(st-d) + source(st+d) + source(st+vec2(d.x,-d.y)) + source(st+vec2(-d.x,d.y));
    gl_FragColor = vec4(c*.25,1.);
  }
`;
export const blur = common + /* glsl */ `
  uniform vec2 direction;
  uniform float level;
  void main() {
    vec3 total = vec3(0.);
    float weight = 0.;
    for (int i=-6; i<=6; i++) {
      float t = float(i)*.5;
      float w = exp(-.5*t*t);
      total += textureLod(image,st+direction*t,level).rgb*w;
      weight += w;
    }
    gl_FragColor = vec4(total/weight,1.);
  }
`;

export const output = common + /* glsl */ `
  uniform vec4 grade;
  uniform float highlights, bloom;
  uniform sampler2D glow;
  uniform bool sources;
  #ifdef PLAY_DEPTH
    uniform highp sampler2D depthMap;
  #endif
  void main() {
    #ifdef PLAY_DEPTH
      gl_FragDepth = texture2D(depthMap, st).r;
    #endif
    vec4 raw = texture2D(image,st);
    if (raw.a < 1.e-6) { gl_FragColor = vec4(0.); return; }
    vec3 c = raw.rgb / raw.a;
    if (sources) c = vec3(dot(texture2D(glow,st).rgb, weights));
    else {
      if (bloom > 0.) c += texture2D(glow,st).rgb * bloom;
      c *= exp2(grade.x) * exp2(grade.y * vec3(.007,0.,-.009));
      float y = dot(c,weights);
      if (y > .000001) c *= pow(y / .18,grade.z-1.);
      c = max(vec3(0.),mix(vec3(dot(c,weights)),c,grade.w));
    }
    float knee = mix(.70,.35,highlights);
    vec3 excess = max(vec3(0.),c-knee);
    c = min(c,knee) + excess / (1. + excess/(1.-knee));
    gl_FragColor = vec4(c,raw.a);
    #include <colorspace_fragment>
    gl_FragColor.rgb *= raw.a;
  }
`;

export const outputWithDepth = '#define PLAY_DEPTH\n' + output;

// Uniform intervals are exact, including overlapping volumes. Only edge
// fading and scattering need quadrature between two ordered boundaries.
export const mist = common + depth + LOCAL_LIGHTS + /* glsl */ `
  uniform vec3 uSunDir, uSunColor;
  uniform float uSunIntensity;
  uniform int volumeCount;
  uniform mat4 localSpace[4];
  uniform vec4 tint[4], settings[4];
  uniform float clipNear;
  vec2 span(vec3 a, vec3 d, float roundShape) {
    if (roundShape > .5) {
      float b = dot(a,d), k = dot(d,d);
      float det = b*b - k*(dot(a,a)-1.);
      if (det <= 0.) return vec2(0.);
      return (-b+vec2(-1.,1.)*sqrt(det))/k;
    }
    vec3 inv = 1./(d + mix(vec3(-1.e-8),vec3(1.e-8),step(vec3(0.),d)));
    vec3 l = (-1.-a)*inv, h = (1.-a)*inv;
    vec3 lo = min(l,h), hi = max(l,h);
    return vec2(max(max(lo.x,lo.y),lo.z),min(min(hi.x,hi.y),hi.z));
  }
  vec3 scatter(vec3 world, float source) {
    if (source < -1.5) return vec3(0.);
    if (source < -.5) {
      if (uSunTile < 0.) return vec3(0.);
      vec3 q = (uSunProjection*vec4(world,1.)).xyz;
      return uSunColor * uSunIntensity * visibility(uSunTile,q.xy,q.z*.5+.5,1.);
    }
    int i = int(source);
    if (i >= uLampCount || uLampTile[i] < 0. || uLampColor[i].w <= 0.) return vec3(0.);
    vec3 delta = world-uLampOrigin[i].xyz, axis = uLampAxis[i].xyz, right = uLampRight[i].xyz;
    float z = dot(delta,axis), d = length(delta)*uLampOrigin[i].w;
    if (z <= .001 || d >= 1.) return vec3(0.);
    vec2 q = vec2(dot(delta,right),dot(delta,cross(right,axis))) * (uLampColor[i].w / z);
    float cone = 1.-smoothstep(1.-max(.01,uLampAxis[i].w),1.,length(q));
    return uLampColor[i].rgb * (cone * projectionMask(q,uLampRight[i].w) * visibility(uLampTile[i],q,d,1.)
      * (1.-d*d)*(1.-d*d)/(1.+.16*dot(delta,delta)));
  }
  void main() {
    vec3 eye = eyeAt(st);
    float farEdge = length(eye), start = clipNear*farEdge/max(.001,-eye.z);
    vec3 origin = eyeToWorld[3].xyz, dir = mat3(eyeToWorld)*normalize(eye);
    vec2 spans[4];
    float cuts[8];
    int count = 0;
    for (int i=0;i<4;i++) {
      if (i>=volumeCount) break;
      vec2 hit = span((localSpace[i]*vec4(origin,1.)).xyz, mat3(localSpace[i])*dir,settings[i].x);
      spans[i] = vec2(max(start,hit.x),min(farEdge,hit.y));
      if (spans[i].x < spans[i].y) {
        cuts[count++] = spans[i].x;
        cuts[count++] = spans[i].y;
      }
    }
    for (int i=1;i<8;i++) {
      if (i>=count) break;
      for (int j=i;j>0;j--) {
        if (cuts[j]>=cuts[j-1]) break;
        float tmp=cuts[j]; cuts[j]=cuts[j-1]; cuts[j-1]=tmp;
      }
    }
    float transmission=1.;
    vec3 result=vec3(0.);
    for (int j=1;j<8;j++) {
      if (j>=count) break;
      float lo=cuts[j-1], hi=cuts[j];
      if (hi<=lo) continue;
      float mid=(hi+lo)*.5;
      float density=0.;
      vec3 energy=vec3(0.);
      for (int i=0;i<4;i++) {
        if (i>=volumeCount) break;
        if (mid<spans[i].x || mid>spans[i].y) continue;
        vec4 s=settings[i];
        int steps = s.z > -1.5 ? 8 : (s.y>0. ? 4 : 1);
        for (int k=0;k<8;k++) {
          if (k>=steps) break;
          vec3 w = origin + dir*mix(lo,hi,(float(k)+.5)/float(steps));
          vec3 p = abs((localSpace[i]*vec4(w,1.)).xyz);
          float r = s.x>.5 ? length(p) : max(max(p.x,p.y),p.z);
          float fade = s.y>0. ? smoothstep(0.,s.y,1.-r) : 1.;
          float amount = tint[i].a * fade / float(steps);
          density += amount;
          energy += (tint[i].rgb + s.w * scatter(w,s.z)) * amount;
        }
      }
      float t = exp(-density*(hi-lo));
      result += transmission * (1.-t) * energy / max(.00001,density);
      transmission *= t;
    }
    vec4 base = texture2D(image,st);
    gl_FragColor=vec4(base.rgb*transmission+result*base.a,base.a);
  }
`;
