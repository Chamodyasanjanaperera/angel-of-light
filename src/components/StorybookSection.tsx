'use client';

import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { sanctuaryAudio } from '@/lib/audio';

interface StorybookSectionProps {
  active: boolean;
  onReplayFilm: () => void;
  onUserInteract?: () => void;
  onModalStateChange?: (open: boolean) => void;
}

interface ReassurancePill {
  id: string;
  label: string;
  title: string;
  message: string;
  isHappyPill?: boolean;
}

const REASSURANCE_PILLS: ReassurancePill[] = [
  {
    id: 'unlucky',
    label: 'When you feel unlucky',
    title: 'When You Feel Unlucky',
    message:
      'Think of the odds of us crossing paths at the gym and that rushed second at the Negombo bus terminal. You are the luckiest thing in my life, Chukus.',
  },
  {
    id: 'not-enough',
    label: 'When you feel not enough',
    title: 'When You Feel Not Enough',
    message:
      'Anyone who ever made you feel small was looking through their own broken mirror. You are brilliant, gifted, and my Queen.',
  },
  {
    id: 'lost',
    label: 'When you feel lost',
    title: 'When You Feel Lost',
    message:
      'Close your eyes and breathe. You don’t have to figure out your whole future tonight. Whether you are running or resting, I am right here with you.',
  },
  {
    id: 'happy-pill',
    label: 'Need my Happy Pill ♥ 💊',
    title: 'Your Happy Pill, Always',
    message:
      'Emergency dose delivered. Drink some water, drop your shoulders, and remember Tutu is always one call away.',
    isHappyPill: true,
  },
];

interface TextSegment {
  text: string;
  highlight?: boolean;
}

interface StoryPageContent {
  roman: string;
  title: string;
  segments: TextSegment[];
  illustration?: { src: string; alt: string };
  hasCircularKeepsake?: boolean;
  marginNote?: string;
  signature?: string[];
  hasLivingMemory?: boolean;
  hasPills?: boolean;
}

const STORY_PAGES: StoryPageContent[] = [
  {
    roman: 'PAGE I',
    title: 'The Girl Made of Music & Light',
    segments: [
      {
        text: 'Once, there was an angel who walked through the world without ever realizing how brightly she shone. She had a mind as ',
      },
      { text: 'sharp and brilliant as morning light', highlight: true },
      { text: ', and hands that could draw melodies from a violin so pure they ' },
      { text: 'won the applause of an entire nation', highlight: true },
      {
        text: '. Wherever she stepped, cold rooms grew warm, and empty spaces quietly felt like home.',
      },
    ],
    illustration: {
      src: '/assets/art/page-1-violin.jpg',
      alt: 'Luminous golden violin glowing in midnight candlelight',
    },
    marginNote: '— I still get chills thinking about how gifted you are.',
  },
  {
    roman: 'PAGE II',
    title: 'The Shadows That Lied',
    segments: [
      {
        text: 'Somewhere along the way, she met a shadow that did not know how to hold light. Because it could not understand her warmth or her brilliance, it ',
      },
      { text: 'spoke heavy, cruel words', highlight: true },
      { text: ' until the echo stayed behind long after the shadow was gone. Slowly, the angel began to believe the ' },
      { text: 'quiet lies', highlight: true },
      {
        text: '—that she was unlucky, that happiness belonged to other people, and that she was somehow not enough.',
      },
    ],
    illustration: {
      src: '/assets/art/page-2-flame.jpg',
      alt: 'A resilient golden flame glowing softly in the dark',
    },
    marginNote: '— None of those words were ever true, my love.',
  },
  {
    roman: 'PAGE III',
    title: 'The Quiet Season',
    hasLivingMemory: true,
    segments: [
      {
        text: 'Carrying so much weight made her tired. Some days, she looked at her path and the future ahead of her and felt nothing at all—as if her spark had vanished. She thought she was lost. She did not know that even a violin rests quietly in its case between songs, and even the strongest golden trees rest in the dark before they bloom again. ',
      },
      {
        text: 'Her brilliance never left her. She was never broken; she was only healing.',
        highlight: true,
      },
    ],
    marginNote: '— Take all the time you need. I’m not going anywhere.',
  },
  {
    roman: 'PAGE IV',
    title: 'The Truth About Luck',
    segments: [
      {
        text: 'She called herself unlucky, never noticing how much grace followed her everywhere. She did not see how a single smile from her could turn a heavy day around, or how one fleeting, breathless second at a crowded bus terminal could change someone else’s entire life forever. Someone who brings that much light into the world ',
      },
      { text: 'could never be unlucky', highlight: true },
      { text: '.' },
    ],
    illustration: {
      src: '/assets/art/page-4-araliya.jpg',
      alt: 'Radiant White Araliya blossoms floating in golden stardust',
    },
    marginNote: '— Negombo bus terminal… still the luckiest seconds of my life.',
  },
  {
    roman: 'PAGE V',
    title: 'Built for Everything Good',
    segments: [
      {
        text: 'Here is the truth the shadows tried to hide: she does not have to earn love, peace, or success. She does not need every answer tonight, and she is not behind. Every good thing waiting in the future—every quiet joy, every proud moment, every dream she hasn’t even named yet—',
      },
      { text: 'already has her name on it', highlight: true },
      { text: '.' },
    ],
    illustration: {
      src: '/assets/art/page-5-dawn.jpg',
      alt: 'Warm golden dawn breaking softly over a peaceful horizon',
    },
    marginNote: '— Your brightest days haven’t even started yet.',
  },
  {
    roman: 'PAGE VI',
    title: 'Look Closer, Chukus',
    hasCircularKeepsake: true,
    segments: [
      { text: 'If you haven’t guessed it yet, my love… ' },
      { text: 'this whole story is about you', highlight: true },
      {
        text: '. You are the angel who forgot her own light. You are still that brilliant, extraordinary girl—and you are ',
      },
      { text: 'the luckiest thing that has ever happened to my life', highlight: true },
      {
        text: '. You deserve all the happiness, gentleness, and respect this world can hold.',
      },
    ],
    marginNote: '— Yes, Chukus. Every single word is about you ♡',
  },
  {
    roman: 'PAGE VII',
    title: 'Always Your Safe Place',
    hasPills: true,
    segments: [
      {
        text: 'Whenever the heavy thoughts get loud, open this book again. You don’t have to carry anything alone anymore. Rest when you are tired, bloom when you are ready—I will be right beside you through every single chapter.',
      },
    ],
    signature: [
      'Merry Christmas, my Queen.',
      'Forever and a day — your Happy Pill, Tutu ♥ 💊',
    ],
  },
];

// Deterministic gentle golden dust motes floating around the storybook
const BOOK_MOTES = Array.from({ length: 24 }, (_, i) => ({
  id: i,
  left: ((i * 37 + 11) % 94) + 3,
  top: ((i * 53 + 7) % 88) + 6,
  size: 2 + (i % 4) * 1.1,
  delay: (i * 0.45) % 6,
  duration: 6.5 + (i % 5) * 1.4,
}));

// Delicate turning-edge dust puff motes
const PAGE_TURN_DUST = Array.from({ length: 14 }, (_, i) => ({
  id: i,
  top: 14 + ((i * 19) % 72),
  dx: ((i % 2 === 0 ? -1 : 1) * (35 + (i % 5) * 24)),
  dy: -16 - (i % 4) * 14,
  size: 2.5 + (i % 3) * 1.4,
  delay: (i % 5) * 0.04,
}));

// Petal burst particles for "Need my Happy Pill ♥ 💊" & Gift Unwrap
const ARALIYA_PETALS = Array.from({ length: 28 }, (_, i) => {
  const angle = (i / 28) * Math.PI * 2 + (i % 3) * 0.14;
  const dist = 120 + (i % 5) * 58;
  return {
    id: i,
    tx: Math.round(Math.cos(angle) * dist),
    ty: Math.round(Math.sin(angle) * dist - 40),
    rot: (i * 47) % 360,
    scale: 0.65 + (i % 4) * 0.22,
    delay: (i % 7) * 0.045,
  };
});

function LivingMemoryFrame() {
  return (
    <figure className="living-memory" aria-label="Living Memory — peaceful rest">
      <div className="living-memory-frame">
        <img
          src="/assets/photos/rest-open.jpg"
          alt="Chukus resting with eyes gently open"
          className="living-memory-img living-memory-img--open"
        />
        <img
          src="/assets/photos/rest-closed.jpg"
          alt="Chukus peacefully closing her eyes to rest"
          className="living-memory-img living-memory-img--closed"
        />
        <div className="living-memory-vignette" />
      </div>
      <figcaption className="living-memory-caption">A quiet breath · 35mm living memory</figcaption>
    </figure>
  );
}

function renderIlluminatedProse(segments: TextSegment[]) {
  let dropCapApplied = false;
  return (
    <p>
      {segments.map((seg, idx) => {
        if (!dropCapApplied && seg.text.length > 0) {
          dropCapApplied = true;
          const firstChar = seg.text[0];
          const rest = seg.text.slice(1);
          return (
            <Fragment key={idx}>
              <span className="book-drop-cap">{firstChar}</span>
              {seg.highlight ? <em className="book-key-phrase">{rest}</em> : rest}
            </Fragment>
          );
        }
        return seg.highlight ? (
          <em key={idx} className="book-key-phrase">
            {seg.text}
          </em>
        ) : (
          <Fragment key={idx}>{seg.text}</Fragment>
        );
      })}
    </p>
  );
}

export default function StorybookSection({
  active,
  onReplayFilm,
  onUserInteract,
  onModalStateChange,
}: StorybookSectionProps) {
  // Initial Christmas Tree Gift Reveal -> dissolves smoothly into 3D Flip-Page Storybook
  const [unwrapped, setUnwrapped] = useState(false);
  // Desktop 2-page spread state: 0 = Cover, 1 = I–II, 2 = III–IV, 3 = V–VI, 4 = VII + Endpaper
  const [spread, setSpread] = useState(0);
  // Mobile single-page state: 0 = Cover, 1..7 = Page I..VII
  const [mobilePage, setMobilePage] = useState(0);
  const [isMobile, setIsMobile] = useState(false);

  const [activePill, setActivePill] = useState<ReassurancePill | null>(null);
  const [petalBurstKey, setPetalBurstKey] = useState(0);
  const [turnPuffKey, setTurnPuffKey] = useState(0);
  const [voicePlaying, setVoicePlaying] = useState(false);
  const [voiceProgress, setVoiceProgress] = useState(0);
  const [musicBoxPlaying, setMusicBoxPlaying] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);

  const isOnPageSeven = active && unwrapped && (isMobile ? mobilePage >= 7 : spread === 4);

  useEffect(() => {
    return sanctuaryAudio.subscribeMusicBox(setMusicBoxPlaying);
  }, []);

  // Auto-play cozy "We Wish You a Merry Christmas" music box on the finale page & restore soundtrack when leaving
  useEffect(() => {
    if (isOnPageSeven) {
      sanctuaryAudio.startChristmasMusicBox(false);
    } else {
      sanctuaryAudio.stopChristmasMusicBox(true);
    }
  }, [isOnPageSeven]);

  // Stop voice note and smoothly restore soundtrack if she flips away from Page VII or leaves Section 08
  useEffect(() => {
    if (!isOnPageSeven && voicePlaying) {
      sanctuaryAudio.stopVoiceNote();
      setVoicePlaying(false);
      setVoiceProgress(0);
    }
  }, [isOnPageSeven, voicePlaying]);

  useEffect(() => {
    return () => {
      sanctuaryAudio.stopVoiceNote();
      sanctuaryAudio.stopChristmasMusicBox(false);
    };
  }, []);

  const handleToggleVoice = useCallback(async () => {
    onUserInteract?.();
    const started = await sanctuaryAudio.toggleVoiceNote(
      (pct) => setVoiceProgress(pct),
      (playing) => setVoicePlaying(playing)
    );
    if (started) {
      setPetalBurstKey((k) => k + 1);
    }
  }, [onUserInteract]);

  const handleUnwrapGift = useCallback(() => {
    if (unwrapped) return;
    onUserInteract?.();
    sanctuaryAudio.playPetalBurstChime();
    setPetalBurstKey((k) => k + 1);
    setUnwrapped(true);
  }, [unwrapped, onUserInteract]);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 860);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  useEffect(() => {
    onModalStateChange?.(activePill !== null);
  }, [activePill, onModalStateChange]);

  const maxStep = isMobile ? STORY_PAGES.length + 1 : 4;
  const currentStep = isMobile ? mobilePage : spread;

  const goNext = useCallback(() => {
    onUserInteract?.();
    if (isMobile) {
      setMobilePage((p) => {
        if (p >= STORY_PAGES.length + 1) return p;
        sanctuaryAudio.playPageTurnChime();
        setTurnPuffKey((k) => k + 1);
        return p + 1;
      });
    } else {
      setSpread((s) => {
        if (s >= 4) return s;
        sanctuaryAudio.playPageTurnChime();
        setTurnPuffKey((k) => k + 1);
        return s + 1;
      });
    }
  }, [isMobile, onUserInteract]);

  const goPrev = useCallback(() => {
    onUserInteract?.();
    if (isMobile) {
      setMobilePage((p) => {
        if (p <= 0) return p;
        sanctuaryAudio.playPageTurnChime();
        setTurnPuffKey((k) => k + 1);
        return p - 1;
      });
    } else {
      setSpread((s) => {
        if (s <= 0) return s;
        sanctuaryAudio.playPageTurnChime();
        setTurnPuffKey((k) => k + 1);
        return s - 1;
      });
    }
  }, [isMobile, onUserInteract]);

  // Keyboard navigation inside the storybook
  useEffect(() => {
    if (!active || !unwrapped) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && activePill) {
        setActivePill(null);
        return;
      }
      if (activePill) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, unwrapped, activePill, goNext, goPrev]);

  const handleOpenPill = (pill: ReassurancePill) => {
    onUserInteract?.();
    setActivePill(pill);
    if (pill.isHappyPill) {
      sanctuaryAudio.playPetalBurstChime();
      setPetalBurstKey((k) => k + 1);
    } else {
      sanctuaryAudio.playChime([523.25, 659.25, 783.99], 0.025);
    }
  };

  // Drag / Swipe gesture on the 3D book
  const handlePointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button, a')) return;
    dragStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    dragStartRef.current = null;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.1) {
      if (dx < 0) goNext();
      else goPrev();
    }
  };

  const isPageCurrentlyVisible = (pageIndex: number): boolean => {
    if (!active || !unwrapped) return false;
    if (isMobile) return mobilePage === pageIndex + 1;
    // Spread 1: pages 0,1 | Spread 2: pages 2,3 | Spread 3: pages 4,5 | Spread 4: page 6
    const targetSpread = Math.floor(pageIndex / 2) + 1;
    return spread === targetSpread;
  };

  const renderPageFace = (page: StoryPageContent, pageIdx: number, side: 'left' | 'right' | 'single') => {
    const visibleNow = isPageCurrentlyVisible(pageIdx);
    return (
      <div
        className={`book-page-inner book-page-inner--${side} ${
          page.hasLivingMemory ? 'book-page-inner--compact' : ''
        } ${page.hasPills ? 'book-page-inner--finale' : ''} ${
          page.illustration || page.hasCircularKeepsake ? 'book-page-inner--illustrated' : ''
        } ${visibleNow ? 'is-ink-visible' : ''}`}
      >
        {/* Delicate antique-gold corner filigree ornaments */}
        <span className="page-filigree page-filigree--tl" aria-hidden="true" />
        <span className="page-filigree page-filigree--tr" aria-hidden="true" />
        <span className="page-filigree page-filigree--bl" aria-hidden="true" />
        <span className="page-filigree page-filigree--br" aria-hidden="true" />

        <div className="book-page-header ink-reveal ink-reveal--1">
          <span className="book-page-roman">{page.roman}</span>
          <span className="book-page-ornament" aria-hidden="true">
            ✦
          </span>
        </div>

        <h3 className="book-page-title ink-reveal ink-reveal--2">{page.title}</h3>

        {page.hasLivingMemory && (
          <div className="ink-reveal ink-reveal--3">
            <LivingMemoryFrame />
          </div>
        )}

        <div className="book-page-text ink-reveal ink-reveal--3">
          {renderIlluminatedProse(page.segments)}
        </div>

        {/* Seamless Midnight-Blended Fairy-Tale Illustration (Pages I, II, IV, V) */}
        {page.illustration && (
          <div className="page-illustration ink-reveal ink-reveal--4" aria-hidden="true">
            <img
              src={page.illustration.src}
              alt={page.illustration.alt}
              className="page-illustration-img"
            />
          </div>
        )}

        {/* Page VI — Glowing Halo Accent + Softly Vignetted Circular Keepsake */}
        {page.hasCircularKeepsake && (
          <div className="page-keepsake-wrap ink-reveal ink-reveal--4">
            <span className="page-keepsake-halo" aria-hidden="true">
              ✦
            </span>
            <div className="page-keepsake-circle">
              <img
                src="/assets/photos/awarakale-selfie.jpg"
                alt="Warm memory of Chukus and Tutu together"
                className="page-keepsake-img"
              />
            </div>
          </div>
        )}

        {/* Tutu's Quiet Handwritten Margin Note (Pages I–VI) */}
        {page.marginNote && (
          <p className="page-margin-note ink-reveal ink-reveal--5">{page.marginNote}</p>
        )}

        {page.signature && (
          <div className="book-page-signature ink-reveal ink-reveal--4">
            {page.signature.map((line, idx) => (
              <p key={idx} className={idx === 1 ? 'book-page-signature-hand' : 'book-page-signature-wish'}>
                {line}
              </p>
            ))}
          </div>
        )}

        {page.hasPills && (
          <div className="voice-note-wrap ink-reveal ink-reveal--4" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              id="tutuVoiceBtn"
              className={`voice-note-btn ${voicePlaying ? 'is-playing' : ''}`}
              onClick={(e) => {
                e.stopPropagation();
                handleToggleVoice();
              }}
              onMouseEnter={() => sanctuaryAudio.playHoverChime()}
            >
              {voicePlaying ? (
                <>
                  <span className="voice-eq" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                    <span />
                  </span>
                  <span>❚❚ Listening to Tutu…</span>
                </>
              ) : (
                <span>🎙 Listen to Tutu</span>
              )}
            </button>
            <div className={`voice-progress-track ${voicePlaying ? 'is-visible' : ''}`} aria-hidden="true">
              <div
                className="voice-progress-fill"
                style={{ width: `${Math.round(voiceProgress * 100)}%` }}
              />
            </div>
          </div>
        )}

        {page.hasPills && (
          <div className="reassurance-section ink-reveal ink-reveal--5" onClick={(e) => e.stopPropagation()}>
            <span className="reassurance-label">Open Whenever You Need</span>
            <div className="reassurance-grid">
              {REASSURANCE_PILLS.map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  className={`reassurance-pill ${pill.isHappyPill ? 'reassurance-pill--gold' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleOpenPill(pill);
                  }}
                  onMouseEnter={() => sanctuaryAudio.playHoverChime()}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  const progressLabel = isMobile
    ? mobilePage === 0
      ? 'Front Cover'
      : mobilePage > STORY_PAGES.length
        ? 'Fin · Finale'
        : `${STORY_PAGES[mobilePage - 1].roman} · VII`
    : spread === 0
      ? 'Front Cover'
      : spread === 1
        ? 'Pages I – II'
        : spread === 2
          ? 'Pages III – IV'
          : spread === 3
            ? 'Pages V – VI'
            : 'Page VII · Finale';

  return (
    <>
      <div className={`storybook-stage ${active ? 'is-active' : ''}`} aria-hidden={!active}>
        {/* Gentle floating golden dust motes around the storybook */}
        <div className="storybook-motes" aria-hidden="true">
          {BOOK_MOTES.map((m) => (
            <span
              key={m.id}
              className="storybook-mote"
              style={{
                left: `${m.left}%`,
                top: `${m.top}%`,
                width: `${m.size}px`,
                height: `${m.size}px`,
                animationDelay: `${m.delay}s`,
                animationDuration: `${m.duration}s`,
              }}
            />
          ))}
        </div>

        {/* STAGE A: MERRY CHRISTMAS — UNDER THE TREE GIFT REVEAL */}
        <div
          className={`christmas-gift-stage ${!unwrapped ? 'is-visible' : 'is-unwrapped'}`}
          aria-hidden={unwrapped}
        >
          <div className="christmas-gift-card">
            <img
              src="/assets/art/christmas-tree-gift.jpg"
              alt="A storybook gift resting beneath a candlelit Christmas tree adorned with White Araliya blossoms"
              className="christmas-gift-img"
            />
            <div className="christmas-gift-scrim" aria-hidden="true" />
            <div className="christmas-gift-vignette" aria-hidden="true" />

            {/* Top Merry Christmas Greeting */}
            <div className="christmas-gift-copy">
              <span className="christmas-eyebrow">MERRY CHRISTMAS, CHUKUS ✦</span>
              <p className="christmas-message">
                “I couldn’t wrap everything I feel for you in paper—so I left a small story waiting
                for you under the tree.”
              </p>
            </div>

            {/* Interactive hotspot directly over the glowing book under the tree */}
            <button
              type="button"
              className="christmas-book-hotspot"
              onClick={handleUnwrapGift}
              onMouseEnter={() => sanctuaryAudio.playHoverChime()}
              aria-label="Unwrap the glowing storybook under the tree"
              tabIndex={active && !unwrapped ? 0 : -1}
            />

            {/* Centered Frosted-Gold CTA */}
            <div className="christmas-gift-actions">
              <button
                type="button"
                id="unwrapGiftBtn"
                className="cta-btn open-book-btn"
                onClick={handleUnwrapGift}
                onMouseEnter={() => sanctuaryAudio.playHoverChime()}
                tabIndex={active && !unwrapped ? 0 : -1}
              >
                Unwrap &amp; Open Your Gift ✦
              </button>
            </div>
          </div>

          <div className="storybook-end-links christmas-end-links">
            <button
              type="button"
              className="storybook-quiet-link"
              onClick={() => {
                sanctuaryAudio.playHoverChime();
                setUnwrapped(false);
                setSpread(0);
                setMobilePage(0);
                onReplayFilm();
              }}
              onMouseEnter={() => sanctuaryAudio.playHoverChime()}
            >
              ↑ Replay Film
            </button>
            <span className="storybook-divider" aria-hidden="true">
              ·
            </span>
            <a
              href="https://chukus.netlify.app/"
              className="storybook-quiet-link"
              onMouseEnter={() => sanctuaryAudio.playHoverChime()}
            >
              ← Return to Our Story
            </a>
          </div>
        </div>

        {/* STAGE B: INTERACTIVE 3D FLIP-PAGE STORYBOOK */}
        <div
          className={`storybook-book-wrap ${unwrapped ? 'is-visible' : ''}`}
          aria-hidden={!unwrapped}
        >
          {/* Section 08 Header */}
          <div className="storybook-header">
            <span className="hud-eyebrow">08 · Her Storybook · {progressLabel}</span>
            <h2 className="storybook-heading">
              The Angel Who Forgot <em>Her Own Light</em>
            </h2>
          </div>

          {/* 3D Interactive Book Container */}
          <div
            className="storybook-desk"
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
          >
            {!isMobile ? (
              /* DESKTOP: TRUE 3D TWO-PAGE OPEN HEIRLOOM SPREAD */
              <div className={`book-3d ${spread === 0 ? 'is-closed' : 'is-open'}`}>
                {/* Stacked Gilded Page Edges (outer left & right physical depth) */}
                <div className="book-gilded-edge book-gilded-edge--left" aria-hidden="true" />
                <div className="book-gilded-edge book-gilded-edge--right" aria-hidden="true" />

                {/* Slender Gold Satin Bookmark Ribbon peeking gently below center spine */}
                <div className="book-ribbon" aria-hidden="true" />

                {/* Soft Realistic Center Spine Crease + Warm Flickering Candlelight Glow */}
                <div className="book-spine-glow" aria-hidden="true" />
                <div className="book-candle-flicker" aria-hidden="true" />

                {/* Delicate Puff of Golden Dust Motes Along Turning Page Edge */}
                {turnPuffKey > 0 && (
                  <div key={turnPuffKey} className="page-turn-puff" aria-hidden="true">
                    {PAGE_TURN_DUST.map((d) => (
                      <span
                        key={d.id}
                        className="page-turn-mote"
                        style={
                          {
                            top: `${d.top}%`,
                            width: `${d.size}px`,
                            height: `${d.size}px`,
                            '--dx': `${d.dx}px`,
                            '--dy': `${d.dy}px`,
                            animationDelay: `${d.delay}s`,
                          } as React.CSSProperties
                        }
                      />
                    ))}
                  </div>
                )}

                {/* Sheet 0: Front Cover / Back: Page I */}
                <div
                  className={`book-sheet ${spread >= 1 ? 'is-flipped' : ''}`}
                  style={{ zIndex: spread >= 1 ? 1 : 5 }}
                >
                  <div
                    className="book-face book-face--front book-cover-face"
                    onClick={goNext}
                    role="button"
                    tabIndex={active && unwrapped && spread === 0 ? 0 : -1}
                    aria-label="Open Storybook Cover"
                  >
                    <img
                      src="/assets/art/storybook-cover.jpg"
                      alt="The Angel Who Forgot Her Own Light — Embossed Front Cover"
                      className="book-cover-img"
                    />
                    <div className="book-cover-sheen" />
                    <div className="book-cover-cta">
                      <span>Tap or drag to open ✦</span>
                    </div>
                  </div>
                  <div className="book-face book-face--back" onClick={goPrev}>
                    {renderPageFace(STORY_PAGES[0], 0, 'left')}
                  </div>
                </div>

                {/* Sheet 1: Front: Page II / Back: Page III (Living Memory) */}
                <div
                  className={`book-sheet ${spread >= 2 ? 'is-flipped' : ''}`}
                  style={{ zIndex: spread >= 2 ? 2 : 4 }}
                >
                  <div className="book-face book-face--front" onClick={goNext}>
                    {renderPageFace(STORY_PAGES[1], 1, 'right')}
                  </div>
                  <div className="book-face book-face--back" onClick={goPrev}>
                    {renderPageFace(STORY_PAGES[2], 2, 'left')}
                  </div>
                </div>

                {/* Sheet 2: Front: Page IV / Back: Page V */}
                <div
                  className={`book-sheet ${spread >= 3 ? 'is-flipped' : ''}`}
                  style={{ zIndex: spread >= 3 ? 3 : 3 }}
                >
                  <div className="book-face book-face--front" onClick={goNext}>
                    {renderPageFace(STORY_PAGES[3], 3, 'right')}
                  </div>
                  <div className="book-face book-face--back" onClick={goPrev}>
                    {renderPageFace(STORY_PAGES[4], 4, 'left')}
                  </div>
                </div>

                {/* Sheet 3: Front: Page VI / Back: Page VII (Safe Place + Voice Note + 4 Pills) */}
                <div
                  className={`book-sheet ${spread >= 4 ? 'is-flipped' : ''}`}
                  style={{ zIndex: spread >= 4 ? 4 : 2 }}
                >
                  <div className="book-face book-face--front" onClick={goNext}>
                    {renderPageFace(STORY_PAGES[5], 5, 'right')}
                  </div>
                  <div className="book-face book-face--back" onClick={goPrev}>
                    {renderPageFace(STORY_PAGES[6], 6, 'left')}
                  </div>
                </div>

                {/* Static Back Board / Golden Araliya Endpaper (Right side of Final Spread) */}
                <div className="book-sheet book-sheet--endpaper" style={{ zIndex: 1 }}>
                  <div className="book-face book-face--front book-endpaper-face">
                    <span className="page-filigree page-filigree--tl" aria-hidden="true" />
                    <span className="page-filigree page-filigree--tr" aria-hidden="true" />
                    <span className="page-filigree page-filigree--bl" aria-hidden="true" />
                    <span className="page-filigree page-filigree--br" aria-hidden="true" />
                    <div className="endpaper-crest">
                      <span className="endpaper-star">✦</span>
                      <p className="endpaper-eyebrow">Fin · Always Yours</p>
                      <h3 className="endpaper-title">
                        Keep Your Light,
                        <br />
                        <em>Chukus</em>
                      </h3>

                      {/* Moved "To be continued..." Heirloom Block from Part I */}
                      <div className="finale-continues-box">
                        <p className="finale-continues-title">✦ To be continued...</p>
                        <p className="finale-continues-note">
                          Every new memory we make will find its way here — come back anytime, Chukus.
                        </p>
                      </div>

                      {/* Discrete Merry Christmas Music-Box Chime Toggle */}
                      <button
                        type="button"
                        id="merryChristmasChimeBtn"
                        className={`christmas-chime-btn ${musicBoxPlaying ? 'is-playing' : ''}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          sanctuaryAudio.toggleChristmasMusicBox();
                        }}
                        onMouseEnter={() => sanctuaryAudio.playHoverChime()}
                      >
                        {musicBoxPlaying ? '♪ Playing Christmas Chime…' : '♪ Merry Christmas Chime'}
                      </button>

                      <a
                        href="https://chukus.netlify.app"
                        className="finale-return-link"
                        onClick={(e) => e.stopPropagation()}
                        onMouseEnter={() => sanctuaryAudio.playHoverChime()}
                      >
                        ← RETURN TO THE BEGINNING OF OUR STORY
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* MOBILE: CLEAN SINGLE-PAGE 3D FLIP DECK */
              <div className="book-mobile-deck">
                <div className="book-mobile-card" key={mobilePage}>
                  {mobilePage === 0 ? (
                    <div className="book-cover-face book-cover-face--mobile" onClick={goNext}>
                      <img
                        src="/assets/art/storybook-cover.jpg"
                        alt="The Angel Who Forgot Her Own Light — Front Cover"
                        className="book-cover-img"
                      />
                      <div className="book-cover-sheen" />
                      <div className="book-cover-cta">
                        <span>Tap or swipe to open ✦</span>
                      </div>
                    </div>
                  ) : mobilePage > STORY_PAGES.length ? (
                    <div className="book-endpaper-face book-endpaper-face--mobile">
                      <div className="endpaper-crest">
                        <span className="endpaper-star">✦</span>
                        <p className="endpaper-eyebrow">Fin · Always Yours</p>
                        <h3 className="endpaper-title">
                          Keep Your Light,
                          <br />
                          <em>Chukus</em>
                        </h3>
                        <div className="finale-continues-box">
                          <p className="finale-continues-title">✦ To be continued...</p>
                          <p className="finale-continues-note">
                            Every new memory we make will find its way here — come back anytime, Chukus.
                          </p>
                        </div>
                        <button
                          type="button"
                          className={`christmas-chime-btn ${musicBoxPlaying ? 'is-playing' : ''}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            sanctuaryAudio.toggleChristmasMusicBox();
                          }}
                        >
                          {musicBoxPlaying ? '♪ Playing Christmas Chime…' : '♪ Merry Christmas Chime'}
                        </button>
                        <a
                          href="https://chukus.netlify.app"
                          className="finale-return-link"
                          onClick={(e) => e.stopPropagation()}
                        >
                          ← RETURN TO THE BEGINNING OF OUR STORY
                        </a>
                      </div>
                    </div>
                  ) : (
                    renderPageFace(STORY_PAGES[mobilePage - 1], mobilePage - 1, 'single')
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Page Turn Controls + Quiet Replay / Return Footer */}
          <div className="storybook-footer">
            <div className="storybook-nav">
              <button
                type="button"
                className="carousel-arrow"
                onClick={goPrev}
                disabled={currentStep === 0}
                aria-label="Previous page"
              >
                ←
              </button>
              <span className="storybook-progress">{progressLabel}</span>
              <button
                type="button"
                className="carousel-arrow"
                onClick={goNext}
                disabled={currentStep === maxStep}
                aria-label="Next page"
              >
                →
              </button>
            </div>

            <div className="storybook-end-links">
              <button
                type="button"
                className="storybook-quiet-link"
                onClick={() => {
                  sanctuaryAudio.playHoverChime();
                  setUnwrapped(false);
                  setSpread(0);
                  setMobilePage(0);
                  onReplayFilm();
                }}
                onMouseEnter={() => sanctuaryAudio.playHoverChime()}
              >
                ↑ Replay Film
              </button>
              <span className="storybook-divider" aria-hidden="true">
                ·
              </span>
              <a
                href="https://chukus.netlify.app"
                className="storybook-quiet-link"
                onMouseEnter={() => sanctuaryAudio.playHoverChime()}
              >
                ← Return to the Beginning of Our Story
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* GOLDEN ARALIYA PETAL BURST OVERLAY (Triggered by Gift Unwrap, Voice Note & Happy Pill) */}
      {petalBurstKey > 0 && (
        <div key={petalBurstKey} className="araliya-burst-layer" aria-hidden="true">
          {ARALIYA_PETALS.map((p) => (
            <span
              key={p.id}
              className="araliya-petal"
              style={
                {
                  '--tx': `${p.tx}px`,
                  '--ty': `${p.ty}px`,
                  '--rot': `${p.rot}deg`,
                  '--scale': p.scale,
                  animationDelay: `${p.delay}s`,
                } as React.CSSProperties
              }
            >
              ❀
            </span>
          ))}
        </div>
      )}

      {/* REASSURANCE PILL INTIMATE MODAL CARD */}
      <div
        className={`reflection-modal ${activePill ? 'is-open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-hidden={!activePill}
      >
        <div className="reflection-backdrop" onClick={() => setActivePill(null)} />
        {activePill && (
          <div className="reflection-card reassurance-modal-card">
            <span className="reflection-kicker">
              {activePill.isHappyPill ? 'Emergency Dose · Tutu ♥ 💊' : 'Open Whenever You Need'}
            </span>
            <h3 className="reflection-heading">{activePill.title}</h3>
            <div className="reflection-body">
              <p>{activePill.message}</p>
            </div>
            <p className="reflection-sign">Always right beside you, Chukus. ♥</p>
            <div className="reflection-return">
              <button
                type="button"
                className="cta-btn"
                onClick={() => {
                  sanctuaryAudio.playHoverChime();
                  setActivePill(null);
                }}
              >
                ← Back to Page VII
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
