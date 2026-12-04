import { gsap } from 'gsap';
import { useEffect, useRef } from 'react';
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

export default function RavandSections() {
  const rootRef = useRef<HTMLDivElement>(null);
  const { intro, services, works, approach, about, contact } = content;

  useEffect(() => {
    const media = gsap.matchMedia(rootRef);
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const items = gsap.utils.toArray<HTMLElement>('[data-reveal]');
      gsap.set(items, { opacity: 0, y: 24 });
      // Watches what is really on screen, so a late font that moves the page cannot hide anything.
      const watcher = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          // Anything already scrolled past counts too.
          if (!entry.isIntersecting && entry.boundingClientRect.top > 0) continue;
          watcher.unobserve(entry.target);
          gsap.to(entry.target, { opacity: 1, y: 0, duration: 1.2, ease: 'expo.out' });
        }
      });
      for (const el of items) watcher.observe(el);
      return () => watcher.disconnect();
    });
    return () => media.revert();
  }, []);

  return (
    <div ref={rootRef} className="rv">
      <main>
        <section id="intro" className="rv-section rv-intro" aria-labelledby="intro-title">
          <h2 id="intro-title" className="rv-lede" data-reveal>{intro.title}</h2>
          <div className="rv-columns">
            {intro.paragraphs.map((p) => <p key={p} data-reveal>{p}</p>)}
          </div>
        </section>

        <section id="services" className="rv-section" aria-labelledby="services-title">
          <header className="rv-head" data-reveal>
            <h2 id="services-title">{services.title}</h2>
            <p>{services.lead}</p>
          </header>
          <ol className="rv-list">
            {services.items.map((s) => (
              <li key={s.name} className="rv-service" data-reveal>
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
          <header className="rv-head" data-reveal>
            <h2 id="works-title">{works.title}</h2>
            <p>{works.subtitle}</p>
            <p>{works.lead}</p>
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
            <h2 id="approach-title">{approach.title[0]} <em>{approach.title[1]}</em></h2>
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
            <h2 id="about-title">{about.title}</h2>
          </header>
          <div className="rv-columns">
            {about.paragraphs.map((p) => <p key={p} data-reveal>{p}</p>)}
          </div>
          <dl className="rv-values">
            {about.values.map((v) => (
              <div key={v.name} data-reveal>
                <dt>{v.name}</dt>
                <dd>{v.text}</dd>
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

          <h2 id="contact-title" data-reveal>
            <span>{contact.title[0]}</span> <em>{contact.title[1]}</em>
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
