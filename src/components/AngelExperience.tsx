'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import AngelSceneCanvas, { type SceneTimelineState } from './AngelSceneCanvas';
import DustRevealCanvas from './DustRevealCanvas';
import SnowfallCanvas from './SnowfallCanvas';
import StorybookSection from './StorybookSection';
import { sanctuaryAudio } from '@/lib/audio';

gsap.registerPlugin(ScrollTrigger);

const HERO_FRAMES = [
  {
    src: '/assets/photos/awarakale-selfie.jpg',
    alt: 'Awara Kale together',
    cls: 'frame-tl',
    px: -26,
    py: -18,
    driftX: -140,
    driftY: -90,
    rot: -2.4,
    phase: 0,
  },
  {
    src: '/assets/photos/cosmos-2.jpg',
    alt: 'Warm memory of Chukus',
    cls: 'frame-bl',
    px: -18,
    py: 24,
    driftX: -155,
    driftY: 85,
    rot: 1.9,
    phase: 1.6,
  },
  {
    src: '/assets/photos/cosmos-9.jpg',
    alt: 'Chukus smiling in golden light',
    cls: 'frame-tr',
    px: 26,
    py: -20,
    driftX: 140,
    driftY: -95,
    rot: 2.3,
    phase: 3.1,
  },
  {
    src: '/assets/photos/happy-pill-mirror.jpg',
    alt: 'Happy pill mirror memory',
    cls: 'frame-br',
    px: 20,
    py: 22,
    driftX: 155,
    driftY: 90,
    rot: -1.8,
    phase: 4.5,
  },
];

const KEEPSAKE_SLIDES = [
  {
    num: '01 / 03',
    title: 'The Luminous Tree',
    caption: 'Quiet roots that hold golden light through every season.',
  },
  {
    num: '02 / 03',
    title: 'The White Araliya',
    caption: 'Soft, fragrant, and unafraid to bloom in the dusk.',
  },
  {
    num: '03 / 03',
    title: 'Her Storybook',
    caption: 'The pages waiting to remind you who you have always been.',
  },
];

const CRYSTAL_REFLECTIONS = {
  1: {
    kicker: '04 · Sanctuary Reflection I',
    heading: 'Roots of Gold',
    art: '/assets/art/golden-tree.jpg',
    paragraphs: [
      'Even the strongest Araliya tree does not bloom every single day. Beneath the dark soil, in complete silence, its roots quietly gather strength, water, and gold.',
      'When you feel tired, Chukus, you are not falling behind — you are resting before your brightest season. Your quiet resilience has carried you through more than anyone knows.',
    ],
    sign: 'Rest gently here — your roots are gold. ♥',
  },
  2: {
    kicker: '05 · Sanctuary Reflection II',
    heading: 'The Light You Carry',
    art: '/assets/art/water-portrait.jpg',
    paragraphs: [
      'I know there are days when heavy thoughts whisper that luck has forgotten you. Please never believe them — you are not unlucky, my love.',
      'You were built for warmth, for laughter, for gentle mornings, and for a happiness so deep it feels like coming home. Look at how much light you bring into my world just by existing.',
    ],
    sign: 'You were made for happiness, Chukus. Always. ♥',
  },
} as const;

const RAIL_SECTIONS = [
  { id: 'sec-hero', label: '02 · Portrait' },
  { id: 'sec-crystal-1', label: '04 · Roots of Gold' },
  { id: 'sec-crystal-2', label: '05 · Your Light' },
  { id: 'sec-tunnel', label: '06 · Gateway' },
  { id: 'sec-carousel', label: '07 · Keepsakes' },
  { id: 'sec-storybook', label: '08 · Storybook' },
];

export default function AngelExperience() {
  const [loadPct, setLoadPct] = useState(0);
  const [isLoaded, setIsLoaded] = useState(false);
  const [soundPlaying, setSoundPlaying] = useState(false);
  const [filmPlaying, setFilmPlaying] = useState(false);
  const [activeSection, setActiveSection] = useState(0); // 0=Hero, 1=Crystal1, 2=Crystal2, 3=Tunnel, 4=Carousel, 5=Storybook
  const [isFramed, setIsFramed] = useState(false);
  const [dustVariant, setDustVariant] = useState<0 | 1 | 2>(0);
  const [activeModal, setActiveModal] = useState<0 | 1 | 2>(0);
  const [storybookModalOpen, setStorybookModalOpen] = useState(false);
  const [carouselSlide, setCarouselSlide] = useState(0);

  const savedScrollRef = useRef(0);
  const currentChapterRef = useRef(0);
  const isAnimatingScrollRef = useRef(false);
  const scrollTweenRef = useRef<gsap.core.Tween | null>(null);
  const filmTimersRef = useRef<number[]>([]);
  const filmPlayingRef = useRef(false);
  const frameRefs = useRef<(HTMLDivElement | null)[]>([]);
  const heroPortraitRef = useRef<HTMLDivElement | null>(null);
  const heroTitleRef = useRef<HTMLHeadingElement | null>(null);
  const heroSubRef = useRef<HTMLParagraphElement | null>(null);

  const timelineRef = useRef<SceneTimelineState>({
    heroTransition: 0,
    crystal1Alpha: 0,
    crystal2Alpha: 0,
    tunnelProgress: 0,
    tunnelAlpha: 0,
    carouselAlpha: 0,
    storybookAlpha: 0,
    activeCrystalModal: 0,
  });

  // Lock body scrolling during initial particle loader or modal
  useEffect(() => {
    document.body.classList.toggle('is-loading', !isLoaded);
    document.body.classList.toggle('modal-open', activeModal !== 0 || storybookModalOpen);
  }, [isLoaded, activeModal, storybookModalOpen]);

  const handleLoaderComplete = useCallback(() => {
    setIsLoaded(true);
    sanctuaryAudio.playChime([440, 554.37, 659.25], 0.025);

    // Masked cinematic title reveal once particle portrait finishes assembling
    if (heroTitleRef.current) {
      gsap.fromTo(
        heroTitleRef.current,
        { yPercent: 110, opacity: 0 },
        { yPercent: 0, opacity: 1, duration: 1.45, ease: 'power4.out' }
      );
    }
    if (heroSubRef.current) {
      gsap.fromTo(
        heroSubRef.current,
        { y: 18, opacity: 0 },
        { y: 0, opacity: 1, duration: 1.2, delay: 0.35, ease: 'power3.out' }
      );
    }
  }, []);

  // Independent multidirectional cursor parallax + subtle float for the 4 antique-gold hero frames
  useEffect(() => {
    let targetX = 0;
    let targetY = 0;
    let curX = 0;
    let curY = 0;
    let rafId = 0;
    const start = performance.now();

    const onMove = (e: PointerEvent) => {
      targetX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      targetY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      curX += (targetX - curX) * 0.065;
      curY += (targetY - curY) * 0.065;
      const t = (now - start) * 0.001;
      const trans = timelineRef.current.heroTransition;

      HERO_FRAMES.forEach((f, idx) => {
        const el = frameRefs.current[idx];
        if (!el) return;
        const floatY = Math.sin(t * 0.85 + f.phase) * 7;
        const floatX = Math.cos(t * 0.62 + f.phase) * 4;
        const dx = curX * f.px + floatX + f.driftX * trans * trans;
        const dy = curY * f.py + floatY + f.driftY * trans * trans;
        const op = Math.max(0, 1 - trans * 1.35);
        el.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) rotate(${f.rot}deg)`;
        el.style.opacity = op.toFixed(3);
      });

      // Subtle parallax & Section 03 dolly fade for the central feathered Hero portrait (Layer A)
      if (heroPortraitRef.current) {
        const px = curX * -9;
        const py = curY * -7;
        const scale = 1 + trans * 0.16;
        const op = Math.max(0, 1 - trans * 1.45);
        heroPortraitRef.current.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
        heroPortraitRef.current.style.opacity = op.toFixed(3);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onMove);
    };
  }, []);

  // GSAP + ScrollTrigger Master Choreography across Sections 02–07
  useEffect(() => {
    if (!isLoaded) return;

    const ctx = gsap.context(() => {
      const st = timelineRef.current;

      // Section 03: Hero -> Sanctuary Frame Transition
      ScrollTrigger.create({
        trigger: '#sec-transition',
        start: 'top bottom',
        end: 'bottom bottom',
        scrub: 1.15,
        onUpdate: (self) => {
          st.heroTransition = self.progress;
          setIsFramed(self.progress > 0.32);
          if (self.progress < 0.45) {
            setActiveSection(0);
            setDustVariant(0);
          }
        },
      });

      // Section 04: Crystal I — "Roots of Gold"
      ScrollTrigger.create({
        trigger: '#sec-crystal-1',
        start: 'top bottom',
        end: 'bottom top',
        scrub: 1.15,
        onUpdate: (self) => {
          const p = self.progress;
          // Smooth bell curve: fade in 0..0.3, hold 0.3..0.72, hand off to Crystal II 0.72..1.0
          let alpha = 0;
          if (p < 0.3) alpha = p / 0.3;
          else if (p < 0.72) alpha = 1;
          else alpha = Math.max(0, 1 - (p - 0.72) / 0.28);
          st.crystal1Alpha = alpha;

          if (p > 0.18 && p < 0.76) {
            setActiveSection(1);
            setDustVariant(1);
            setIsFramed(true);
          }
        },
        onEnter: () => sanctuaryAudio.playTransitionChime(1),
      });

      // Section 05: Crystal II — "The Light You Carry"
      ScrollTrigger.create({
        trigger: '#sec-crystal-2',
        start: 'top bottom',
        end: 'bottom top',
        scrub: 1.15,
        onUpdate: (self) => {
          const p = self.progress;
          let alpha = 0;
          if (p < 0.28) alpha = p / 0.28;
          else if (p < 0.72) alpha = 1;
          else alpha = Math.max(0, 1 - (p - 0.72) / 0.28);
          st.crystal2Alpha = alpha;

          if (p > 0.22 && p < 0.76) {
            setActiveSection(2);
            setDustVariant(2);
            setIsFramed(true);
          }
        },
        onEnter: () => sanctuaryAudio.playTransitionChime(2),
      });

      // Section 06: The Gateway of Light (3D Ring Tunnel)
      ScrollTrigger.create({
        trigger: '#sec-tunnel',
        start: 'top bottom',
        end: 'bottom top',
        scrub: 1.2,
        onUpdate: (self) => {
          const p = self.progress;
          st.tunnelProgress = p;
          let alpha = 0;
          if (p < 0.16) alpha = p / 0.16;
          else if (p < 0.84) alpha = 1;
          else alpha = Math.max(0, 1 - (p - 0.84) / 0.16);
          st.tunnelAlpha = alpha;

          if (p > 0.14 && p < 0.84) {
            setActiveSection(3);
            setDustVariant(0);
            setIsFramed(true);
          }
        },
        onEnter: () => sanctuaryAudio.playTransitionChime(3),
      });

      // Section 07: 3D Morphing Particle Keepsakes Carousel
      ScrollTrigger.create({
        trigger: '#sec-carousel',
        start: 'top bottom',
        end: 'bottom top',
        scrub: 1.15,
        onUpdate: (self) => {
          const p = self.progress;
          let alpha = 0;
          if (p < 0.25) alpha = p / 0.25;
          else if (p < 0.72) alpha = 1;
          else alpha = Math.max(0, 1 - (p - 0.72) / 0.28);
          st.carouselAlpha = alpha;
          if (p > 0.2 && p < 0.72) {
            setActiveSection(4);
            setDustVariant(0);
            setIsFramed(true);
          }
        },
        onEnter: () => sanctuaryAudio.playTransitionChime(4),
      });

      // Section 08: Interactive 3D Flip-Page Storybook
      ScrollTrigger.create({
        trigger: '#sec-storybook',
        start: 'top bottom',
        end: 'bottom bottom',
        scrub: 1.15,
        onUpdate: (self) => {
          const p = self.progress;
          st.storybookAlpha = Math.min(1, Math.max(0, (p - 0.12) / 0.55));
          if (p > 0.35) {
            setActiveSection(5);
            setDustVariant(0);
            setIsFramed(true);
          }
        },
        onEnter: () => sanctuaryAudio.playTransitionChime(5),
      });
    });

    return () => ctx.revert();
  }, [isLoaded]);

  const stopFilmMode = useCallback(() => {
    if (!filmPlayingRef.current) return;
    filmPlayingRef.current = false;
    setFilmPlaying(false);
    filmTimersRef.current.forEach((id) => window.clearTimeout(id));
    filmTimersRef.current = [];
  }, []);

  const getChapterScrollTarget = useCallback((chapterIndex: number): number => {
    const clamped = Math.max(0, Math.min(RAIL_SECTIONS.length - 1, chapterIndex));
    if (clamped === 0) return 0;
    if (clamped === RAIL_SECTIONS.length - 1) {
      return Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    }
    const id = RAIL_SECTIONS[clamped].id;
    const el = document.getElementById(id);
    if (!el) return 0;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const anchorRatio = id === 'sec-tunnel' ? 0.48 : 0.5;
    return Math.max(0, Math.round(top + el.offsetHeight * anchorRatio - window.innerHeight * 0.5));
  }, []);

  const navigateToChapter = useCallback(
    (targetIdx: number, durationOverride?: number) => {
      const next = Math.max(0, Math.min(RAIL_SECTIONS.length - 1, targetIdx));
      if (isAnimatingScrollRef.current && next === currentChapterRef.current) return;

      const targetY = getChapterScrollTarget(next);
      currentChapterRef.current = next;
      isAnimatingScrollRef.current = true;

      scrollTweenRef.current?.kill();
      const proxy = { y: window.scrollY };
      const dist = Math.abs(targetY - proxy.y);
      const duration = durationOverride ?? Math.min(1.85, Math.max(1.1, dist / 950));

      scrollTweenRef.current = gsap.to(proxy, {
        y: targetY,
        duration,
        ease: 'power3.inOut',
        onUpdate: () => {
          window.scrollTo(0, proxy.y);
        },
        onComplete: () => {
          window.scrollTo(0, targetY);
          // Brief cooldown absorbs residual trackpad momentum so one gesture = one controlled transition
          window.setTimeout(() => {
            isAnimatingScrollRef.current = false;
          }, 180);
        },
      });
    },
    [getChapterScrollTarget]
  );

  // "Watch Film ▸" Auto-Play Cinema Mode choreography
  const startFilmMode = useCallback(async () => {
    stopFilmMode();
    filmPlayingRef.current = true;
    setFilmPlaying(true);

    // Smoothly fade in soundtrack if not already playing
    const started = await sanctuaryAudio.ensurePlaying();
    if (started) setSoundPlaying(true);

    const schedule = (fn: () => void, ms: number) => {
      const id = window.setTimeout(() => {
        if (!filmPlayingRef.current) return;
        fn();
      }, ms);
      filmTimersRef.current.push(id);
    };

    // If currently at the Storybook finale, glide back to the Hero first
    let t = 0;
    let startIdx = currentChapterRef.current;
    if (startIdx >= 5) {
      navigateToChapter(0, 1.8);
      startIdx = 0;
      t += 2200;
    }

    // Calm, unhurried scene-aware pacing across Sections 02–07 -> 08
    if (startIdx <= 0) {
      t += 4800; // Linger on Hero GPU Particle Portrait
      schedule(() => navigateToChapter(1, 1.9), t);
    }
    if (startIdx <= 1) {
      t += 6200; // Linger on Crystal I ("Roots of Gold")
      schedule(() => navigateToChapter(2, 1.8), t);
    }
    if (startIdx <= 2) {
      t += 6200; // Linger on Crystal II ("The Light You Carry")
      schedule(() => navigateToChapter(3, 1.9), t);
    }
    if (startIdx <= 3) {
      t += 4800; // Glide inside the 3D Ring Tunnel (Gateway of Light)
      schedule(() => {
        setCarouselSlide(0);
        navigateToChapter(4, 2.0);
      }, t);
    }
    if (startIdx <= 4) {
      // Showcase all 3 Keepsake sculptures gracefully (01/03 -> 02/03 -> 03/03)
      t += 3800;
      schedule(() => {
        sanctuaryAudio.playChime([523.25, 783.99], 0.02);
        setCarouselSlide(1);
      }, t);
      t += 3600;
      schedule(() => {
        sanctuaryAudio.playChime([587.33, 880.0], 0.02);
        setCarouselSlide(2);
      }, t);
      t += 3800;
      // Transition gently into Section 08 Storybook cover and pause for her to read
      schedule(() => {
        navigateToChapter(5, 1.85);
      }, t);
      t += 2400;
      schedule(() => {
        stopFilmMode();
      }, t);
    }
  }, [navigateToChapter, stopFilmMode]);

  const handleToggleFilm = () => {
    if (filmPlayingRef.current) {
      stopFilmMode();
      sanctuaryAudio.playHoverChime();
    } else {
      startFilmMode();
    }
  };

  // Controlled, reversible discrete chapter stepping (wheel, trackpad, touch, keyboard)
  useEffect(() => {
    if (!isLoaded) return;

    let wheelAccum = 0;
    let wheelResetTimer: number | null = null;
    let touchStartY = 0;
    let touchStartX = 0;

    const onWheel = (e: WheelEvent) => {
      if (activeModal !== 0 || storybookModalOpen) return;
      if (filmPlayingRef.current) stopFilmMode();
      e.preventDefault();

      if (isAnimatingScrollRef.current) return;

      wheelAccum += e.deltaY;
      if (wheelResetTimer !== null) window.clearTimeout(wheelResetTimer);
      wheelResetTimer = window.setTimeout(() => {
        wheelAccum = 0;
      }, 140);

      if (Math.abs(wheelAccum) >= 36) {
        const dir = wheelAccum > 0 ? 1 : -1;
        wheelAccum = 0;
        navigateToChapter(currentChapterRef.current + dir);
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (!e.touches[0]) return;
      touchStartY = e.touches[0].clientY;
      touchStartX = e.touches[0].clientX;
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (activeModal !== 0 || storybookModalOpen || isAnimatingScrollRef.current || !e.changedTouches[0]) return;
      const dy = touchStartY - e.changedTouches[0].clientY;
      const dx = Math.abs(touchStartX - e.changedTouches[0].clientX);
      // Only step chapter on deliberate vertical swipe (leave horizontal swipes for Section 07 carousel / Section 08 book)
      if (Math.abs(dy) > 48 && Math.abs(dy) > dx * 1.25) {
        if (filmPlayingRef.current) stopFilmMode();
        navigateToChapter(currentChapterRef.current + (dy > 0 ? 1 : -1));
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (filmPlayingRef.current) stopFilmMode();
        if (activeModal !== 0) {
          timelineRef.current.activeCrystalModal = 0;
          setActiveModal(0);
          requestAnimationFrame(() => {
            window.scrollTo({ top: savedScrollRef.current, behavior: 'instant' as ScrollBehavior });
          });
        }
        return;
      }
      if (activeModal !== 0 || storybookModalOpen || isAnimatingScrollRef.current) return;
      if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault();
        if (filmPlayingRef.current) stopFilmMode();
        navigateToChapter(currentChapterRef.current + 1);
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        if (filmPlayingRef.current) stopFilmMode();
        navigateToChapter(currentChapterRef.current - 1);
      }
    };

    const onPointerDownGlobal = (e: PointerEvent) => {
      if (!filmPlayingRef.current) return;
      const target = e.target as HTMLElement | null;
      // Do not cancel Film mode when tapping the Watch Film or Sound control pills themselves
      if (target?.closest('[data-film-exempt="true"]')) return;
      if (target?.closest('button, a, .book-3d, .book-mobile-deck')) {
        stopFilmMode();
      }
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDownGlobal, { passive: true });

    return () => {
      scrollTweenRef.current?.kill();
      if (wheelResetTimer !== null) window.clearTimeout(wheelResetTimer);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDownGlobal);
    };
  }, [isLoaded, activeModal, storybookModalOpen, navigateToChapter, stopFilmMode]);

  useEffect(() => {
    return () => {
      filmTimersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const handleToggleSound = async () => {
    const playing = await sanctuaryAudio.toggle();
    setSoundPlaying(playing);
  };

  const scrollToSection = (selector: string) => {
    if (filmPlayingRef.current) stopFilmMode();
    sanctuaryAudio.playHoverChime();
    const id = selector.replace('#', '');
    const idx = RAIL_SECTIONS.findIndex((s) => s.id === id);
    if (idx !== -1) {
      navigateToChapter(idx);
      return;
    }
    const el = document.querySelector(selector);
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top, behavior: 'smooth' });
  };

  const handleOpenCrystal = useCallback(
    (id: 1 | 2) => {
      if (filmPlayingRef.current) stopFilmMode();
      savedScrollRef.current = window.scrollY;
      timelineRef.current.activeCrystalModal = id;
      setActiveModal(id);
      sanctuaryAudio.playChime(id === 1 ? [523.25, 659.25, 783.99] : [587.33, 739.99, 880], 0.032);
    },
    [stopFilmMode]
  );

  const handleCloseCrystal = useCallback(() => {
    timelineRef.current.activeCrystalModal = 0;
    setActiveModal(0);
    sanctuaryAudio.playHoverChime();
    // Preserve exact scroll position when returning from reflection
    requestAnimationFrame(() => {
      window.scrollTo({ top: savedScrollRef.current, behavior: 'instant' as ScrollBehavior });
    });
  }, []);

  const handleCrystalHover = useCallback((hovering: boolean) => {
    if (hovering) sanctuaryAudio.playHoverChime();
  }, []);

  const changeSlide = useCallback((dir: 1 | -1) => {
    sanctuaryAudio.playChime([523.25, 783.99], 0.022);
    setCarouselSlide((prev) => (prev + dir + KEEPSAKE_SLIDES.length) % KEEPSAKE_SLIDES.length);
  }, []);

  const currentReflection = activeModal !== 0 ? CRYSTAL_REFLECTIONS[activeModal] : null;
  const currentSlideMeta = KEEPSAKE_SLIDES[carouselSlide];

  return (
    <>
      {/* GENTLE DREAMY WINTER SNOWFALL OVERLAY (Fixed fullscreen, pointer-events: none, below modals) */}
      <SnowfallCanvas />

      {/* WIDESCREEN CINEMA LETTERBOX BARS (Slide in smoothly during "Watch Film ▸" mode) */}
      <div className={`cinema-letterbox cinema-letterbox--top ${filmPlaying ? 'is-active' : ''}`} aria-hidden="true" />
      <div className={`cinema-letterbox cinema-letterbox--bottom ${filmPlaying ? 'is-active' : ''}`} aria-hidden="true" />

      {/* TOP-RIGHT FROSTED-GLASS CONTROLS */}
      <nav className="top-controls" aria-label="Sanctuary controls">
        <button
          type="button"
          data-film-exempt="true"
          className={`glass-pill ${filmPlaying ? 'is-playing' : ''}`}
          onClick={handleToggleFilm}
          onMouseEnter={() => sanctuaryAudio.playHoverChime()}
        >
          <span>{filmPlaying ? 'Pause Film ❚❚' : 'Watch Film ▸'}</span>
        </button>

        <button
          type="button"
          data-film-exempt="true"
          className={`glass-pill ${soundPlaying ? 'is-playing' : ''}`}
          onClick={handleToggleSound}
          onMouseEnter={() => sanctuaryAudio.playHoverChime()}
        >
          <span className="sound-bars" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <span>{soundPlaying ? 'Sound On' : 'Sound'}</span>
        </button>

        <a
          href="https://chukus.netlify.app/"
          className="glass-pill"
          onMouseEnter={() => sanctuaryAudio.playHoverChime()}
        >
          ← Our Story
        </a>
      </nav>

      {/* SUBTLE LEFT SECTION RAIL (02–08) */}
      <aside
        className={`section-rail ${isLoaded ? 'is-visible' : ''} ${activeSection === 5 ? 'is-reading-book' : ''}`}
        aria-label="Story chapters"
      >
        {RAIL_SECTIONS.map((item, idx) => (
          <button
            key={item.id}
            type="button"
            className={`rail-item ${activeSection === idx ? 'is-active' : ''}`}
            onClick={() => scrollToSection(`#${item.id}`)}
          >
            <span className="rail-dot" />
            <span className="rail-label">{item.label}</span>
          </button>
        ))}
      </aside>

      {/* 01 — MINIMAL LOADER PERCENTAGE HUD */}
      <div className={`loader-hud ${isLoaded ? 'is-done' : ''}`} aria-live="polite">
        <span className="loader-eyebrow">Awakening the Sanctuary</span>
        <span className="loader-percent">{String(loadPct).padStart(2, '0')}%</span>
      </div>

      {/* FIXED FULLSCREEN VIEWPORT + PERSISTENT 95vw x 95vh SANCTUARY FRAME */}
      <div className="experience-viewport">
        <div className={`sanctuary-frame ${isFramed ? 'is-framed' : ''}`}>
          {/* Interactive Cursor Dust-Reveal Layer (Sections 04 & 05) */}
          <div className={`dust-reveal-layer ${dustVariant !== 0 ? 'is-active' : ''}`}>
            {dustVariant !== 0 && (
              <DustRevealCanvas active variant={dustVariant} />
            )}
          </div>

          {/* Rich Midnight-Blue to Warm-Charcoal Hero Atmospheric Backdrop + Volumetric Dust Haze */}
          <div className={`hero-atmosphere-bg ${activeSection === 0 ? 'is-active' : ''}`} aria-hidden="true" />

          {/* Layer A: Exact Feathered 35mm Living Portrait (sits seamlessly underneath the WebGL fine dust layer) */}
          <div className={`hero-portrait-stage ${isLoaded && activeSection === 0 ? 'is-visible' : ''}`} aria-hidden="true">
            <div ref={heroPortraitRef} className="hero-portrait-parallax">
              <div className="hero-portrait-mask">
                <img
                  src="/assets/photos/chukus-dress.jpg"
                  alt=""
                  className="hero-portrait-img"
                />
              </div>
              <div className="hero-portrait-glow" />
            </div>
          </div>

          {/* Warm Diffused Upper-Right Tungsten Lighting */}
          <div className={`atmosphere-light ${activeSection === 2 ? 'is-warm-amber' : ''}`} />

          {/* Unified 60 FPS Three.js WebGL Stage (Sections 01–07) */}
          <AngelSceneCanvas
            timelineRef={timelineRef}
            carouselSlide={carouselSlide}
            onLoadProgress={setLoadPct}
            onLoaderComplete={handleLoaderComplete}
            onCrystalClick={handleOpenCrystal}
            onCrystalHoverChange={handleCrystalHover}
            onSwipeSlide={changeSlide}
          />

          {/* Peripheral Irregular Vignette + Subtle Radial Edge Blur + 35mm Film Grain */}
          <div className="atmosphere-vignette" />
          <div className="atmosphere-edge-blur" />
          <div className="film-grain" />

          {/* 02 — HERO OVERLAY: 4 PARALLAX FRAMES + MASKED TITLE + CTA */}
          <div className={`hero-overlay ${isLoaded && activeSection === 0 ? 'is-visible' : ''}`}>
            <div className="hero-frames">
              {HERO_FRAMES.map((frame, i) => (
                <div
                  key={frame.src}
                  ref={(el) => {
                    frameRefs.current[i] = el;
                  }}
                  className={`antique-frame ${frame.cls}`}
                >
                  <div className="antique-frame-inner">
                    <img src={frame.src} alt={frame.alt} />
                  </div>
                </div>
              ))}
            </div>

            {/* Smooth invisible midnight-mist gradient fading out the lower dress behind the typography */}
            <div className="hero-lower-mist" aria-hidden="true" />

            <div className="hero-copy">
              <span className="hero-kicker">For Chathumi · A Living Sanctuary</span>

              <div className="hero-title-wrap">
                <span className="title-mask">
                  <h1 ref={heroTitleRef} className="hero-title">
                    The Angel Who Forgot <em>Her Own Light</em>
                  </h1>
                </span>
                <p ref={heroSubRef} className="hero-subtitle">
                  Move gently through the golden dust, Chukus…
                </p>
              </div>

              <button
                type="button"
                className="cta-btn"
                onClick={() => scrollToSection('#sec-crystal-1')}
                onMouseEnter={() => sanctuaryAudio.playHoverChime()}
              >
                Begin the Journey ↓
              </button>
            </div>
          </div>

          {/* 04 — CRYSTAL I HUD: ROOTS OF GOLD */}
          <div className={`scene-hud ${activeSection === 1 && activeModal === 0 ? 'is-active' : ''}`}>
            <div className="hud-top">
              <span className="hud-eyebrow">04 · Sanctuary Crystal I</span>
              <h2 className="hud-title">
                Roots of <em>Gold</em>
              </h2>
            </div>
            <div className="hud-bottom">
              <button
                type="button"
                className="crystal-click-btn"
                onClick={() => handleOpenCrystal(1)}
                onMouseEnter={() => sanctuaryAudio.playHoverChime()}
              >
                Step Inside Crystal ✦
              </button>
              <span className="hud-hint">
                Swirl cursor across the shadows to reveal hidden memories · Click crystal to read
              </span>
            </div>
          </div>

          {/* 05 — CRYSTAL II HUD: THE LIGHT YOU CARRY */}
          <div className={`scene-hud ${activeSection === 2 && activeModal === 0 ? 'is-active' : ''}`}>
            <div className="hud-top">
              <span className="hud-eyebrow">05 · Sanctuary Crystal II</span>
              <h2 className="hud-title">
                The Light <em>You Carry</em>
              </h2>
            </div>
            <div className="hud-bottom">
              <button
                type="button"
                className="crystal-click-btn"
                onClick={() => handleOpenCrystal(2)}
                onMouseEnter={() => sanctuaryAudio.playHoverChime()}
              >
                Step Inside Crystal ✦
              </button>
              <span className="hud-hint">
                Brush the dust away gently · Click the glowing prism to open your note
              </span>
            </div>
          </div>

          {/* 06 — THE GATEWAY OF LIGHT (3D RING TUNNEL) */}
          <div className={`scene-hud ${activeSection === 3 ? 'is-active' : ''}`}>
            <div className="hud-top">
              <span className="hud-eyebrow">06 · The Gateway of Light</span>
              <h2 className="hud-title">
                Step Through <em>the Golden Rings</em>
              </h2>
            </div>
            <div className="hud-bottom">
              <span className="hud-hint">Scroll gently through the gateway</span>
            </div>
          </div>

          {/* 07 — 3D MORPHING PARTICLE KEEPSAKES CAROUSEL */}
          <div className={`scene-hud ${activeSection === 4 ? 'is-active' : ''}`}>
            <div className="hud-top">
              <span className="hud-eyebrow">07 · Keepsakes of Light · {currentSlideMeta.num}</span>
              <h2 className="hud-title">
                <em>{currentSlideMeta.title}</em>
              </h2>
            </div>

            <div className="hud-bottom">
              <p className="carousel-caption">{currentSlideMeta.caption}</p>

              <div className="carousel-controls">
                <button
                  type="button"
                  className="carousel-arrow"
                  aria-label="Previous keepsake"
                  onClick={() => changeSlide(-1)}
                >
                  ←
                </button>
                <div className="carousel-dots">
                  {KEEPSAKE_SLIDES.map((s, idx) => (
                    <button
                      key={s.num}
                      type="button"
                      className={`carousel-dot ${carouselSlide === idx ? 'is-active' : ''}`}
                      onClick={() => {
                        sanctuaryAudio.playHoverChime();
                        setCarouselSlide(idx);
                      }}
                    >
                      {s.num}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="carousel-arrow"
                  aria-label="Next keepsake"
                  onClick={() => changeSlide(1)}
                >
                  →
                </button>
              </div>

              <button
                type="button"
                className="cta-btn open-book-btn"
                id="openBookTrigger"
                onClick={() => {
                  if (filmPlayingRef.current) stopFilmMode();
                  sanctuaryAudio.playChime([523.25, 659.25, 783.99, 1046.5], 0.032);
                  navigateToChapter(5);
                }}
                onMouseEnter={() => sanctuaryAudio.playHoverChime()}
              >
                Open the Book ✦
              </button>
              <span className="hud-hint">Drag to orbit in 3D · Hover to scatter golden dust</span>
            </div>
          </div>

          {/* 08 — INTERACTIVE 3D FLIP-PAGE STORYBOOK FINALE */}
          <StorybookSection
            active={activeSection === 5}
            onReplayFilm={() => {
              stopFilmMode();
              navigateToChapter(0, 1.85);
            }}
            onUserInteract={stopFilmMode}
            onModalStateChange={setStorybookModalOpen}
          />
        </div>
      </div>

      {/* CRYSTAL INNER REFLECTION MODAL (Sections 04 & 05) */}
      <div
        className={`reflection-modal ${activeModal !== 0 ? 'is-open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-hidden={activeModal === 0}
      >
        <div className="reflection-backdrop" onClick={handleCloseCrystal} />
        {currentReflection && (
          <div className="reflection-card">
            <div className="reflection-art-preview">
              <img src={currentReflection.art} alt={currentReflection.heading} />
            </div>
            <span className="reflection-kicker">{currentReflection.kicker}</span>
            <h3 className="reflection-heading">{currentReflection.heading}</h3>
            <div className="reflection-body">
              {currentReflection.paragraphs.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
            <p className="reflection-sign">{currentReflection.sign}</p>
            <div className="reflection-return">
              <button type="button" className="cta-btn" onClick={handleCloseCrystal}>
                ← Return to Sanctuary
              </button>
            </div>
          </div>
        )}
      </div>

      {/* GSAP SCROLLTRIGGER VIRTUAL RUNWAY (Sections 02–08) */}
      <main className="scroll-runway" aria-hidden="true">
        <section id="sec-hero" className="scroll-chapter scroll-chapter--hero" />
        <section id="sec-transition" className="scroll-chapter scroll-chapter--transition" />
        <section id="sec-crystal-1" className="scroll-chapter scroll-chapter--crystal-1" />
        <section id="sec-crystal-2" className="scroll-chapter scroll-chapter--crystal-2" />
        <section id="sec-tunnel" className="scroll-chapter scroll-chapter--tunnel" />
        <section id="sec-carousel" className="scroll-chapter scroll-chapter--carousel" />
        <section id="sec-storybook" className="scroll-chapter scroll-chapter--storybook" />
      </main>
    </>
  );
}
