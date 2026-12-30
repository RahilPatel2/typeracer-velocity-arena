import type { PageView } from '../types';

export interface SeoMetaConfig {
  title: string;
  description: string;
  robots: 'index, follow' | 'noindex, nofollow';
  canonicalPath: string;
}

export const SITE_BASE_TITLE = 'TypeRacer: Velocity Arena';

export const SEO_VIEW_META: Record<PageView, SeoMetaConfig> = {
  home: {
    title: 'TypeRacer: Velocity Arena — Free Online Typing Speed Test and Racing Game',
    description:
      'Improve your typing speed with TypeRacer: Velocity Arena. Practice paragraph, word and letter typing, compete against AI opponents, test your WPM and enjoy exciting typing races.',
    robots: 'index, follow',
    canonicalPath: '/',
  },
  'race-arena': {
    title: 'Velocity Race Arena — Online Typing Race Game | TypeRacer',
    description:
      'Compete in online typing races across paragraph, single word, letter reflex, and custom mixed challenges with live rankings and AI bot opponents.',
    robots: 'index, follow',
    canonicalPath: '/#race-arena',
  },
  test: {
    title: 'Free Paragraph Typing Speed Test & WPM Calculator | TypeRacer',
    description:
      'Measure your words per minute and accuracy with our free paragraph typing speed test featuring 1 to 10 lines, DSA definitions, and instant WPM telemetry.',
    robots: 'index, follow',
    canonicalPath: '/#speed-test',
  },
  'single-word': {
    title: 'Single Word Typing Test — Speed & Accuracy Drill | TypeRacer',
    description:
      'Boost word recognition and raw typing velocity with focused 3 to 7 letter single word typing practice and real-time WPM analytics.',
    robots: 'index, follow',
    canonicalPath: '/#single-word',
  },
  'letter-reflex': {
    title: 'Letter Reflex Typing Practice — Reaction Speed Game | TypeRacer',
    description:
      'Sharpen keyboard reaction speed by typing randomly presented letters within adjustable intervals and tracking letters per minute.',
    robots: 'index, follow',
    canonicalPath: '/#letter-reflex',
  },
  'custom-typing': {
    title: 'Custom Typing Race & Mixed Grand Prix | TypeRacer',
    description:
      'Configure custom typing speed tests and multi-stage races combining paragraphs, single words, and letter reflex challenges.',
    robots: 'index, follow',
    canonicalPath: '/#custom-race',
  },
  race: {
    title: 'Paragraph Typing Race — Ghost Pace Challenge | TypeRacer',
    description:
      'Race full DSA definition passages from start to finish against your personal best ghost pace and improve sustained WPM.',
    robots: 'index, follow',
    canonicalPath: '/#typing-race',
  },
  'single-word-race': {
    title: 'Single Word Typing Race — Sprint Against Bots | TypeRacer',
    description:
      'Blast through shared word sequences to accelerate your vehicle across the finish line in solo or AI bot typing races.',
    robots: 'index, follow',
    canonicalPath: '/#single-word-race',
  },
  bots: {
    title: 'Race Against AI Bots — Beginner to Expert Typing Game | TypeRacer',
    description:
      'Challenge up to 7 AI typing bot personalities calibrated from Beginner to Expert speeds across paragraph and single word races.',
    robots: 'index, follow',
    canonicalPath: '/#vs-bots',
  },
  private: {
    title: 'Private Typing Room | TypeRacer: Velocity Arena',
    description: 'Private synchronized typing race room.',
    robots: 'noindex, nofollow',
    canonicalPath: '/private',
  },
  analytics: {
    title: 'Personal Typing Analytics | TypeRacer: Velocity Arena',
    description: 'Personal typing performance telemetry and session history.',
    robots: 'noindex, nofollow',
    canonicalPath: '/analytics',
  },
  garage: {
    title: 'Garage & Car Customization | TypeRacer: Velocity Arena',
    description: 'Personal vehicle customization and garage settings.',
    robots: 'noindex, nofollow',
    canonicalPath: '/garage',
  },
};

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  if (typeof document === 'undefined') return;
  let tag = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attr, key);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  if (typeof document === 'undefined') return;
  let link = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export function applySeoMeta(view: PageView) {
  if (typeof document === 'undefined') return;
  const cfg = SEO_VIEW_META[view] || SEO_VIEW_META.home;
  document.title = cfg.title;
  upsertMeta('name', 'description', cfg.description);
  upsertMeta('name', 'robots', cfg.robots);
  upsertMeta('property', 'og:title', cfg.title);
  upsertMeta('property', 'og:description', cfg.description);
  upsertMeta('name', 'twitter:title', cfg.title);
  upsertMeta('name', 'twitter:description', cfg.description);

  const origin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://typeracer-velocity-arena.rahilpatel5182.workers.dev';
  upsertCanonical(`${origin}${cfg.canonicalPath}`);
}
