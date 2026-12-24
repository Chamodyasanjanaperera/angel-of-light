import * as THREE from 'three';

export interface RingTunnelInstance {
  group: THREE.Group;
  update: (time: number, progress: number) => void;
}

/**
 * Section 06 — The Gateway of Light (3D Concentric Segmented Ring Tunnel)
 * 18 weathered-gold & midnight-stone segmented rings rotating independently,
 * with volumetric golden haze and swirling center particles echoing the loader emblem.
 */
export function buildRingTunnel(): RingTunnelInstance {
  const group = new THREE.Group();
  const rings: { mesh: THREE.Group; speed: number; baseZ: number }[] = [];

  const goldMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#d9b164'),
    metalness: 0.82,
    roughness: 0.34,
    emissive: new THREE.Color('#5a3d14'),
    emissiveIntensity: 0.38,
  });

  const stoneMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#191f2e'),
    metalness: 0.38,
    roughness: 0.72,
    emissive: new THREE.Color('#0c1222'),
    emissiveIntensity: 0.25,
  });

  const ringCount = 18;
  for (let i = 0; i < ringCount; i++) {
    const ringGroup = new THREE.Group();
    const radius = 2.45 + (i % 3) * 0.28;
    const isGold = i % 2 === 0;
    const segCount = isGold ? 4 : 6;
    const gap = isGold ? 0.24 : 0.16;
    const arcLen = (Math.PI * 2) / segCount - gap;

    for (let s = 0; s < segCount; s++) {
      const startAngle = (s / segCount) * Math.PI * 2;
      const torusGeo = new THREE.TorusGeometry(radius, isGold ? 0.045 : 0.085, 8, 22, arcLen);
      const seg = new THREE.Mesh(torusGeo, isGold ? goldMat : stoneMat);
      seg.rotation.z = startAngle;
      ringGroup.add(seg);
    }

    // Add delicate engraved inner gold wire on every third ring
    if (i % 3 === 0) {
      const wireGeo = new THREE.TorusGeometry(radius - 0.18, 0.012, 6, 48);
      const wire = new THREE.Mesh(wireGeo, goldMat);
      ringGroup.add(wire);
    }

    const baseZ = -i * 1.85;
    ringGroup.position.z = baseZ;
    ringGroup.rotation.z = i * 0.55;
    group.add(ringGroup);

    rings.push({
      mesh: ringGroup,
      speed: (i % 2 === 0 ? 1 : -1) * (0.18 + (i % 5) * 0.075),
      baseZ,
    });
  }

  // Volumetric golden haze glow at the far end of the gateway
  const hazeCanvas = document.createElement('canvas');
  hazeCanvas.width = 256;
  hazeCanvas.height = 256;
  const hCtx = hazeCanvas.getContext('2d');
  if (hCtx) {
    const g = hCtx.createRadialGradient(128, 128, 4, 128, 128, 128);
    g.addColorStop(0, 'rgba(255, 238, 196, 0.88)');
    g.addColorStop(0.32, 'rgba(232, 195, 122, 0.36)');
    g.addColorStop(0.7, 'rgba(72, 102, 168, 0.12)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    hCtx.fillStyle = g;
    hCtx.fillRect(0, 0, 256, 256);
  }
  const hazeTex = new THREE.CanvasTexture(hazeCanvas);
  const hazeMat = new THREE.MeshBasicMaterial({
    map: hazeTex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0.72,
  });
  const hazePlane = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), hazeMat);
  hazePlane.position.z = -33.5;
  group.add(hazePlane);

  // Swirling center stardust stream inside the tunnel
  const pCount = 900;
  const pPos = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    const t = i / pCount;
    const ang = t * Math.PI * 18 + Math.random() * 0.6;
    const rad = 0.25 + Math.random() * 2.1;
    pPos[i * 3] = Math.cos(ang) * rad;
    pPos[i * 3 + 1] = Math.sin(ang) * rad;
    pPos[i * 3 + 2] = -t * 33.0;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({
    color: new THREE.Color('#f4d898'),
    size: 0.065,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const tunnelDust = new THREE.Points(pGeo, pMat);
  group.add(tunnelDust);

  return {
    group,
    update(time, progress) {
      for (const r of rings) {
        r.mesh.rotation.z = time * r.speed + r.baseZ * 0.12;
      }
      tunnelDust.rotation.z = time * 0.22;
      hazeMat.opacity = 0.45 + Math.sin(progress * Math.PI) * 0.5;
    },
  };
}
