// Custom GLSL Shaders for Real-Time GPU Particle Portrait, Loader Emblem & Morphing Keepsakes

export const PARTICLE_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uAssemble;
  uniform float uMorph;
  uniform float uRingSpin;
  uniform float uExpand;
  uniform float uPixelRatio;
  uniform float uPointScale;
  uniform float uOpacity;
  uniform vec3 uMousePos;
  uniform vec2 uMouseVel;
  uniform float uMouseActive;

  attribute vec3 aTargetPos;
  attribute vec3 aColorStart;
  attribute vec3 aColorTarget;
  attribute float aSizeStart;
  attribute float aSizeTarget;
  attribute float aRingGroup;
  attribute float aSeed;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vSeed;

  // Genuine 3D Simplex Noise (Ashima Arts) for organic non-periodic turbulence
  vec4 permute(vec4 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

  float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i  = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g  = step(x0.yzx, x0.xyz);
    vec3 l  = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod(i, 289.0);
    vec4 p = permute(permute(permute(
              i.z + vec4(0.0, i1.z, i2.z, 1.0))
            + i.y + vec4(0.0, i1.y, i2.y, 1.0))
            + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 1.0 / 7.0;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
    vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }

  vec3 organicNoise(vec3 p, float t) {
    vec3 q = p * 0.72 + vec3(0.0, t * 0.24, t * 0.16);
    float nx = snoise(q + vec3(aSeed * 3.1, 0.0, 0.0));
    float ny = snoise(q + vec3(19.4, aSeed * 2.7, 7.2));
    float nz = snoise(q + vec3(8.3, 14.1, aSeed * 4.3));
    return vec3(nx, ny, nz);
  }

  vec2 rotate2D(vec2 p, float a) {
    float c = cos(a);
    float s = sin(a);
    return vec2(p.x * c - p.y * s, p.x * s + p.y * c);
  }

  void main() {
    vec3 startPos = position;

    // 01 Loader assembly: stream in from drifting void dust into the Araliya ring emblem
    if (uAssemble < 0.999) {
      float aDelay = aSeed * 0.35;
      float localA = clamp((uAssemble - aDelay) / (1.0 - aDelay), 0.0, 1.0);
      float easeA = 1.0 - pow(1.0 - localA, 3.0);
      float invA = 1.0 - easeA;
      float ang = aSeed * 6.2831853 + invA * 2.2;
      float rad = 2.6 + aSeed * 3.4;
      vec3 voidPos = vec3(cos(ang) * rad, sin(ang) * rad, (aSeed - 0.5) * 4.5);
      startPos = mix(voidPos, startPos, easeA);
    }

    // Independent rotation of the 3 concentric golden loader rings
    if (uRingSpin > 0.001 && aRingGroup > 0.5) {
      float dir = aRingGroup < 1.5 ? 0.24 : (aRingGroup < 2.5 ? -0.36 : 0.48);
      startPos.xy = rotate2D(startPos.xy, uTime * dir * uRingSpin);
    }

    // Smooth staggered morph per particle for organic swirling disintegration -> assembly
    float delay = aSeed * 0.24;
    float localM = clamp((uMorph - delay) / (1.0 - delay), 0.0, 1.0);
    float easeM = localM * localM * (3.0 - 2.0 * localM);

    vec3 pos = mix(startPos, aTargetPos, easeM);

    // Mid-morph swirling stardust arc (flows inward toward center then blooms out)
    float arc = sin(easeM * 3.14159265);
    if (arc > 0.001) {
      float swirlAng = arc * (1.35 + aSeed * 1.55);
      pos.xy = rotate2D(pos.xy, swirlAng);
      pos.xy *= 1.0 - arc * 0.24;
      pos.z += arc * (aSeed - 0.5) * 2.3;
      pos += organicNoise(pos * 0.9, uTime * 1.2) * arc * 0.34;
    }

    // Gentle idle breathing drift + subtle simplex-noise turbulence
    vec3 drift = organicNoise(pos * 0.85, uTime * 0.55);
    pos += drift * 0.032;
    pos.y += sin(uTime * 0.72 + aSeed * 6.2831) * 0.018;

    // Section 03 Hero-to-Sanctuary expansion into ambient room dust
    if (uExpand > 0.001) {
      float expCurve = uExpand * uExpand;
      vec3 outward = normalize(pos + vec3(0.001, 0.001, 0.001));
      pos += outward * expCurve * (2.6 + aSeed * 3.8);
      pos.z += expCurve * (1.5 + aSeed * 2.6);
    }

    // Real-time cursor proximity + velocity scatter & warm candlelight-gold shift
    vec3 baseColor = mix(aColorStart, aColorTarget, easeM);
    float scatterGlow = 0.0;

    if (uMouseActive > 0.001 && uExpand < 0.65) {
      vec2 toParticle = pos.xy - uMousePos.xy;
      float dist = length(toParticle);
      float radius = 1.15;
      if (dist < radius) {
        // Smooth Gaussian falloff + per-particle variance so dust swirls organically without a hard ring edge
        float influence = exp(-dist * dist * 2.8) * uMouseActive;
        float variance = 0.45 + aSeed * 1.05;
        float speed = clamp(length(uMouseVel) * 14.0, 0.22, 2.1);
        vec2 dir = dist > 0.001 ? toParticle / dist : vec2(cos(aSeed * 6.28), sin(aSeed * 6.28));
        vec2 tangent = vec2(-dir.y, dir.x);

        // Organic misty swirl + gentle outward drift + subtle Z lift
        pos.xy += dir * influence * variance * (0.16 + speed * 0.16);
        pos.xy += tangent * influence * variance * (0.24 + speed * 0.28) * (aSeed > 0.5 ? 1.0 : -1.0);
        pos.xy += uMouseVel * influence * (1.2 + aSeed * 1.2);
        pos.z += influence * variance * (0.24 + speed * 0.14);

        scatterGlow = clamp(influence * 1.25, 0.0, 1.0);
      }
    }

    // Shift scattered particles into warm tungsten candlelight gold (#f8dfa6)
    vec3 warmGold = vec3(0.97, 0.85, 0.58);
    vColor = mix(baseColor, warmGold, scatterGlow * 0.84);

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float baseSize = mix(aSizeStart, aSizeTarget, easeM);
    float sizePx = (baseSize + scatterGlow * 0.9 + arc * 0.45) * uPointScale * uPixelRatio;
    gl_PointSize = clamp(sizePx * (4.4 / max(1.0, -mvPosition.z)), 1.0, 26.0);

    float expandFade = 1.0 - smoothstep(0.35, 1.0, uExpand);
    vAlpha = uOpacity * expandFade * (0.82 + scatterGlow * 0.25);
    vSeed = aSeed;
  }
`;

export const PARTICLE_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vSeed;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    // Soft organic dust grain falloff with bright warm core
    float core = exp(-d * d * 18.0);
    float halo = smoothstep(0.5, 0.08, d) * 0.55;
    float twinkle = 0.86 + 0.14 * sin(uTime * 1.9 + vSeed * 41.0);
    float alpha = (core + halo) * vAlpha * twinkle;

    if (alpha < 0.01) discard;
    gl_FragColor = vec4(vColor, alpha);
  }
`;

export const AMBIENT_DUST_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  attribute float aScale;
  attribute float aSeed;
  varying float vAlpha;

  void main() {
    vec3 pos = position;
    pos.x += sin(uTime * 0.22 + aSeed * 18.0) * 0.35;
    pos.y += mod(uTime * 0.06 * (0.5 + aSeed) + aSeed * 8.0, 8.0) - 4.0;
    pos.z += cos(uTime * 0.18 + aSeed * 12.0) * 0.25;

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp(aScale * uPixelRatio * (3.2 / max(1.0, -mv.z)), 1.0, 9.0);
    vAlpha = 0.18 + 0.28 * (0.5 + 0.5 * sin(uTime * 0.9 + aSeed * 30.0));
  }
`;

export const AMBIENT_DUST_FRAGMENT = /* glsl */ `
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float a = smoothstep(0.5, 0.05, d) * vAlpha;
    gl_FragColor = vec4(0.92, 0.78, 0.50, a);
  }
`;
