'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import {
  generateAraliyaSculpture,
  generateLoaderEmblem,
  sampleImageToParticles,
  type ParticleCloudData,
} from '@/lib/webgl/particleSamplers';
import {
  AMBIENT_DUST_FRAGMENT,
  AMBIENT_DUST_VERTEX,
  PARTICLE_FRAGMENT_SHADER,
  PARTICLE_VERTEX_SHADER,
} from '@/lib/webgl/particleShaders';
import { buildGlassCrystal, type CrystalInstance } from '@/lib/webgl/crystalBuilder';
import { buildRingTunnel } from '@/lib/webgl/ringTunnelBuilder';

export interface SceneTimelineState {
  // 0 = Hero, 1 = Transition->Sanctuary, 2 = Crystal I, 3 = Crystal II, 4 = Tunnel, 5 = Carousel, 6 = Storybook
  heroTransition: number; // 0..1 (Section 03)
  crystal1Alpha: number; // 0..1 (Section 04)
  crystal2Alpha: number; // 0..1 (Section 05)
  tunnelProgress: number; // 0..1 (Section 06)
  tunnelAlpha: number; // 0..1
  carouselAlpha: number; // 0..1 (Section 07)
  storybookAlpha: number; // 0..1 (Section 08)
  activeCrystalModal: 0 | 1 | 2;
}

interface AngelSceneCanvasProps {
  timelineRef: React.MutableRefObject<SceneTimelineState>;
  carouselSlide: number;
  onLoadProgress: (pct: number) => void;
  onLoaderComplete: () => void;
  onCrystalClick: (id: 1 | 2) => void;
  onCrystalHoverChange?: (hovering: boolean) => void;
  onSwipeSlide?: (dir: 1 | -1) => void;
}

function setCloudAttributes(
  geo: THREE.BufferGeometry,
  start: ParticleCloudData,
  target: ParticleCloudData
) {
  geo.setAttribute('position', new THREE.BufferAttribute(start.positions, 3));
  geo.setAttribute('aTargetPos', new THREE.BufferAttribute(target.positions, 3));
  geo.setAttribute('aColorStart', new THREE.BufferAttribute(start.colors, 3));
  geo.setAttribute('aColorTarget', new THREE.BufferAttribute(target.colors, 3));
  geo.setAttribute('aSizeStart', new THREE.BufferAttribute(start.sizes, 1));
  geo.setAttribute('aSizeTarget', new THREE.BufferAttribute(target.sizes, 1));
  geo.setAttribute('aRingGroup', new THREE.BufferAttribute(start.ringGroups, 1));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(start.seeds, 1));
}

export default function AngelSceneCanvas({
  timelineRef,
  carouselSlide,
  onLoadProgress,
  onLoaderComplete,
  onCrystalClick,
  onCrystalHoverChange,
  onSwipeSlide,
}: AngelSceneCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const carouselMorphRef = useRef<{
    triggerMorph: (nextIdx: number) => void;
  } | null>(null);
  const currentSlideRef = useRef(0);

  // Trigger smooth 3D particle morph whenever carouselSlide changes
  useEffect(() => {
    if (carouselSlide !== currentSlideRef.current) {
      currentSlideRef.current = carouselSlide;
      carouselMorphRef.current?.triggerMorph(carouselSlide);
    }
  }, [carouselSlide]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isMobile = window.innerWidth < 768;
    const heroParticleCount = isMobile ? 13000 : 24000;
    const keepsakeParticleCount = isMobile ? 8000 : 14500;

    // 1. Renderer & Scene
    const renderer = new THREE.WebGLRenderer({
      antialias: !isMobile,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // Procedural warm candlelight studio PMREM environment for crisp physical glass refraction & bevel glints
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color('#060810');
    const envKey = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 14),
      new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe3ad'), side: THREE.DoubleSide })
    );
    envKey.position.set(8, 7, 5);
    envKey.lookAt(0, 0, 0);
    envScene.add(envKey);

    const envFill = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 12),
      new THREE.MeshBasicMaterial({ color: new THREE.Color('#4d68a8'), side: THREE.DoubleSide })
    );
    envFill.position.set(-9, -4, 4);
    envFill.lookAt(0, 0, 0);
    envScene.add(envFill);

    const envRim = new THREE.Mesh(
      new THREE.PlaneGeometry(10, 6),
      new THREE.MeshBasicMaterial({ color: new THREE.Color('#e8c37a'), side: THREE.DoubleSide })
    );
    envRim.position.set(0, 8, -7);
    envRim.lookAt(0, 0, 0);
    envScene.add(envRim);

    const envRT = pmremGenerator.fromScene(envScene, 0.04);
    scene.environment = envRT.texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      42,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.1,
      120
    );
    camera.position.set(0, 0, 6.4);

    // 2. Warm Cinematic Lighting (diffused tungsten from upper-right + deep midnight fill)
    const ambientLight = new THREE.AmbientLight('#8f9ec4', 0.65);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight('#f8d594', 2.4);
    keyLight.position.set(5.5, 5.2, 4.5);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight('#e8c37a', 3.4, 24);
    rimLight.position.set(-4.2, -1.8, 3.6);
    scene.add(rimLight);

    const warmCoreLight = new THREE.PointLight('#f6b963', 0, 22);
    warmCoreLight.position.set(0.4, 1.2, 2.5);
    scene.add(warmCoreLight);

    // 3. Ambient Drifting Gold Dust (always alive in the dark void)
    const dustCount = isMobile ? 220 : 480;
    const dustPos = new Float32Array(dustCount * 3);
    const dustScale = new Float32Array(dustCount);
    const dustSeed = new Float32Array(dustCount);
    for (let i = 0; i < dustCount; i++) {
      dustPos[i * 3] = (Math.random() - 0.5) * 14;
      dustPos[i * 3 + 1] = (Math.random() - 0.5) * 8;
      dustPos[i * 3 + 2] = (Math.random() - 0.5) * 8 - 1;
      dustScale[i] = 1.2 + Math.random() * 2.4;
      dustSeed[i] = Math.random();
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    dustGeo.setAttribute('aScale', new THREE.BufferAttribute(dustScale, 1));
    dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(dustSeed, 1));
    const dustMat = new THREE.ShaderMaterial({
      vertexShader: AMBIENT_DUST_VERTEX,
      fragmentShader: AMBIENT_DUST_FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: renderer.getPixelRatio() },
      },
    });
    const ambientDust = new THREE.Points(dustGeo, dustMat);
    scene.add(ambientDust);

    // 4. Section 01 Loader Emblem -> Section 02 Hero Particle Portrait (Same GPU Buffer = True Morph!)
    const emblemData = generateLoaderEmblem(heroParticleCount);
    const heroGeo = new THREE.BufferGeometry();
    setCloudAttributes(heroGeo, emblemData, emblemData);

    const heroMat = new THREE.ShaderMaterial({
      vertexShader: PARTICLE_VERTEX_SHADER,
      fragmentShader: PARTICLE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uAssemble: { value: 0.06 },
        uMorph: { value: 0 },
        uRingSpin: { value: 1 },
        uExpand: { value: 0 },
        uPixelRatio: { value: renderer.getPixelRatio() },
        uPointScale: { value: isMobile ? 2.8 : 3.2 },
        uOpacity: { value: 1 },
        uMousePos: { value: new THREE.Vector3(99, 99, 0) },
        uMouseVel: { value: new THREE.Vector2(0, 0) },
        uMouseActive: { value: 0 },
      },
    });
    const heroPoints = new THREE.Points(heroGeo, heroMat);
    scene.add(heroPoints);

    // 5. Section 06: 10-Ring Magical Christmas Portal Tunnel
    const ringTunnel = buildRingTunnel(window.innerWidth < 768);
    ringTunnel.group.visible = false;
    scene.add(ringTunnel.group);

    // 6. Section 07: Morphing Keepsakes Carousel + Softly Lit Circular Pedestal
    const carouselGroup = new THREE.Group();
    carouselGroup.visible = false;
    scene.add(carouselGroup);

    // Softly lit circular antique-gold & obsidian platform
    const pedestalGeo = new THREE.CylinderGeometry(2.35, 2.55, 0.14, 64);
    const pedestalMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#0d1019'),
      metalness: 0.65,
      roughness: 0.36,
      emissive: new THREE.Color('#2a1e0b'),
      emissiveIntensity: 0.35,
    });
    const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
    pedestal.position.y = -1.92;
    carouselGroup.add(pedestal);

    const pedestalRim = new THREE.Mesh(
      new THREE.TorusGeometry(2.38, 0.018, 8, 80),
      new THREE.MeshBasicMaterial({
        color: '#e8c37a',
        transparent: true,
        opacity: 0.65,
      })
    );
    pedestalRim.rotation.x = Math.PI / 2;
    pedestalRim.position.y = -1.85;
    carouselGroup.add(pedestalRim);

    const keepsakeMat = new THREE.ShaderMaterial({
      vertexShader: PARTICLE_VERTEX_SHADER,
      fragmentShader: PARTICLE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uAssemble: { value: 1 },
        uMorph: { value: 0 },
        uRingSpin: { value: 0 },
        uExpand: { value: 0 },
        uPixelRatio: { value: renderer.getPixelRatio() },
        uPointScale: { value: isMobile ? 2.6 : 3.0 },
        uOpacity: { value: 0 },
        uMousePos: { value: new THREE.Vector3(99, 99, 0) },
        uMouseVel: { value: new THREE.Vector2(0, 0) },
        uMouseActive: { value: 0 },
      },
    });
    const keepsakeGeo = new THREE.BufferGeometry();
    const initialAraliya = generateAraliyaSculpture(keepsakeParticleCount);
    setCloudAttributes(keepsakeGeo, initialAraliya, initialAraliya);
    const keepsakePoints = new THREE.Points(keepsakeGeo, keepsakeMat);
    keepsakePoints.position.y = 0.08;
    carouselGroup.add(keepsakePoints);

    // References to asynchronously loaded crystals & keepsake clouds
    let crystal1: CrystalInstance | null = null;
    let crystal2: CrystalInstance | null = null;
    const keepsakeClouds: (ParticleCloudData | null)[] = [null, initialAraliya, null];
    let activeKeepsakeIdx = 0;

    carouselMorphRef.current = {
      triggerMorph(nextIdx: number) {
        const fromCloud = keepsakeClouds[activeKeepsakeIdx] || initialAraliya;
        const toCloud = keepsakeClouds[nextIdx] || initialAraliya;
        setCloudAttributes(keepsakeGeo, fromCloud, toCloud);
        keepsakeGeo.attributes.position.needsUpdate = true;
        keepsakeGeo.attributes.aTargetPos.needsUpdate = true;
        keepsakeGeo.attributes.aColorStart.needsUpdate = true;
        keepsakeGeo.attributes.aColorTarget.needsUpdate = true;
        keepsakeGeo.attributes.aSizeStart.needsUpdate = true;
        keepsakeGeo.attributes.aSizeTarget.needsUpdate = true;
        activeKeepsakeIdx = nextIdx;

        keepsakeMat.uniforms.uMorph.value = 0;
        gsap.to(keepsakeMat.uniforms.uMorph, {
          value: 1,
          duration: 1.55,
          ease: 'power2.inOut',
        });
      },
    };

    // 7. Real Asset Preloader synced to Section 01 Loader Percentage
    let disposed = false;
    const texLoader = new THREE.TextureLoader();

    function loadTex(url: string): Promise<THREE.Texture> {
      return new Promise((resolve, reject) => {
        texLoader.load(
          url,
          (t) => {
            t.colorSpace = THREE.SRGBColorSpace;
            resolve(t);
          },
          undefined,
          reject
        );
      });
    }

    async function bootstrapAssets() {
      let progress = 8;
      const report = (p: number) => {
        progress = Math.max(progress, Math.min(100, Math.round(p)));
        if (!disposed) {
          onLoadProgress(progress);
          gsap.to(heroMat.uniforms.uAssemble, {
            value: progress / 100,
            duration: 0.65,
            ease: 'power2.out',
            overwrite: 'auto',
          });
        }
      };
      report(12);

      // Load hero portrait particles + crystal textures + keepsake particles
      const heroPromise = sampleImageToParticles(
        '/assets/photos/chukus-dress.jpg',
        heroParticleCount,
        'portrait',
        2.95,
        3.95
      ).then((cloud) => {
        report(progress + 26);
        return cloud;
      });

      const treeTexPromise = loadTex('/assets/art/golden-tree.jpg').then((t) => {
        report(progress + 14);
        return t;
      });

      const waterTexPromise = loadTex('/assets/art/water-portrait.jpg').then((t) => {
        report(progress + 14);
        return t;
      });

      const treeCloudPromise = sampleImageToParticles(
        '/assets/art/particle-tree.jpg',
        keepsakeParticleCount,
        'tree',
        4.4,
        2.75
      ).then((cloud) => {
        report(progress + 16);
        return cloud;
      });

      const bookCloudPromise = sampleImageToParticles(
        '/assets/art/storybook-cover.jpg',
        keepsakeParticleCount,
        'book',
        2.55,
        3.35
      ).then((cloud) => {
        report(progress + 14);
        return cloud;
      });

      // Also warm up the 4 hero frame images so they fade in instantaneously
      const frameUrls = [
        '/assets/photos/awarakale-selfie.jpg',
        '/assets/photos/cosmos-2.jpg',
        '/assets/photos/cosmos-9.jpg',
        '/assets/photos/happy-pill-mirror.jpg',
      ];
      const framesPromise = Promise.all(
        frameUrls.map(
          (u) =>
            new Promise<void>((res) => {
              const i = new Image();
              i.onload = () => res();
              i.onerror = () => res();
              i.src = u;
            })
        )
      ).then(() => report(progress + 6));

      const [heroCloud, treeTex, waterTex, treeCloud, bookCloud] = await Promise.all([
        heroPromise,
        treeTexPromise,
        waterTexPromise,
        treeCloudPromise,
        bookCloudPromise,
        framesPromise,
      ]);

      if (disposed) return;

      // Wire Hero Portrait as the morph target of the Loader Emblem!
      setCloudAttributes(heroGeo, emblemData, heroCloud);
      heroGeo.attributes.aTargetPos.needsUpdate = true;
      heroGeo.attributes.aColorTarget.needsUpdate = true;
      heroGeo.attributes.aSizeTarget.needsUpdate = true;

      // Build 3D Glass Crystal I ("Roots of Gold")
      crystal1 = buildGlassCrystal(treeTex, { warmAmber: false, seed: 1.7, artAspect: 16 / 9 });
      crystal1.group.visible = false;
      scene.add(crystal1.group);

      // Build 3D Glass Crystal II ("The Light You Carry")
      crystal2 = buildGlassCrystal(waterTex, { warmAmber: true, seed: 4.3, artAspect: 3 / 4 });
      crystal2.group.visible = false;
      scene.add(crystal2.group);

      // Wire Section 07 Keepsake Slides (01: Luminous Tree, 02: White Araliya, 03: Her Storybook)
      keepsakeClouds[0] = treeCloud;
      keepsakeClouds[1] = initialAraliya;
      keepsakeClouds[2] = bookCloud;
      setCloudAttributes(keepsakeGeo, treeCloud, treeCloud);
      activeKeepsakeIdx = 0;

      report(100);

      // Hold the completed golden Araliya emblem briefly so she admires it, then disintegrate -> reconstruct Hero Portrait!
      setTimeout(() => {
        if (disposed) return;
        gsap.to(heroMat.uniforms.uRingSpin, { value: 0, duration: 1.1, ease: 'power2.out' });
        gsap.to(heroMat.uniforms.uPointScale, {
          value: isMobile ? 1.45 : 1.55,
          duration: 2.2,
          ease: 'power2.inOut',
        });
        gsap.to(heroMat.uniforms.uOpacity, {
          value: 0.62,
          duration: 2.2,
          ease: 'power2.inOut',
        });
        gsap.to(heroMat.uniforms.uMorph, {
          value: 1,
          duration: 2.35,
          ease: 'power3.inOut',
          onComplete: () => {
            if (!disposed) onLoaderComplete();
          },
        });
      }, 650);
    }

    bootstrapAssets().catch(() => {
      if (!disposed) {
        onLoadProgress(100);
        onLoaderComplete();
      }
    });

    // 8. Interactive Pointer, Raycasting, Spring-Return Velocity & Carousel Drag/Swipe
    const ndcMouse = new THREE.Vector2(0, 0);
    const targetWorldMouse = new THREE.Vector3(99, 99, 0);
    const smoothWorldMouse = new THREE.Vector3(99, 99, 0);
    const mouseVel = new THREE.Vector2(0, 0);
    let pointerInside = false;
    let smoothMouseActive = 0;

    const raycaster = new THREE.Raycaster();
    const planeZ0 = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const rayHit = new THREE.Vector3();
    let hoveringCrystal: 0 | 1 | 2 = 0;

    // Carousel drag-to-orbit / swipe-to-switch
    let draggingCarousel = false;
    let dragStartX = 0;
    let carouselRotYTarget = 0;
    let carouselRotY = 0;

    function updatePointerWorld(clientX: number, clientY: number) {
      const rect = renderer.domElement.getBoundingClientRect();
      ndcMouse.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      ndcMouse.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
      pointerInside = true;

      raycaster.setFromCamera(ndcMouse, camera);
      if (raycaster.ray.intersectPlane(planeZ0, rayHit)) {
        const vx = rayHit.x - targetWorldMouse.x;
        const vy = rayHit.y - targetWorldMouse.y;
        if (Math.abs(vx) < 3 && Math.abs(vy) < 3) {
          mouseVel.x = THREE.MathUtils.lerp(mouseVel.x, vx, 0.45);
          mouseVel.y = THREE.MathUtils.lerp(mouseVel.y, vy, 0.45);
        }
        targetWorldMouse.copy(rayHit);
      }
    }

    function onPointerMove(e: PointerEvent) {
      updatePointerWorld(e.clientX, e.clientY);

      if (draggingCarousel && timelineRef.current.carouselAlpha > 0.45) {
        const dx = e.clientX - dragStartX;
        carouselRotYTarget += dx * 0.0065;
        dragStartX = e.clientX;
      }
    }

    function onPointerDown(e: PointerEvent) {
      updatePointerWorld(e.clientX, e.clientY);

      if (timelineRef.current.carouselAlpha > 0.5) {
        draggingCarousel = true;
        dragStartX = e.clientX;
      }
    }

    function onPointerUp(e: PointerEvent) {
      if (draggingCarousel) {
        draggingCarousel = false;
      }

      // Check click on Crystal I or Crystal II
      const st = timelineRef.current;
      if (st.activeCrystalModal !== 0) return;

      const rect = renderer.domElement.getBoundingClientRect();
      ndcMouse.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      ndcMouse.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
      raycaster.setFromCamera(ndcMouse, camera);

      if (st.crystal1Alpha > 0.55 && crystal1 && crystal1.group.visible) {
        const hits = raycaster.intersectObject(crystal1.hitMesh, false);
        if (hits.length > 0) {
          onCrystalClick(1);
          return;
        }
      }
      if (st.crystal2Alpha > 0.55 && crystal2 && crystal2.group.visible) {
        const hits = raycaster.intersectObject(crystal2.hitMesh, false);
        if (hits.length > 0) {
          onCrystalClick(2);
        }
      }
    }

    function onPointerLeave() {
      pointerInside = false;
      draggingCarousel = false;
    }

    // Touch swipe for Section 07 Carousel
    let touchStartX = 0;
    function onTouchStart(e: TouchEvent) {
      if (e.touches[0]) touchStartX = e.touches[0].clientX;
    }
    function onTouchEnd(e: TouchEvent) {
      if (timelineRef.current.carouselAlpha < 0.5 || !e.changedTouches[0]) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      if (Math.abs(dx) > 55 && onSwipeSlide) {
        onSwipeSlide(dx < 0 ? 1 : -1);
      }
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });

    // Resize Observer
    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObs = new ResizeObserver(onResize);
    resizeObs.observe(container);

    // 9. Master 60 FPS Render Loop (pauses cleanly when tab is hidden)
    const clock = new THREE.Clock();
    let rafId = 0;
    let isTabHidden = document.hidden;

    const onVisibilityChange = () => {
      isTabHidden = document.hidden;
      if (isTabHidden) {
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        clock.stop();
      } else {
        clock.start();
        if (!disposed && !rafId) {
          rafId = requestAnimationFrame(animate);
        }
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    function animate() {
      if (isTabHidden) return;
      rafId = requestAnimationFrame(animate);
      const time = clock.getElapsedTime();
      const st = timelineRef.current;

      // Smooth damped cursor physics & spring-return decay
      smoothMouseActive += ((pointerInside ? 1 : 0) - smoothMouseActive) * 0.08;
      smoothWorldMouse.lerp(targetWorldMouse, 0.14);
      mouseVel.multiplyScalar(0.86);

      dustMat.uniforms.uTime.value = time;

      // Update Hero Particle Portrait (Sections 01–03)
      const heroVisible = st.heroTransition < 0.99;
      heroPoints.visible = heroVisible;
      if (heroVisible) {
        heroMat.uniforms.uTime.value = time;
        heroMat.uniforms.uExpand.value = st.heroTransition;
        heroMat.uniforms.uMousePos.value.copy(smoothWorldMouse);
        heroMat.uniforms.uMouseVel.value.copy(mouseVel);
        heroMat.uniforms.uMouseActive.value = smoothMouseActive * (1 - st.heroTransition);

        // Subtle 3D portrait tilt following cursor
        heroPoints.rotation.y += (ndcMouse.x * 0.14 - heroPoints.rotation.y) * 0.05;
        heroPoints.rotation.x += (-ndcMouse.y * 0.09 - heroPoints.rotation.x) * 0.05;
      }

      // Raycast hover check for Crystals I & II
      let nextHover: 0 | 1 | 2 = 0;
      if (pointerInside && st.activeCrystalModal === 0) {
        raycaster.setFromCamera(ndcMouse, camera);
        if (st.crystal1Alpha > 0.55 && crystal1 && crystal1.group.visible) {
          if (raycaster.intersectObject(crystal1.hitMesh, false).length > 0) nextHover = 1;
        } else if (st.crystal2Alpha > 0.55 && crystal2 && crystal2.group.visible) {
          if (raycaster.intersectObject(crystal2.hitMesh, false).length > 0) nextHover = 2;
        }
      }
      if (nextHover !== hoveringCrystal) {
        hoveringCrystal = nextHover;
        renderer.domElement.style.cursor = nextHover ? 'pointer' : '';
        onCrystalHoverChange?.(nextHover !== 0);
      }

      // Update Crystal I (Section 04: Roots of Gold)
      if (crystal1) {
        const show1 = st.crystal1Alpha > 0.01;
        crystal1.group.visible = show1;
        if (show1) {
          const modalZoom = st.activeCrystalModal === 1 ? 1.28 : 1.0;
          const sc = (0.72 + st.crystal1Alpha * 0.28) * modalZoom;
          crystal1.group.scale.setScalar(sc);
          crystal1.group.position.z = (1 - st.crystal1Alpha) * -2.2;
          crystal1.artMaterial.uniforms.uOpacity.value = st.crystal1Alpha * 0.96;
          crystal1.update(time, ndcMouse.x, ndcMouse.y, hoveringCrystal === 1 ? 1 : 0);
        }
      }

      // Update Crystal II (Section 05: The Light You Carry — warmer golden-amber glow)
      if (crystal2) {
        const show2 = st.crystal2Alpha > 0.01;
        crystal2.group.visible = show2;
        if (show2) {
          const modalZoom = st.activeCrystalModal === 2 ? 1.28 : 1.0;
          const sc = (0.72 + st.crystal2Alpha * 0.28) * modalZoom;
          crystal2.group.scale.setScalar(sc);
          crystal2.group.position.z = (1 - st.crystal2Alpha) * -2.2;
          crystal2.artMaterial.uniforms.uOpacity.value = st.crystal2Alpha * 0.96;
          crystal2.update(time, ndcMouse.x, ndcMouse.y, hoveringCrystal === 2 ? 1 : 0);
        }
      }

      // Shift warm amber light smoothly during Crystal II & Carousel
      warmCoreLight.intensity = st.crystal2Alpha * 3.8 + st.carouselAlpha * 2.4;

      // Update Section 06: 10-Ring Magical Christmas Portal Fly-Through
      const showTunnel = st.tunnelAlpha > 0.01;
      ringTunnel.group.visible = showTunnel;
      if (showTunnel) {
        // Glide smoothly through all 10 golden rings toward the spiraling Christmas tree at z = -29.4
        ringTunnel.group.position.z = st.tunnelProgress * 27.5 - 2.0;
        ringTunnel.update(time, st.tunnelProgress);
      }

      // Update Section 07: Morphing Particle Keepsakes Carousel (softly yields to Section 08 Storybook)
      const effectiveCarouselAlpha = st.carouselAlpha * (1 - st.storybookAlpha);
      const showCarousel = effectiveCarouselAlpha > 0.01;
      carouselGroup.visible = showCarousel;
      if (showCarousel) {
        keepsakeMat.uniforms.uTime.value = time;
        keepsakeMat.uniforms.uOpacity.value = effectiveCarouselAlpha;

        // Gentle autonomous spin + user drag orbit
        if (!draggingCarousel) {
          carouselRotYTarget += 0.0022;
        }
        carouselRotY += (carouselRotYTarget - carouselRotY) * 0.08;
        keepsakePoints.rotation.y = carouselRotY;
        keepsakePoints.rotation.x += (-ndcMouse.y * 0.1 - keepsakePoints.rotation.x) * 0.05;
        carouselGroup.position.y = (1 - effectiveCarouselAlpha) * -1.4;

        // Transform world-space cursor into rotating keepsake's local space for pinpoint scatter accuracy
        const cosR = Math.cos(-carouselRotY);
        const sinR = Math.sin(-carouselRotY);
        const localMx = smoothWorldMouse.x * cosR - smoothWorldMouse.z * sinR;
        const localMz = smoothWorldMouse.x * sinR + smoothWorldMouse.z * cosR;
        keepsakeMat.uniforms.uMousePos.value.set(localMx, smoothWorldMouse.y - 0.08, localMz);
        keepsakeMat.uniforms.uMouseVel.value.copy(mouseVel);
        keepsakeMat.uniforms.uMouseActive.value = smoothMouseActive * effectiveCarouselAlpha;
      }

      // Smooth Cinematic Camera Choreography across Sections 01–07
      let targetCamZ = 6.4;
      let targetCamX = ndcMouse.x * 0.18;
      let targetCamY = -ndcMouse.y * 0.12;

      if (st.heroTransition > 0 && st.crystal1Alpha < 0.5 && st.tunnelAlpha < 0.2) {
        // Dolly gently into Hero Particle Portrait during Section 03
        targetCamZ = 6.4 - st.heroTransition * 1.15;
      } else if (st.tunnelAlpha > 0.1) {
        targetCamZ = 5.6 - Math.sin(st.tunnelProgress * Math.PI) * 0.65;
        targetCamX = ndcMouse.x * 0.35;
        targetCamY = -ndcMouse.y * 0.25;
      } else if (st.carouselAlpha > 0.1) {
        targetCamZ = 6.1;
      }

      if (st.activeCrystalModal !== 0) {
        targetCamZ = 4.65;
      }

      camera.position.x += (targetCamX - camera.position.x) * 0.06;
      camera.position.y += (targetCamY - camera.position.y) * 0.06;
      camera.position.z += (targetCamZ - camera.position.z) * 0.06;
      camera.lookAt(0, 0, 0);

      renderer.render(scene, camera);
    }

    if (!isTabHidden) {
      rafId = requestAnimationFrame(animate);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      resizeObs.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [timelineRef, onLoadProgress, onLoaderComplete, onCrystalClick, onCrystalHoverChange, onSwipeSlide]);

  return <div ref={containerRef} className="webgl-layer" />;
}
