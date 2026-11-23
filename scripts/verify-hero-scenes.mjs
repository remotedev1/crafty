import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// Dependency-free static smoke test; for browser behavior use Playwright locally.
const root = process.cwd();
const heroDir = join(root, 'src/modules/storefront/components/jewellery-hero');
const scenes = readFileSync(join(heroDir, 'hero-scene-carousel.tsx'), 'utf8');
const hero = readFileSync(join(heroDir, 'jewellery-hero.tsx'), 'utf8');
const css = readFileSync(join(heroDir, 'hero-scene-carousel.module.css'), 'utf8');
const assets = [
  '/storefront/kodagu/necklace.webp',
  '/storefront/kodagu/bracelet-hero.webp',
  '/storefront/kodagu/bangles-hero.webp',
  '/storefront/kodagu/ring-hero.webp',
];
assert.match(scenes, /SCENE_DURATION_MS = 9000;/);
assert.equal((scenes.match(/name: "/g) ?? []).length, 5, 'Five carousel scenes');
for (const image of assets) {
  assert.ok(scenes.includes(image), `Scene uses ${image}`);
  assert.ok(existsSync(join(root, 'public', image.slice(1))), `Local asset exists: ${image}`);
}
for (const kind of ['necklace', 'bracelet', 'bangles', 'ring']) {
  assert.ok(scenes.includes(`variant === "${kind}"`), `Animated sketch exists for ${kind}`);
}
assert.ok(hero.includes('<HeroTypography />'), 'Typography component kept');
assert.ok(hero.includes('Where Art'), 'Existing title retained');
assert.ok(hero.includes('useHeroMotion'), 'Existing motion hook kept');
assert.match(css, /animation: materialise 5\.2s/);
assert.match(css, /animation: drawStroke 2\.7s/);
console.log('Hero static smoke checks passed: 5 scenes, 4 unique local assets, 9-second timing, four sketch variants.');
