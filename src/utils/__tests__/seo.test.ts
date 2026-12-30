import { describe, expect, it } from 'vitest';
import { SEO_VIEW_META } from '../seo';
import type { PageView } from '../../types';

describe('seo metadata', () => {
  it('provides unique titles and descriptions for all public views', () => {
    const publicViews: PageView[] = [
      'home',
      'race-arena',
      'test',
      'single-word',
      'letter-reflex',
      'custom-typing',
      'race',
      'single-word-race',
      'bots',
    ];
    const titles = new Set<string>();
    const descriptions = new Set<string>();

    for (const view of publicViews) {
      const cfg = SEO_VIEW_META[view];
      expect(cfg.robots).toBe('index, follow');
      expect(cfg.title.length).toBeGreaterThan(20);
      expect(cfg.description.length).toBeGreaterThan(50);
      expect(titles.has(cfg.title)).toBe(false);
      expect(descriptions.has(cfg.description)).toBe(false);
      titles.add(cfg.title);
      descriptions.add(cfg.description);
    }
  });

  it('marks private, analytics, and garage views as noindex, nofollow', () => {
    expect(SEO_VIEW_META.private.robots).toBe('noindex, nofollow');
    expect(SEO_VIEW_META.analytics.robots).toBe('noindex, nofollow');
    expect(SEO_VIEW_META.garage.robots).toBe('noindex, nofollow');
  });
});
