import * as THREE from 'three';

export interface RingTunnelInstance {
  group: THREE.Group;
  update: (time: number, progress: number) => void;
}

/**
 * Procedural 8-ray golden starburst / snowflake glow texture (zero external image downloads)
 */
function createStarburstTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const c = size / 2;
    // Soft warm golden core halo
    const glow = ctx.createRadialGradient(c, c, 1, c, c, c);
    glow.addColorStop(0, 'rgba(255, 252, 236, 1)');
    glow.addColorStop(0.18, 'rgba(255, 224, 152, 0.92)');
    glow.addColorStop(0.45, 'rgba(232, 195, 122, 0.32)');
    glow.addColorStop(1, 'rgba(232, 195, 122, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, size, size);

    // 8 delicate starlight / snowflake rays
    ctx.save();
    ctx.translate(c, c);
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      const isMajor = i % 2 === 0;
      const len = isMajor ? c * 0.92 : c * 0.62;
      const w = isMajor ? 2.4 : 1.4;
      const rayGrad = ctx.createLinearGradient(0, 0, 0, -len);
      rayGrad.addColorStop(0, 'rgba(255, 250, 230, 0.95)');
      rayGrad.addColorStop(0.55, 'rgba(255, 217, 138, 0.45)');
      rayGrad.addColorStop(1, 'rgba(232, 195, 122, 0)');
      ctx.fillStyle = rayGrad;
      ctx.beginPath();
      ctx.moveTo(-w, 0);
      ctx.lineTo(0, -len);
      ctx.lineTo(w, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

const STARDUST_TRAIL_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uProgress;
  attribute float aT;
  attribute float aSpreadX;
  attribute float aSpreadY;
  attribute float aSize;
  attribute float aSeed;
  varying float vAlpha;
  varying float vWarmth;

  void main() {
    // Continuously stream golden stardust forward along the winding S-curve through all 10 rings
    float t = fract(aT + uTime * 0.085);
    float z = 2.0 - t * 30.8;

    // Graceful winding ribbon curve weaving through the tunnel center toward the tree
    float curveX = sin(t * 7.2 + 0.4) * 0.58 * (1.0 - t * 0.45);
    float curveY = -0.82 + t * 0.14 + cos(t * 5.6) * 0.14 * (1.0 - t * 0.5);

    // Ribbon width tapers gently as it nears the glowing Christmas tree
    float taper = 1.0 - t * 0.52;
    float flutter = sin(uTime * 2.2 + aSeed * 18.0) * 0.045;
    vec3 pos = vec3(
      curveX + aSpreadX * taper + flutter,
      curveY + aSpreadY * taper + cos(uTime * 1.9 + aSeed * 12.0) * 0.03,
      z
    );

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float fadeEnds = smoothstep(0.0, 0.08, t) * smoothstep(1.0, 0.9, t);
    float twinkle = 0.72 + 0.28 * sin(uTime * 3.4 + aSeed * 42.0);
    vAlpha = fadeEnds * twinkle * (0.72 + uProgress * 0.35);
    vWarmth = aSeed;

    gl_PointSize = clamp(aSize * uPixelRatio * (5.2 / max(1.0, -mvPos.z)), 1.2, 18.0);
  }
`;

const STARDUST_TRAIL_FRAG = /* glsl */ `
  varying float vAlpha;
  varying float vWarmth;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    float core = exp(-d * d * 24.0);
    float halo = smoothstep(0.5, 0.05, d) * 0.55;
    vec3 gold = vec3(0.95, 0.79, 0.48);
    vec3 ivory = vec3(1.0, 0.96, 0.85);
    vec3 col = mix(gold, ivory, core * 0.8 + vWarmth * 0.25);

    gl_FragColor = vec4(col, (core + halo) * vAlpha);
  }
`;

const SPIRAL_TREE_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uBoost;
  attribute float aSize;
  attribute float aSeed;
  attribute vec3 aColor;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec3 pos = position;
    // Gentle living shimmer along the golden helix
    float shimmer = sin(uTime * 2.4 + aSeed * 25.0 + pos.y * 3.5);
    pos.x += shimmer * 0.014;
    pos.z += cos(uTime * 2.1 + aSeed * 19.0) * 0.014;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float twinkle = 0.72 + 0.28 * sin(uTime * 3.1 + aSeed * 48.0);
    vColor = aColor;
    vAlpha = twinkle * uBoost;

    gl_PointSize = clamp(aSize * uPixelRatio * (7.5 / max(1.0, -mvPos.z)), 1.5, 24.0);
  }
`;

const SPIRAL_TREE_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;
    float core = exp(-d * d * 20.0);
    float halo = smoothstep(0.5, 0.06, d) * 0.52;
    gl_FragColor = vec4(vColor, (core + halo) * vAlpha);
  }
`;

/**
 * Section 06 — Magical Christmas 10-Ring Portal Fly-Through:
 * 1. 10 ornate golden rings with sparkling snowflake/starlight circumference nodes
 * 2. Flowing, curved golden stardust ribbon weaving through all 10 rings
 * 3. Spiraling golden particle Christmas tree crowned with a radiant starburst star at tunnel's end
 */
export function buildRingTunnel(isMobile = false): RingTunnelInstance {
  const group = new THREE.Group();
  const rings: { mesh: THREE.Group; speed: number; baseZ: number; mat: THREE.MeshStandardMaterial }[] = [];
  const starTex = createStarburstTexture();
  const pixelRatio = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2) : 1;

  // 1. 10 ORNATE GOLDEN CHRISTMAS RINGS
  const ringCount = 10;
  const ringSpacing = 2.8;

  for (let i = 0; i < ringCount; i++) {
    const ringGroup = new THREE.Group();
    const radius = 2.55 + (i % 2) * 0.18;

    const ringGoldMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(i % 2 === 0 ? '#ffd98a' : '#e8c37a'),
      metalness: 0.84,
      roughness: 0.26,
      emissive: new THREE.Color('#8c5d18'),
      emissiveIntensity: 0.62,
    });

    // Outer & inner luminous filigree golden bands
    const outerBand = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 0.036, 8, isMobile ? 48 : 72),
      ringGoldMat
    );
    ringGroup.add(outerBand);

    const innerBand = new THREE.Mesh(
      new THREE.TorusGeometry(radius - 0.2, 0.022, 6, isMobile ? 44 : 64),
      ringGoldMat
    );
    ringGroup.add(innerBand);

    // Delicate decorative segmented filigree arcs between the outer and inner bands
    const segCount = 8;
    const arcLen = (Math.PI * 2) / segCount - 0.26;
    for (let s = 0; s < segCount; s++) {
      const startAngle = (s / segCount) * Math.PI * 2 + 0.13;
      const scrollArc = new THREE.Mesh(
        new THREE.TorusGeometry(radius - 0.1, 0.015, 6, 12, arcLen),
        ringGoldMat
      );
      scrollArc.rotation.z = startAngle;
      ringGroup.add(scrollArc);
    }

    // 8 sparkling snowflake / starlight nodes positioned around the ring circumference
    const nodePositions = new Float32Array(segCount * 3);
    for (let s = 0; s < segCount; s++) {
      const ang = (s / segCount) * Math.PI * 2;
      nodePositions[s * 3] = Math.cos(ang) * (radius - 0.1);
      nodePositions[s * 3 + 1] = Math.sin(ang) * (radius - 0.1);
      nodePositions[s * 3 + 2] = 0.03;
    }
    const nodeGeo = new THREE.BufferGeometry();
    nodeGeo.setAttribute('position', new THREE.BufferAttribute(nodePositions, 3));
    const nodeMat = new THREE.PointsMaterial({
      map: starTex,
      color: new THREE.Color('#fff1cc'),
      size: isMobile ? 0.44 : 0.52,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const starNodes = new THREE.Points(nodeGeo, nodeMat);
    ringGroup.add(starNodes);

    const baseZ = -i * ringSpacing;
    ringGroup.position.z = baseZ;
    ringGroup.rotation.z = i * 0.35;
    group.add(ringGroup);

    rings.push({
      mesh: ringGroup,
      speed: (i % 2 === 0 ? 1 : -1) * (0.14 + (i % 4) * 0.045),
      baseZ,
      mat: ringGoldMat,
    });
  }

  // 2. WINDING GOLDEN STARDUST TRAIL WEAVING THROUGH ALL 10 RINGS
  const trailCount = isMobile ? 420 : 950;
  const trailPos = new Float32Array(trailCount * 3);
  const trailT = new Float32Array(trailCount);
  const trailSpreadX = new Float32Array(trailCount);
  const trailSpreadY = new Float32Array(trailCount);
  const trailSize = new Float32Array(trailCount);
  const trailSeed = new Float32Array(trailCount);

  for (let i = 0; i < trailCount; i++) {
    trailT[i] = Math.random();
    // Gaussian-like ribbon cross-section (bright dense core + sparkling wispy edges)
    const r = (Math.random() + Math.random() - 1) * 0.52;
    trailSpreadX[i] = r;
    trailSpreadY[i] = (Math.random() - 0.5) * 0.24;
    trailSize[i] = 1.4 + Math.random() * 2.8;
    trailSeed[i] = Math.random();
  }

  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
  trailGeo.setAttribute('aT', new THREE.BufferAttribute(trailT, 1));
  trailGeo.setAttribute('aSpreadX', new THREE.BufferAttribute(trailSpreadX, 1));
  trailGeo.setAttribute('aSpreadY', new THREE.BufferAttribute(trailSpreadY, 1));
  trailGeo.setAttribute('aSize', new THREE.BufferAttribute(trailSize, 1));
  trailGeo.setAttribute('aSeed', new THREE.BufferAttribute(trailSeed, 1));

  const trailMat = new THREE.ShaderMaterial({
    vertexShader: STARDUST_TRAIL_VERT,
    fragmentShader: STARDUST_TRAIL_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uProgress: { value: 0 },
    },
  });
  const stardustTrail = new THREE.Points(trailGeo, trailMat);
  stardustTrail.frustumCulled = false;
  group.add(stardustTrail);

  // 3. SPIRALING GOLDEN CHRISTMAS TREE + RADIANT STARBURST STAR AT THE TUNNEL'S END
  const treeGroup = new THREE.Group();
  treeGroup.position.set(0, -0.05, -(ringCount * ringSpacing + 1.4));
  group.add(treeGroup);

  const treeCount = isMobile ? 480 : 1100;
  const treePos = new Float32Array(treeCount * 3);
  const treeCol = new Float32Array(treeCount * 3);
  const treeSize = new Float32Array(treeCount);
  const treeSeed = new Float32Array(treeCount);

  const treeHeight = 2.5;
  const baseRadius = 1.12;

  for (let i = 0; i < treeCount; i++) {
    const i3 = i * 3;
    const u = Math.random();
    treeSeed[i] = Math.random();

    if (u < 0.78) {
      // Twin interwoven conical golden helix ribbons winding gracefully to the star
      const h = Math.pow(Math.random(), 0.88); // 0 = base, 1 = apex
      const strand = i % 2 === 0 ? 0 : Math.PI;
      const turns = 6.5;
      const angle = h * Math.PI * 2 * turns + strand + (Math.random() - 0.5) * 0.24;
      const r = (1 - h) * baseRadius + (Math.random() - 0.5) * 0.06;

      treePos[i3] = Math.cos(angle) * r;
      treePos[i3 + 1] = h * treeHeight - 1.1;
      treePos[i3 + 2] = Math.sin(angle) * r;

      // Blend candlelight gold (#ffd98a) with warm ivory highlights
      const bright = Math.random();
      treeCol[i3] = 0.96 + bright * 0.04;
      treeCol[i3 + 1] = 0.8 + bright * 0.16;
      treeCol[i3 + 2] = 0.45 + bright * 0.4;
      treeSize[i] = 1.4 + Math.random() * 2.2;
    } else {
      // Inner soft golden ornament sparkles & rising fairy mist
      const h = Math.random();
      const angle = Math.random() * Math.PI * 2;
      const r = Math.random() * (1 - h) * baseRadius * 0.92;
      treePos[i3] = Math.cos(angle) * r;
      treePos[i3 + 1] = h * treeHeight - 1.1;
      treePos[i3 + 2] = Math.sin(angle) * r;

      treeCol[i3] = 1.0;
      treeCol[i3 + 1] = 0.93;
      treeCol[i3 + 2] = 0.74;
      treeSize[i] = 1.9 + Math.random() * 2.6;
    }
  }

  const treeGeo = new THREE.BufferGeometry();
  treeGeo.setAttribute('position', new THREE.BufferAttribute(treePos, 3));
  treeGeo.setAttribute('aColor', new THREE.BufferAttribute(treeCol, 3));
  treeGeo.setAttribute('aSize', new THREE.BufferAttribute(treeSize, 1));
  treeGeo.setAttribute('aSeed', new THREE.BufferAttribute(treeSeed, 1));

  const treeMat = new THREE.ShaderMaterial({
    vertexShader: SPIRAL_TREE_VERT,
    fragmentShader: SPIRAL_TREE_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uBoost: { value: 0.9 },
    },
  });
  const spiralTree = new THREE.Points(treeGeo, treeMat);
  treeGroup.add(spiralTree);

  // Radiant starburst star crowning the top of the golden Christmas tree
  const topStarMat = new THREE.SpriteMaterial({
    map: starTex,
    color: new THREE.Color('#fff5d6'),
    transparent: true,
    opacity: 0.98,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const topStar = new THREE.Sprite(topStarMat);
  topStar.position.set(0, treeHeight - 1.04, 0);
  topStar.scale.set(1.45, 1.45, 1);
  treeGroup.add(topStar);

  // Soft warm volumetric portal halo behind the Christmas tree
  const hazeCanvas = document.createElement('canvas');
  hazeCanvas.width = 128;
  hazeCanvas.height = 128;
  const hCtx = hazeCanvas.getContext('2d');
  if (hCtx) {
    const g = hCtx.createRadialGradient(64, 64, 2, 64, 64, 64);
    g.addColorStop(0, 'rgba(255, 236, 186, 0.78)');
    g.addColorStop(0.35, 'rgba(232, 195, 122, 0.3)');
    g.addColorStop(0.72, 'rgba(66, 94, 158, 0.12)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    hCtx.fillStyle = g;
    hCtx.fillRect(0, 0, 128, 128);
  }
  const hazeTex = new THREE.CanvasTexture(hazeCanvas);
  const hazeMat = new THREE.MeshBasicMaterial({
    map: hazeTex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0.65,
  });
  const hazePlane = new THREE.Mesh(new THREE.PlaneGeometry(11, 11), hazeMat);
  hazePlane.position.set(0, 0.15, -1.6);
  treeGroup.add(hazePlane);

  return {
    group,
    update(time, progress) {
      // Gentle counter-rotation & subtle shimmer across the 10 ornate golden rings
      for (let i = 0; i < rings.length; i++) {
        const r = rings[i];
        r.mesh.rotation.z = time * r.speed + r.baseZ * 0.1;
        r.mat.emissiveIntensity = 0.55 + 0.24 * Math.sin(time * 1.8 + i * 0.75) + progress * 0.25;
      }

      // Animate winding golden stardust trail
      trailMat.uniforms.uTime.value = time;
      trailMat.uniforms.uProgress.value = progress;

      // Spiraling Christmas tree rotates softly and grows brighter/more radiant as camera flies closer
      treeGroup.rotation.y = time * 0.34;
      const approachScale = 0.88 + progress * 0.42;
      treeGroup.scale.setScalar(approachScale);
      treeMat.uniforms.uTime.value = time;
      treeMat.uniforms.uBoost.value = 0.78 + progress * 0.58;

      // Radiant starburst star pulse
      const starPulse = (1.35 + Math.sin(time * 2.8) * 0.16) * (0.9 + progress * 0.35);
      topStar.scale.set(starPulse, starPulse, 1);
      hazeMat.opacity = 0.45 + progress * 0.45;
    },
  };
}
