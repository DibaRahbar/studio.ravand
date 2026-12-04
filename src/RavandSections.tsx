import { gsap } from 'gsap';
import { Fragment, useEffect, useRef } from 'react';
import { content } from './content';
import './sections.css';
import cafe from './works/cafe.webp';
import event from './works/event.webp';
import jewelry from './works/jewelry.webp';
import medical from './works/medical.webp';
import shop from './works/shop.webp';
import wedding from './works/wedding.webp';

const INSTAGRAM = 'https://www.instagram.com/studio.ravand/';
// Opens Telegram by phone number, as on the original Ravand site.
const TELEGRAM = 'https://t.me/+989928330640';
const PHONE = '۰۹۹۲ ۸۳۳ ۰۶۴۰';

const LINKS = [
  ['#services', 'خدمات'],
  ['#works', content.works.title],
  ['#approach', 'رویکرد'],
  ['#about', 'دربارهٔ ما'],
  ['#contact', 'تماس'],
];

// Fields without a photo yet keep their numbered box.
const WORK_IMAGES: Record<string, string> = {
  'طلا و جواهر': jewelry,
  'کافه و رستوران': cafe,
  'ودینگ و مراسم': wedding,
  'پزشکی و زیبایی': medical,
  'نمایشگاه و رویداد': event,
  'فروشگاه‌ها': shop,
};

const number = (n: number) => n.toLocaleString('fa-IR', { minimumIntegerDigits: 2 });

// Split by whole words only: splitting letters would break Persian joining.
function Words({ text }: { text: string }) {
  return text.split(' ').map((word, i) => (
    <Fragment key={i}>
      {i > 0 && ' '}
      <span className="rv-w">{word}</span>
    </Fragment>
  ));
}

// Types the elements one after another. The untyped text stays in place but invisible,
// so lines never reflow, Persian letters keep their joined shapes and screen readers get it all.
function typeOut(elements: HTMLElement[]) {
  if (!elements.length) return () => {};
  const timeline = gsap.timeline({ paused: true });
  const restore = elements.map((el) => {
    const text = el.textContent ?? '';
    const typed = document.createElement('span');
    const caret = document.createElement('span');
    const rest = document.createElement('span');
    caret.className = 'rv-caret';
    caret.setAttribute('aria-hidden', 'true');
    rest.className = 'rv-untyped';
    rest.textContent = text;
    el.replaceChildren(typed, caret, rest);

    const state = { n: 0 };
    timeline.to(state, {
      n: text.length,
      duration: Math.min(1.2, text.length * 0.007),
      ease: 'none',
      onStart: () => caret.classList.add('is-on'),
      onUpdate: () => {
        const n = Math.round(state.n);
        typed.textContent = text.slice(0, n);
        rest.textContent = text.slice(n);
      },
      onComplete: () => {
        // The last caret blinks a moment, then goes.
        if (el === elements[elements.length - 1]) gsap.delayedCall(1, () => caret.classList.remove('is-on'));
        else caret.classList.remove('is-on');
      },
    });
    return () => {
      el.textContent = text;
    };
  });

  const watcher = new IntersectionObserver(
    ([entry]) => {
      const passed = entry.boundingClientRect.bottom < 0;
      if (!entry.isIntersecting && !passed) return;
      watcher.disconnect();
      if (passed) timeline.progress(1);
      else timeline.play();
    },
    { rootMargin: '0px 0px -20% 0px' },
  );
  watcher.observe(elements[0]);

  return () => {
    watcher.disconnect();
    timeline.kill();
    for (const undo of restore) undo();
  };
}

// Groups the words by the line they landed on, in reading order.
function visualLines(root: Element) {
  const lines: HTMLElement[][] = [];
  let key = '';
  for (const word of root.querySelectorAll<HTMLElement>('.rv-w')) {
    const next = `${word.parentElement!.tagName}:${word.offsetTop}`;
    if (next !== key) lines.push([]);
    key = next;
    lines[lines.length - 1].push(word);
  }
  return lines;
}

export default function RavandSections() {
  const rootRef = useRef<HTMLDivElement>(null);
  const { intro, services, works, approach, about, contact } = content;

  useEffect(() => {
    const media = gsap.matchMedia(rootRef);
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const items = gsap.utils.toArray<HTMLElement>('[data-reveal]');
      gsap.set(items, { opacity: 0, y: 24 });
      const headings = gsap.utils.toArray<HTMLElement>('[data-words]');
      // Blur is skipped on phones, where animating it can stutter.
      const blur = window.matchMedia('(max-width: 700px)').matches ? {} : { filter: 'blur(8px)' };
      gsap.set(gsap.utils.toArray<HTMLElement>('[data-words] .rv-w'), { opacity: 0, y: '0.35em', ...blur });
      const groups = gsap.utils.toArray<HTMLElement>('[data-lines]');
      gsap.set(gsap.utils.toArray<HTMLElement>('[data-lines] .rv-w'), { opacity: 0, y: 10 });
      const rows = gsap.utils.toArray<HTMLElement>('[data-cols]');
      gsap.set(gsap.utils.toArray<HTMLElement>('[data-cols] > *'), { opacity: 0, x: 28 });
      let freeRow = 0;
      // When the next value may start, so they play in order even if seen together.
      let free = 0;
      // Watches what is really on screen, so a late font that moves the page cannot hide anything.
      const watcher = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          // Anything already scrolled past counts too.
          if (!entry.isIntersecting && entry.boundingClientRect.top > 0) continue;
          watcher.unobserve(entry.target);
          if (entry.target.hasAttribute('data-cols')) {
            // Number, name, then details, from the right; each service follows the one above.
            const now = gsap.ticker.time;
            const start = Math.max(now, freeRow);
            gsap.to(entry.target.children, {
              opacity: 1,
              x: 0,
              duration: 0.7,
              ease: 'power3.out',
              delay: start - now,
              stagger: 0.12,
            });
            freeRow = start + 0.3;
          } else if (entry.target.hasAttribute('data-lines')) {
            const now = gsap.ticker.time;
            const start = Math.max(now, free);
            const lines = visualLines(entry.target);
            lines.forEach((words, i) => {
              gsap.to(words, { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out', delay: start - now + i * 0.12 });
            });
            free = start + lines.length * 0.12;
          } else if (entry.target.hasAttribute('data-words')) {
            const words = entry.target.querySelectorAll('.rv-w');
            gsap.to(words, {
              opacity: 1,
              y: 0,
              ...('filter' in blur && { filter: 'blur(0px)' }),
              duration: 0.9,
              ease: 'power3.out',
              // Long and short headings both finish in about the same time.
              stagger: { amount: Math.min(1.2, words.length * 0.08) },
              clearProps: 'filter',
            });
          } else {
            gsap.to(entry.target, { opacity: 1, y: 0, duration: 1.2, ease: 'expo.out' });
          }
        }
      });
      for (const el of [...items, ...headings, ...groups, ...rows]) watcher.observe(el);
      const typing = ['intro', 'works'].map((group) =>
        typeOut(gsap.utils.toArray<HTMLElement>(`[data-type="${group}"]`)),
      );
      return () => {
        watcher.disconnect();
        for (const stop of typing) stop();
      };
    });
    return () => media.revert();
  }, []);

  return (
    <div ref={rootRef} className="rv">
      <main>
        <section id="intro" className="rv-section rv-intro" aria-labelledby="intro-title">
          <h2 id="intro-title" className="rv-lede" data-type="intro">{intro.title}</h2>
          <div className="rv-columns">
            {intro.paragraphs.map((p) => <p key={p} data-type="intro">{p}</p>)}
          </div>
        </section>

        <section id="services" className="rv-section" aria-labelledby="services-title">
          <header className="rv-head" data-reveal>
            <h2 id="services-title" data-words><Words text={services.title} /></h2>
            <p>{services.lead}</p>
          </header>
          <ol className="rv-list">
            {services.items.map((s) => (
              <li key={s.name} className="rv-service" data-cols>
                <span className="rv-num">{s.number}</span>
                <h3>{s.name}</h3>
                <div>
                  <p>{s.text}</p>
                  <ul className="rv-tags">{s.tags.map((tag) => <li key={tag}>{tag}</li>)}</ul>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section id="works" className="rv-section" aria-labelledby="works-title">
          <header className="rv-head">
            <h2 id="works-title" data-type="works">{works.title}</h2>
            <p data-type="works">{works.subtitle}</p>
            <p data-type="works">{works.lead}</p>
          </header>
          <ul className="rv-works">
            {works.items.map((w, i) => (
              <li key={w.name} data-reveal>
                {WORK_IMAGES[w.name] ? (
                  <img className="rv-media" src={WORK_IMAGES[w.name]} alt={`نمونه‌کار ${w.name}`} width={960} height={720} loading="lazy" decoding="async" />
                ) : (
                  <div className="rv-media" data-placeholder="media" aria-hidden="true"><span>{number(i + 1)}</span></div>
                )}
                <h3>{w.name}</h3>
                <p>{w.text}</p>
              </li>
            ))}
          </ul>
          <div className="rv-more" data-reveal>
            <p>{works.more}</p>
            <a className="rv-btn rv-btn--solid" href={TELEGRAM} target="_blank" rel="noopener noreferrer">{works.button}</a>
          </div>
        </section>

        <section id="approach" className="rv-section" aria-labelledby="approach-title">
          <header className="rv-head rv-head--center" data-reveal>
            <h2 id="approach-title" data-words><Words text={approach.title[0]} /> <em><Words text={approach.title[1]} /></em></h2>
            <p>{approach.lead}</p>
          </header>
          <ol className="rv-steps">
            {approach.steps.map((s, i) => (
              <li key={s.name} data-reveal>
                <span className="rv-num">{number(i + 1)}</span>
                <h3>{s.name}</h3>
                <p>{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="about" className="rv-section" aria-labelledby="about-title">
          <header className="rv-head" data-reveal>
            <h2 id="about-title" data-words><Words text={about.title} /></h2>
          </header>
          <div className="rv-columns">
            {about.paragraphs.map((p) => <p key={p} data-reveal>{p}</p>)}
          </div>
          <dl className="rv-values">
            {about.values.map((v) => (
              <div key={v.name} data-lines>
                <dt><Words text={v.name} /></dt>
                <dd><Words text={v.text} /></dd>
              </div>
            ))}
          </dl>
        </section>
      </main>

      <footer id="contact" className="rv-end" aria-labelledby="contact-title">
        <div className="rv-end__panel">
          <p className="rv-end__kicker">استودیوی خلاق و آژانس دیجیتال</p>
          <nav aria-label="پیوندهای پایین صفحه">
            {LINKS.map(([href, label]) => <a key={href} href={href}>{label}</a>)}
          </nav>

          <h2 id="contact-title" data-words>
            <span><Words text={contact.title[0]} /></span> <em><Words text={contact.title[1]} /></em>
          </h2>
          <div className="rv-end__about" data-reveal>
            <p className="rv-end__name">استودیو رَوَند</p>
            <p>استراتژی، طراحی، تصویر و فناوری در کنار هم.</p>
            <dl>
              <div>
                <dt>تلگرام:</dt>
                <dd><a href={TELEGRAM} target="_blank" rel="noopener noreferrer" dir="ltr">{PHONE}</a></dd>
              </div>
              <div>
                <dt>اینستاگرام:</dt>
                <dd><a href={INSTAGRAM} target="_blank" rel="noopener noreferrer" dir="ltr">@studio.ravand</a></dd>
              </div>
            </dl>
          </div>

          <p className="rv-end__line" data-reveal>از اولین ایده، در رَوَند، همراه شما.</p>
          <div className="rv-end__actions" data-reveal>
            <p>تبریز، ایران</p>
            <a className="rv-btn" href={INSTAGRAM} target="_blank" rel="noopener noreferrer">اینستاگرام</a>
            <a className="rv-btn rv-btn--solid" href={TELEGRAM} target="_blank" rel="noopener noreferrer">{content.cta.start}</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
