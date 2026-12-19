import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { copyReview } from './portfolio-copy.mjs';

// Pass a Playwright Core entry point if it is installed outside the project.
const playwright = await import(process.env.PORTFOLIO_PLAYWRIGHT || './review-tools/node_modules/playwright-core/index.js');
const { chromium } = playwright.default ?? playwright;
const origin = new URL(process.argv[2] || 'https://stefanocintioli.vercel.app').origin;
const screenshots = process.env.PORTFOLIO_SCREENSHOTS;
const formUrl = 'https://formsubmit.co/ajax/stefano.cintioli@bnbchain.org';
const sample = {
  name: 'Portfolio QA', email: 'qa@example.invalid', company: 'Test',
  link: 'https://example.invalid/', message: 'Local validation check',
};

// Intercept the provider before navigation. No write request can reach the network,
// even if the form endpoint changes. Block service workers in the browser context too.
async function interceptForm(page, errors) {
  const attempts = [];
  await page.route('**/*', async route => {
    const request = route.request();
    if (request.url() === formUrl && request.method() === 'POST') {
      attempts.push(request.postDataJSON());
      return route.fulfill({
        headers: { 'access-control-allow-origin': origin },
        json: { success: attempts.length === 2 },
      });
    }
    if (['GET', 'HEAD'].includes(request.method()) && new URL(request.url()).hostname !== 'formsubmit.co') {
      return route.continue();
    }
    errors.push(`Unexpected request blocked: ${request.method()} ${new URL(request.url()).origin}`);
    return route.abort();
  });
  return attempts;
}

async function checkForms(page, attempts, copy) {
  const dialog = page.getByRole('dialog');
  const hero = page.locator('#hero button[aria-haspopup="dialog"]');
  await hero.click();
  await dialog.waitFor();
  await copy.capture(page, '[role="dialog"]');
  const fields = dialog.locator('[required]');
  assert.deepEqual((await fields.evaluateAll(nodes => nodes.map(node => node.name))).sort(), Object.keys(sample).sort());
  const send = dialog.locator('button[type="submit"]');
  await send.click();
  await dialog.locator('[name="name"]:invalid:focus').waitFor();
  await dialog.locator('[name="email"]').fill('bad-address');
  await dialog.locator('[name="email"]:invalid').waitFor();
  assert.equal(attempts.length, 0);
  await page.keyboard.press('Escape');
  await page.locator('#hero button[aria-haspopup="dialog"]:focus').waitFor();

  await page.locator('#contact button[aria-haspopup="dialog"]').click();
  for (const [name, value] of Object.entries(sample)) {
    await dialog.locator(`[name="${name}"]`).fill(value);
  }
  await send.click();
  await dialog.getByRole('alert').waitFor();
  await copy.capture(page, '[role="dialog"]');
  assert.equal(attempts.length, 1, 'Expected a locally intercepted submission');
  for (const [name, value] of Object.entries(sample)) {
    assert.equal(await dialog.locator(`[name="${name}"]`).inputValue(), value, `${name} lost on error`);
  }
  await send.click();
  await dialog.getByRole('status').waitFor();
  await copy.capture(page, '[role="dialog"]');
  assert.equal(attempts.length, 2, 'Expected one retry');
  for (const payload of attempts) {
    assert.equal(payload._replyto, sample.email);
    for (const [name, value] of Object.entries(sample)) assert.equal(payload[name], value);
  }
  await page.keyboard.press('Escape');
  await page.locator('#contact button[aria-haspopup="dialog"]:focus').waitFor();
}

async function checkNavigation(page, guilds) {
  const menu = page.locator('header button[aria-haspopup="dialog"]');
  const mobile = await menu.isVisible();
  if (mobile) await menu.click();
  const nav = page.getByRole('navigation');
  await nav.waitFor();
  const broken = await page.evaluate(() => Array.from(document.links, a => a.getAttribute('href'))
    .filter(href => href.startsWith('#') && !document.getElementById(href.slice(1))));
  assert.deepEqual(broken, [], 'Missing section targets');
  const targets = guilds ? ['guilds', 'community', 'events', 'contact'] : ['contact'];
  for (const id of targets) {
    if (mobile && !await nav.isVisible()) await menu.click();
    await nav.locator(`a[href="#${id}"]`).click();
    await page.waitForURL(url => url.hash === '#' + id);
    if (mobile) await page.getByRole('dialog').waitFor({ state: 'hidden' });
    await page.waitForFunction(id => {
      const rect = document.getElementById(id).getBoundingClientRect();
      return rect.top < innerHeight && rect.bottom > 0;
    }, id);
  }
  await page.locator('header a[href="#hero"]').click();
  await page.waitForURL(url => url.hash === '#hero');
}

async function checkTheme(page) {
  const theme = page.locator('header details:has(button[aria-pressed])');
  const background = await page.locator('body').evaluate(node => getComputedStyle(node).backgroundColor);
  await theme.locator('summary').click();
  await theme.locator('button[aria-pressed="false"]').click();
  await page.locator('html.dark').waitFor();
  assert.notEqual(await page.locator('body').evaluate(node => getComputedStyle(node).backgroundColor), background);
}

async function checkImages(images) {
  const count = await images.count();
  assert.ok(count > 0, 'Expected visible images');
  for (const image of await images.all()) {
    await image.scrollIntoViewIfNeeded();
    const loaded = await image.evaluate(img => img.decode().then(() => img.naturalWidth > 0, () => false));
    assert.ok(loaded, `Image failed: ${await image.getAttribute('src')}`);
  }
  return count;
}

async function checkGrowth(page) {
  // Snapshot of the Jan 1–Dec 19 exports. LinkedIn supplies gross figures.
  const endpoints = { personalX: [112, 1987], bnbX: [0, 1529], linkedin: [59, 1927] };
  const switches = page.locator('#community button[data-account]');
  assert.equal(await switches.count(), 3, 'Expected both X accounts and LinkedIn');
  await switches.first().scrollIntoViewIfNeeded();
  await page.locator('#community[data-enhanced="true"]').waitFor();
  for (const [account, [first, last]] of Object.entries(endpoints)) {
    const button = page.locator(`[data-account="${account}"]`);
    await button.click();
    assert.equal(await button.getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#community button[data-account][aria-pressed="true"]').count(), 1);
    const panel = page.locator(`#growth-${account}`);
    await panel.waitFor();
    assert.equal(await page.locator('[data-growth-panel]:visible').count(), 1);
    const heading = await panel.locator('dt').first().innerText();
    const net = /\bnet\b|\bneto\b|líquido/i;
    if (account === 'linkedin') assert.match(heading, /before unfollows|sin descontar|antes de descontar/i);
    else assert.match(heading, net);
    const range = panel.getByRole('slider');
    for (const [key, month, amount] of [['Home', '0', first], ['End', '11', last]]) {
      await range.press(key);
      assert.equal(await range.inputValue(), month);
      const reading = await panel.locator('[data-readout]').innerText();
      assert.equal(reading, await range.getAttribute('aria-valuetext'));
      assert.equal(Number(reading.split('+').at(-1).replace(/\D/g, '')), amount, account + ' ' + key);
    }
  }
}

async function checkEvents(page) {
  for (const video of ['AXJVIK68R3k', 'AfuteAUcYc0']) {
    await page.locator(`#events a[href*="${video}"]`).first().waitFor();
  }
  for (const id of ['online-events', 'offline-events']) {
    const button = page.locator(`#${id}`);
    await button.click();
    const rail = page.locator(`#${id}-rail`);
    await rail.waitFor();
    const next = page.locator('#events [data-rail-direction="1"]');
    const previous = page.locator('#events [data-rail-direction="-1"]');
    assert.equal(await next.getAttribute('aria-controls'), await rail.getAttribute('id'));
    await next.click();
    await page.waitForFunction(node => node.scrollLeft > 0, await rail.elementHandle());
    await previous.click();
    await page.waitForFunction(node => node.scrollLeft <= 2, await rail.elementHandle());
    assert.equal(await button.getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#events [data-event-rail]:visible').count(), 1);
    const links = await rail.locator('a').evaluateAll(nodes => nodes.map(node => node.href));
    if (id === 'online-events') {
      assert.equal(links.length, 4);
      assert.ok(links.every(link => new URL(link).hostname === 'www.youtube.com'));
    } else {
      assert.ok(links.includes('https://x.com/s_cintioli_/status/2124313491175547195'));
      assert.doesNotMatch(await rail.innerText(), /BNB Builder Sessions/i);
    }
    assert.equal(await checkImages(rail.locator('img:visible')), links.length);
  }
}

async function checkGuilds(page) {
  const goals = page.locator('#guilds .guilds-goals');
  await goals.waitFor();
  assert.match(await goals.locator('h3').innerText(), /2027/);
  assert.match(await goals.innerText(), /around the world|todo el mundo|mundo todo/i);
  assert.match(await goals.innerText(), /at least three|al menos tres|pelo menos três/i);
  assert.doesNotMatch(await page.locator('#guilds').innerText(), /Mar del Plata|Mardeldev/);
  const stats = await page.locator('#guilds .workshop-results dd').allTextContents();
  assert.deepEqual(stats.map(Number), [17, 375, 266]);
  assert.match(await page.locator('#guilds .metric-scope').innerText(), /\b14\b/);
  for (const id of ['hero', 'contact']) {
    await page.locator(`#${id} a[href="https://www.instagram.com/stefano_cintioli_/"]`).waitFor();
    const icons = page.locator(`#${id} .social-link:visible`);
    const positions = await icons.evaluateAll(nodes => nodes.map(node => Math.round(node.getBoundingClientRect().top)));
    assert.equal(positions.length, 6);
    assert.equal(new Set(positions).size, 1, `${id} social icons wrap`);
  }
  await checkGrowth(page);
  await checkEvents(page);
}

async function checkHeader(page, lang) {
  const header = page.locator('header');
  const home = header.getByRole('link', { name: 'Stefano Cintioli', exact: true });
  assert.equal(await home.getAttribute('href'), '#hero');
  assert.equal(await home.innerText(), 'Stefano Cintioli');
  const name = await home.boundingBox();
  assert.ok(name.width >= 80 && name.height >= 44, 'Name must stay visible on small screens');
  assert.equal(await home.locator('img, svg').count(), 0);
  const icon = page.locator('link[rel="icon"][type="image/png"]');
  const validIcon = await icon.evaluate(async link => {
    const photo = new Image();
    photo.src = link.href;
    await photo.decode();
    return link.sizes.contains(photo.naturalWidth + 'x' + photo.naturalHeight);
  });
  assert.ok(validIcon, 'The PNG favicon must match its declared size');
  const language = header.locator('details:has(a span[lang]) summary');
  const theme = header.locator('details:has(button[aria-pressed]) summary');
  const open = header.locator('details[open]');
  assert.equal(await language.innerText(), lang.toUpperCase());
  assert.equal(await language.locator('svg').count(), 0);
  const size = await language.boundingBox();
  assert.ok(size.width >= 44 && size.height >= 44);
  const nav = await header.locator('nav').boundingBox();
  if (nav) assert.ok(Math.abs(nav.x + nav.width / 2 - page.viewportSize().width / 2) < 1);
  await language.click();
  await header.locator('details[open] a[aria-current="true"]').waitFor();
  await theme.click();
  assert.equal(await open.count(), 1);
  await page.keyboard.press('Escape');
  assert.equal(await open.count(), 0);
  await language.click();
  await page.locator('h1').click();
  assert.equal(await open.count(), 0);
}

async function checkPage(browser, lang, width) {
  const page = await browser.newPage({
    viewport: { width, height: 900 }, colorScheme: 'light', reducedMotion: 'reduce', serviceWorkers: 'block', locale: 'en-US',
  });
  try {
    page.setDefaultTimeout(12_000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error') errors.push(message.text().split('\n')[0].slice(0, 160));
    });
    const attempts = await interceptForm(page, errors);
    const response = await page.goto(new URL(lang === 'en' ? '/' : '/' + lang, origin).href);
    assert.equal(response.status(), 200);
    assert.equal(await page.locator('html').getAttribute('lang'), lang);
    await page.evaluate(() => document.fonts.ready);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Horizontal overflow');
    await page.locator('#hero img').first().waitFor();
    assert.equal(await page.locator('#hero .hero-mesh canvas').count(), 0, 'Animation with reduced motion');
    const count = await checkImages(page.locator('img:visible'));
    await page.evaluate(() => {
      document.querySelectorAll('[data-event-rail]').forEach(rail => rail.scrollTo(0, 0));
      window.scrollTo(0, 0);
    });
    if (screenshots) await page.screenshot({ path: join(screenshots, lang + '-' + width + '.png'), fullPage: true });
    const copy = copyReview();
    await copy.capture(page);
    const guilds = await page.locator('#guilds').count();
    if (guilds) await checkHeader(page, lang);
    await checkNavigation(page, guilds);
    await checkForms(page, attempts, copy);
    const report = copy.report();
    if (screenshots) await writeFile(join(screenshots, lang + '-' + width + '-copy.json'), JSON.stringify(report, null, 2));
    console.log(`${lang} ${width}px copy review: ${report.strings.length} distinct strings, ${report.punctuation.length} punctuation flags.`);
    if (report.punctuation.length) {
      console.warn(report.punctuation);
      process.exitCode = 2;
    }
    await checkTheme(page);
    if (guilds) await checkGuilds(page);
    if (screenshots) {
      await page.mouse.move(1, 1);
      await page.evaluate(() => {
        document.querySelectorAll('[data-event-rail]').forEach(rail => rail.scrollTo(0, 0));
        window.scrollTo(0, 0);
      });
      await page.waitForFunction(() => window.scrollY === 0);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      await page.screenshot({ path: join(screenshots, lang + '-' + width + '-dark.png'), fullPage: true });
    }
    const nextLang = { en: 'es', es: 'pt', pt: 'en' }[lang];
    await page.locator('header details:has(a[hreflang], a span[lang]) summary').click();
    await page.locator(`header a:has(span[lang="${nextLang}"])`).click();
    await page.locator(`html[lang="${nextLang}"]`).waitFor();
    await page.locator('html.dark').waitFor();
    assert.deepEqual(errors, []);
    console.log(`${lang} ${width}px passed: ${count} initial images, navigation, dark mode, form validation and mocked error/retry${guilds ? ', workshops, socials, chart and both event panels' : ''}.`);
  } finally {
    await page.close();
  }
}

if (screenshots) await mkdir(screenshots, { recursive: true });
const browser = await chromium.launch();
try {
  const cases = process.env.PORTFOLIO_FULL
    ? ['en', 'es', 'pt'].flatMap(lang => [320, 360, 768, 1440].map(width => [lang, width]))
    : [['en', 360], ['es', 768], ['pt', 1440]];
  for (const [lang, width] of cases) {
    try {
      await checkPage(browser, lang, width);
    } catch (error) {
      console.error(`${lang} ${width}px failed`, error);
      process.exitCode = 1;
    }
  }
} finally {
  await browser.close();
}
