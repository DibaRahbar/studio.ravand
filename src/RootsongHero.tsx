import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { content } from './content';
import { WordFlower } from './WordFlower';
import './rootsong.css';

gsap.registerPlugin(ScrollTrigger);

const STORAGE_KEY = 'rootsong:memories';
const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';
const PHONE_QUERY = '(max-width: 700px)';

type Status = 'loading' | 'ready' | 'failed';

function smooth(a: number, b: number, v: number) {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function readStored(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(value)
      ? value.filter((v): v is string => typeof v === 'string').slice(-24)
      : [];
  } catch {
    return [];
  }
}

function writeStored(text: string) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...readStored(), text].slice(-24)));
  } catch {
    // Storage is blocked: the memory lasts for this visit only.
  }
}

function makeGrain() {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 160;
    const ctx = canvas.getContext('2d')!;
    const image = ctx.createImageData(160, 160);
    for (let i = 0; i < image.data.length; i += 4) {
      const shade = Math.random() < 0.5 ? 0 : 255;
      image.data[i] = shade;
      image.data[i + 1] = shade;
      image.data[i + 2] = shade;
      image.data[i + 3] = Math.random() * 22;
    }
    ctx.putImageData(image, 0, 0);
    return `url(${canvas.toDataURL('image/png')})`;
  } catch {
    return 'none';
  }
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(() => window.matchMedia(REDUCED_QUERY).matches);
  useEffect(() => {
    const query = window.matchMedia(REDUCED_QUERY);
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return reduced;
}

export default function RootsongHero() {
  const trackRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const flowerRef = useRef<WordFlower | null>(null);
  const plantedTimer = useRef(0);

  const reduced = useReducedMotion();
  const [status, setStatus] = useState<Status>('loading');
  const [count, setCount] = useState(0);
  const [draft, setDraft] = useState('');
  const [planted, setPlanted] = useState('');
  const [grain] = useState(makeGrain);

  useEffect(() => {
    const track = trackRef.current!;
    const stage = stageRef.current!;
    let flower: WordFlower;
    try {
      flower = new WordFlower(canvasRef.current!);
    } catch {
      setStatus('failed');
      return;
    }
    flowerRef.current = flower;

    let disposed = false;
    let fontsSettled = false;
    let timeout = 0;
    let resizer: ResizeObserver | undefined;
    let watcher: IntersectionObserver | undefined;
    let intersecting = true;
    const resize = () => flower.resize(stage.clientWidth, stage.clientHeight);
    const sync = () => {
      if (intersecting && !document.hidden) flower.play();
      else flower.pause();
    };

    const fonts = Promise.all([
      document.fonts.load('400 16px "Waw"'),
      document.fonts.load('600 100px "Waw"'),
    ])
      .catch(() => undefined)
      .then(() => {
        fontsSettled = true;
      });
    const deadline = new Promise((resolve) => {
      const wait = window.matchMedia(PHONE_QUERY).matches ? 800 : 2500;
      timeout = window.setTimeout(resolve, wait);
    });

    void Promise.race([fonts, deadline]).then(() => {
      if (disposed) return;
      window.clearTimeout(timeout);
      const late = !fontsSettled;
      resize();
      for (const text of readStored()) {
        flower.plant(text, { x: stage.clientWidth * 0.5, y: stage.clientHeight * 1.1 });
      }
      setCount(flower.count);
      setStatus('ready');
      resizer = new ResizeObserver(() => {
        resize();
        setCount(flower.count);
      });
      resizer.observe(stage);
      watcher = new IntersectionObserver(([entry]) => {
        intersecting = entry.isIntersecting;
        sync();
      });
      watcher.observe(track);
      document.addEventListener('visibilitychange', sync);
      flower.play();

      // A font that arrives after the deadline replaces the fallback bitmaps.
      if (late) {
        void fonts.then(() => {
          if (!disposed) flower.resize(stage.clientWidth, stage.clientHeight, true);
        });
      }
    });

    return () => {
      disposed = true;
      window.clearTimeout(timeout);
      window.clearTimeout(plantedTimer.current);
      resizer?.disconnect();
      watcher?.disconnect();
      document.removeEventListener('visibilitychange', sync);
      flower.dispose();
      flowerRef.current = null;
    };
  }, []);

  useEffect(() => {
    flowerRef.current?.setStatic(reduced);
  }, [reduced]);

  useEffect(() => {
    const track = trackRef.current!;
    const story = { p: 0 };
    const apply = (p: number) =>
      flowerRef.current?.setState({
        bloom: 0.5 + 0.5 * smooth(0.02, 0.42, p),
        scatter: smooth(0.4, 0.6, p),
        morph: smooth(0.56, 0.92, p),
      });

    const context = gsap.context(() => {
      apply(0);

      // Phones already show the text (see index.html), so it is not hidden and replayed.
      if (!reduced && !window.matchMedia(PHONE_QUERY).matches) {
        gsap
          .timeline({ delay: 0.2, defaults: { ease: 'expo.out' } })
          .from('.rs-head .li', { yPercent: 110, duration: 1.6, stagger: 0.1 }, 0.3)
          .from(
            '.rs-kicker, .rs-cta__in, .rs-count__n, .rs-form, .rs-hint__in',
            { opacity: 0, y: 10, duration: 1.2, stagger: 0.08 },
            0.8,
          );
      }

      const range = { trigger: track, start: 'top top', end: 'bottom bottom' };
      const timeline = gsap.timeline({
        defaults: { ease: 'none' },
        paused: reduced,
        scrollTrigger: reduced ? undefined : { ...range, scrub: 0.8 },
      });
      timeline
        .to(story, { p: 1, duration: 1, onUpdate: () => void apply(story.p) }, 0)
        .to('.rs-hint', { opacity: 0, duration: 0.05 }, 0)
        .to('.rs-head__in', { opacity: 0, y: -30, duration: 0.12 }, 0.38)
        .to('.rs-cta', { autoAlpha: 0, duration: 0.12 }, 0.38)
        .to('.rs-count', { opacity: 0, duration: 0.08 }, 0.5)
        .fromTo('.rs-outro', { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.08 }, 0.88);

      if (reduced) {
        const park = (self: ScrollTrigger) => {
          timeline.progress(self.progress > 0.55 ? 1 : self.progress > 0.25 ? 0.42 : 0);
        };
        ScrollTrigger.create({ ...range, onUpdate: park, onRefresh: park });
      }
    }, track);

    return () => context.revert();
  }, [reduced]);

  useEffect(() => {
    if (reduced) return;
    const lenis = new Lenis({ lerp: 0.085 });
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      lenis.destroy();
    };
  }, [reduced]);

  const local = (event: ReactPointerEvent) => {
    const rect = stageRef.current!.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };
  const onForm = (event: ReactPointerEvent) =>
    (event.target as Element).closest('a, input, button, form') !== null;
  const clearPointer = () => flowerRef.current?.setPointer(0, 0, false);

  const onPointerMove = (event: ReactPointerEvent) => {
    if (onForm(event)) return clearPointer();
    const { x, y } = local(event);
    flowerRef.current?.setPointer(x, y, event.pointerType === 'mouse' || event.buttons > 0);
  };
  const onPointerDown = (event: ReactPointerEvent) => {
    if (onForm(event)) return clearPointer();
    const { x, y } = local(event);
    flowerRef.current?.burst(x, y);
    flowerRef.current?.setPointer(x, y, true);
  };
  const onPointerUp = (event: ReactPointerEvent) => {
    if (event.pointerType !== 'mouse' || onForm(event)) clearPointer();
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const text = draft.trim().slice(0, 40);
    const flower = flowerRef.current;
    if (!text || !flower || status !== 'ready') return;

    const stage = stageRef.current!.getBoundingClientRect();
    const box = inputRef.current?.getBoundingClientRect();
    const from = box?.width
      ? { x: box.right - stage.left - 40, y: box.top - stage.top }
      : { x: stage.width / 2, y: stage.height };

    flower.plant(text, from);
    writeStored(text);
    setCount(flower.count);
    setDraft('');
    setPlanted(text);
    window.clearTimeout(plantedTimer.current);
    plantedTimer.current = window.setTimeout(() => setPlanted(''), 3200);
  };

  return (
    <section ref={trackRef} className="rs" aria-label="رَوَند، استودیوی خلاق و آژانس دیجیتال">
      <div
        ref={stageRef}
        className="rs-stage"
        data-status={status}
        style={{ '--rs-grain': grain } as CSSProperties}
        onPointerMove={onPointerMove}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={clearPointer}
        onPointerLeave={clearPointer}
      >
        <div className="rs-bg" aria-hidden="true">
          <i className="rs-blob rs-blob--a" />
          <i className="rs-blob rs-blob--b" />
          <i className="rs-blob rs-blob--c" />
          <i className="rs-blob rs-blob--d" />
        </div>
        <canvas ref={canvasRef} className="rs-canvas" aria-hidden="true" />
        <div className="rs-grain" aria-hidden="true" />

        <p className="rs-kicker">
          <span>رَوَند</span>
          <span className="rs-kicker__rule" aria-hidden="true" />
          <span className="rs-kicker__sub">استودیوی خلاق و آژانس دیجیتال، تبریز</span>
        </p>

        <h1 className="rs-head">
          <span className="rs-head__in">
            <span className="line"><span className="li">از اولین ایده،</span></span>{' '}
            <span className="line"><span className="li">در رَوَند،</span></span>{' '}
            <span className="line"><em className="li">همراه شما.</em></span>
          </span>
        </h1>

        <div className="rs-cta">
          <div className="rs-cta__in">
            <a className="rv-btn rv-btn--solid" href="#works">{content.cta.works}</a>
            <a className="rv-btn" href="#contact">{content.cta.start}</a>
          </div>
        </div>

        <div className="rs-count" aria-live="polite">
          <p className="rs-count__n">{count.toLocaleString('fa-IR', { minimumIntegerDigits: 4, useGrouping: false })}</p>
          <p className="rs-label">خاطرهٔ شکفته</p>
        </div>

        <div className="rs-outro" aria-hidden="false">
          <p className="rs-outro__line">تفکر خلاق، روایت تصویری و نوآوری دیجیتال را کنار هم می‌گذاریم تا تجربه‌هایی معنادار برای برندها بسازیم.</p>
          <p className="rs-label rs-outro__sub">به بالا برگردید تا دوباره شکفتنشان را ببینید.</p>
        </div>

        <div className="rs-hint" aria-hidden="true">
          <div className="rs-hint__in">
            <span className="rs-label rs-hint__label">برای شکفتن، پایین بروید</span>
          </div>
        </div>

        {status !== 'failed' && (
          <form className="rs-form" onSubmit={onSubmit}>
            <label className="rs-label rs-form__label" htmlFor="rs-memory">
              {planted ? (
                <>
                  کاشته شد: <em>«{planted}»</em>
                </>
              ) : (
                'یک خاطره بکارید'
              )}
            </label>
            <div className="rs-form__row">
              <input
                ref={inputRef}
                id="rs-memory"
                type="text"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                maxLength={40}
                autoComplete="off"
                placeholder="مثلاً باران روی شیشه"
                disabled={status !== 'ready'}
              />
              <button
                type="submit"
                aria-label="کاشتن خاطره"
                disabled={!draft.trim() || status !== 'ready'}
              >
                بکار <span aria-hidden="true">↵</span>
              </button>
            </div>
          </form>
        )}

        {status === 'failed' && (
          <p className="rs-error">
            این مرورگر نمی‌تواند گلِ واژه‌ها را رسم کند. نوشته‌های صفحه همچنان خواندنی‌اند.
          </p>
        )}
      </div>
    </section>
  );
}
