import * as THREE from 'three';

export interface CrystalInstance {
  group: THREE.Group;
  shell: THREE.Mesh;
  hitMesh: THREE.Mesh;
  artMaterial: THREE.ShaderMaterial;
  halo: THREE.Mesh;
  update: (time: number, mouseX: number, mouseY: number, hoverAmt: number) => void;
}

const CRYSTAL_ART_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CRYSTAL_ART_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uTime;
  uniform vec2 uParallax;
  uniform float uHover;
  uniform vec3 uTint;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    // Slightly zoomed UV with cursor-driven internal parallax so artwork feels recessed deep inside the glass
    vec2 uv = (vUv - 0.5) * 0.88 + 0.5;
    uv += uParallax * 0.055;

    // Subtle liquid glass refraction ripple (calm at rest, livelier on hover)
    float wave1 = sin(uv.y * 11.0 + uTime * 1.9) * cos(uv.x * 9.5 - uTime * 1.4);
    float wave2 = sin((uv.x + uv.y) * 13.0 - uTime * 2.2);
    uv += vec2(wave1, wave2) * (0.0022 + uHover * 0.0095);

    vec4 tex = texture2D(uMap, clamp(uv, 0.002, 0.998));

    // Self-illuminated, vivid warm grading so the inner portal glows naturally without grey fog
    vec3 col = tex.rgb * 1.12;

    // Gentle golden caustic shimmer sweeping across the glass interior
    float caustic = pow(max(0.0, sin(uv.x * 16.0 + uTime * 1.25) * sin(uv.y * 14.0 - uTime * 0.95)), 4.0);
    col += uTint * caustic * (0.08 + uHover * 0.16);

    // Organic faceted diamond/elliptical silhouette mask so the artwork sits cleanly inside the beveled crystal
    vec2 centered = (vUv - 0.5) * vec2(1.04, 1.02);
    float ellipseDist = length(centered);
    float diamondDist = (abs(centered.x) * 0.86 + abs(centered.y) * 0.72);
    float dist = mix(ellipseDist, diamondDist, 0.32);
    float mask = smoothstep(0.50, 0.34, dist);

    // Warm candlelight rim glow where the inner portal meets the glass bevels
    float rim = smoothstep(0.30, 0.48, dist) * mask;
    col += uTint * rim * (0.28 + uHover * 0.25);

    gl_FragColor = vec4(col, mask * uOpacity);
  }
`;

// Dedicated Fresnel + caustic facet sheen shader for jewel-like candlelight reflections without clouding the center
const CRYSTAL_FRESNEL_VERT = /* glsl */ `
  varying vec3 vNormalView;
  varying vec3 vViewDir;
  varying vec3 vWorldPos;

  void main() {
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vNormalView = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const CRYSTAL_FRESNEL_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uHover;
  uniform vec3 uGold;
  uniform vec3 uIvory;
  uniform float uOpacity;

  varying vec3 vNormalView;
  varying vec3 vViewDir;
  varying vec3 vWorldPos;

  void main() {
    float ndotv = clamp(abs(dot(normalize(vNormalView), normalize(vViewDir))), 0.0, 1.0);
    // Crisp Fresnel rim: virtually zero in the center so the inner image stays 100% clear
    float fresnel = pow(1.0 - ndotv, 2.75);

    // Upper-right tungsten candlelight specular glint across beveled facets
    vec3 lightDir = normalize(vec3(0.7, 0.65, 0.55));
    vec3 halfVec = normalize(lightDir + normalize(vViewDir));
    float spec = pow(max(dot(normalize(vNormalView), halfVec), 0.0), 28.0);

    // Subtle animated liquid caustic shimmer on hover
    float shimmer = 0.5 + 0.5 * sin(vWorldPos.y * 5.5 - uTime * 2.4 + vWorldPos.x * 4.0);
    float causticBand = pow(shimmer, 4.0) * (0.14 + uHover * 0.35) * fresnel;

    vec3 col = mix(uGold, uIvory, spec * 0.72 + fresnel * 0.22);
    float alpha = (fresnel * (0.42 + uHover * 0.22) + spec * (0.48 + uHover * 0.26) + causticBand) * uOpacity;

    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.82));
  }
`;

/**
 * Create an irregularly beveled, organic 3D crystal geometry
 */
function createIrregularCrystalGeometry(radiusX: number, radiusY: number, radiusZ: number, seed: number) {
  const geo = new THREE.IcosahedronGeometry(1, 2);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);

    // Organic irregular beveling & elongated crystal silhouette
    const n1 = Math.sin(x * 3.1 + seed) * Math.cos(y * 2.7 - seed * 0.5);
    const n2 = Math.cos(z * 3.4 + y * 2.2 + seed);
    const facet = 1.0 + n1 * 0.09 + n2 * 0.06;

    // Taper slightly at top and bottom like a natural uncut quartz prism
    const taper = 1.0 - Math.pow(Math.abs(y), 2.6) * 0.24;

    x *= radiusX * facet * taper;
    y *= radiusY * (1.0 + n1 * 0.05);
    z *= radiusZ * facet * taper;

    pos.setXYZ(i, x, y, z);
  }

  // Convert to non-indexed so flatShading normals are razor-sharp per jewel facet
  const nonIndexed = geo.toNonIndexed();
  nonIndexed.computeVertexNormals();
  geo.dispose();
  return nonIndexed;
}

export function buildGlassCrystal(
  texture: THREE.Texture,
  options: {
    warmAmber?: boolean;
    seed: number;
    artAspect: number;
  }
): CrystalInstance {
  const group = new THREE.Group();
  const goldTint = options.warmAmber ? new THREE.Color('#f6c370') : new THREE.Color('#e8c37a');
  const ivoryTint = new THREE.Color('#f6f0e4');

  // 1. Self-illuminated Inner Image Portal (rendered BEFORE the glass shell so it is always vivid & clear)
  const artW = options.artAspect >= 1 ? 2.28 : 2.02;
  const artH = options.artAspect >= 1 ? Math.max(1.85, artW / options.artAspect * 1.18) : 2.68;
  const artGeo = new THREE.PlaneGeometry(artW, artH, 16, 16);
  const artMaterial = new THREE.ShaderMaterial({
    vertexShader: CRYSTAL_ART_VERT,
    fragmentShader: CRYSTAL_ART_FRAG,
    transparent: true,
    depthWrite: false,
    uniforms: {
      uMap: { value: texture },
      uTime: { value: 0 },
      uParallax: { value: new THREE.Vector2(0, 0) },
      uHover: { value: 0 },
      uTint: { value: goldTint },
      uOpacity: { value: 1.0 },
    },
  });

  const artPlane = new THREE.Mesh(artGeo, artMaterial);
  artPlane.position.z = -0.06; // Slightly recessed inside the crystal for genuine depth
  artPlane.renderOrder = 2;
  group.add(artPlane);

  // 2. True Clear Faceted Jewel-Glass Shell (no opaque grey transmission fill)
  const shellGeo = createIrregularCrystalGeometry(1.42, 1.88, 0.84, options.seed);
  const shellMat = new THREE.MeshPhysicalMaterial({
    color: options.warmAmber ? new THREE.Color('#fff5e0') : new THREE.Color('#f8f2e8'),
    transparent: true,
    opacity: 0.21,
    roughness: 0.05,
    metalness: 0.1,
    ior: 1.45,
    reflectivity: 0.9,
    specularIntensity: 1.0,
    specularColor: goldTint,
    iridescence: 0.42,
    iridescenceIOR: 1.32,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    depthWrite: false,
    flatShading: true,
  });

  const shell = new THREE.Mesh(shellGeo, shellMat);
  shell.renderOrder = 4;
  group.add(shell);

  // 3. Fresnel & Candlelight Caustic Rim Sheen Shell (additive, center stays crystal clear)
  const fresnelMat = new THREE.ShaderMaterial({
    vertexShader: CRYSTAL_FRESNEL_VERT,
    fragmentShader: CRYSTAL_FRESNEL_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uHover: { value: 0 },
      uGold: { value: goldTint },
      uIvory: { value: ivoryTint },
      uOpacity: { value: 1.0 },
    },
  });
  const fresnelShell = new THREE.Mesh(shellGeo, fresnelMat);
  fresnelShell.scale.setScalar(1.004);
  fresnelShell.renderOrder = 5;
  shell.add(fresnelShell);

  // 4. Thin Warm Antique-Gold Faceted Edge Highlights (#e8c37a at 0.38 opacity)
  const edgesGeo = new THREE.EdgesGeometry(shellGeo, 15);
  const edgesMat = new THREE.LineBasicMaterial({
    color: goldTint,
    transparent: true,
    opacity: 0.38,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const edges = new THREE.LineSegments(edgesGeo, edgesMat);
  edges.scale.setScalar(1.006);
  edges.renderOrder = 6;
  shell.add(edges);

  // 5. Soft Golden Caustic Halo Behind Crystal
  const haloCanvas = document.createElement('canvas');
  haloCanvas.width = 256;
  haloCanvas.height = 256;
  const hCtx = haloCanvas.getContext('2d');
  if (hCtx) {
    const grad = hCtx.createRadialGradient(128, 128, 12, 128, 128, 128);
    grad.addColorStop(0, options.warmAmber ? 'rgba(246, 190, 102, 0.56)' : 'rgba(232, 195, 122, 0.46)');
    grad.addColorStop(0.45, options.warmAmber ? 'rgba(218, 140, 62, 0.2)' : 'rgba(130, 162, 224, 0.14)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    hCtx.fillStyle = grad;
    hCtx.fillRect(0, 0, 256, 256);
  }
  const haloTex = new THREE.CanvasTexture(haloCanvas);
  const haloMat = new THREE.MeshBasicMaterial({
    map: haloTex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0.78,
  });
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 5.8), haloMat);
  halo.position.z = -1.1;
  halo.renderOrder = 1;
  group.add(halo);

  // Invisible raycast hit proxy for smooth click/hover detection
  const hitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.85, 12, 12),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  group.add(hitMesh);

  let smoothHover = 0;

  return {
    group,
    shell,
    hitMesh,
    artMaterial,
    halo,
    update(time, mouseX, mouseY, hoverAmt) {
      smoothHover += (hoverAmt - smoothHover) * 0.08;

      // Gentle levitation + cursor-responsive liquid tilt
      group.position.y = Math.sin(time * 0.72 + options.seed) * 0.11;
      const targetRotY = mouseX * 0.24 + Math.sin(time * 0.35 + options.seed) * 0.1;
      const targetRotX = -mouseY * 0.16 + Math.cos(time * 0.42 + options.seed) * 0.05;
      shell.rotation.y += (targetRotY - shell.rotation.y) * 0.06;
      shell.rotation.x += (targetRotX - shell.rotation.x) * 0.06;

      // Subtle scale breath & glass brilliance on hover
      const sc = 1 + smoothHover * 0.045;
      shell.scale.setScalar(sc);
      shellMat.opacity = 0.21 + smoothHover * 0.06;
      edgesMat.opacity = 0.36 + smoothHover * 0.14;

      const alphaFactor = Math.min(1, artMaterial.uniforms.uOpacity.value / 0.96);
      fresnelMat.uniforms.uTime.value = time;
      fresnelMat.uniforms.uHover.value = smoothHover;
      fresnelMat.uniforms.uOpacity.value = alphaFactor;

      artMaterial.uniforms.uTime.value = time;
      artMaterial.uniforms.uParallax.value.set(mouseX, mouseY);
      artMaterial.uniforms.uHover.value = smoothHover;

      // Subtle internal counter-angle for convincing optical depth inside the glass
      artPlane.rotation.y = shell.rotation.y * 0.32;
      artPlane.rotation.x = shell.rotation.x * 0.32;

      haloMat.opacity = (0.68 + smoothHover * 0.28 + Math.sin(time * 1.1) * 0.06) * alphaFactor;
    },
  };
}
