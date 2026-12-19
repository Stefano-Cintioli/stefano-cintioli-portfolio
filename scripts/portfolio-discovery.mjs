// node scripts/portfolio-discovery.mjs [portfolio-origin]
// Inspect the public, server-rendered portfolio without executing page scripts.
import assert from 'node:assert/strict';

const canonical = 'https://stefanocintioli.vercel.app';
const site = new URL(process.argv[2] || canonical);
const local = ['localhost', '127.0.0.1', '[::1]'].includes(site.hostname);
assert.ok(site.href === site.origin + '/' && (site.protocol === 'https:' || (local && site.protocol === 'http:')),
  'Provide a plain HTTPS origin or a local preview origin');

const routes = { en: '/', es: '/es', pt: '/pt' };
const languages = Object.keys(routes);
const publicUrl = locale => new URL(routes[locale], canonical).href;
const images = new Map();
const failures = [];
const manual = [];
const pages = {};

async function get(path, type, allowLocaleRedirect = false) {
  const url = new URL(path, site);
  assert.equal(url.origin, site.origin);
  const response = await fetch(url, {
    redirect: 'manual', signal: AbortSignal.timeout(15_000), headers: { 'Accept-Language': 'en' },
  });
  // next-intl strips the default /en prefix from the generated English share images.
  if (allowLocaleRedirect && [301, 302, 307, 308].includes(response.status)) {
    const destination = new URL(response.headers.get('location'), url);
    assert.ok(destination.origin === site.origin && url.pathname === '/en' + destination.pathname,
      'Unexpected image redirect');
    return get(destination, type);
  }
  if (response.status !== 200) throw new Error(`${url.pathname} returned HTTP ${response.status}`);
  assert.match(response.headers.get('content-type') ?? '', type, `${url.pathname} has an unexpected content type`);
  return response;
}

// Match quoted attributes emitted by Next's static HTML and sitemap serializers.
function tags(source, name) {
  return Array.from(source.matchAll(new RegExp('<' + name + '\\b([^>]*)>', 'gi')), match => {
    const attributes = [...match[1].matchAll(/([\w:-]+)="([^"]*)"/g)];
    return Object.fromEntries(attributes.map(([, key, value]) => [key.toLowerCase(), value.replaceAll('&amp;', '&')]));
  });
}

function checkAlternates(links, includeDefault) {
  const alternates = links.filter(link => link.rel === 'alternate' && link.hreflang);
  for (const lang of includeDefault ? [...languages, 'x-default'] : languages) {
    const matches = alternates.filter(link => link.hreflang === lang);
    const expected = publicUrl(lang === 'x-default' ? 'en' : lang);
    assert.ok(matches.length === 1 && new URL(matches[0].href).href === expected, `Invalid hreflang for ${lang}`);
  }
}

async function checkRobots() {
  const response = await get('/robots.txt', /^text\/plain/i);
  const rules = (await response.text()).replace(/#.*$/gm, '');
  assert.match(rules, /^user-agent:\s*\*\s*$/im, 'Missing default crawler policy');
  assert.match(rules, /^allow:\s*\/\s*$/im, 'Missing public crawl allowance');
  const sitemap = rules.match(/^sitemap:\s*(\S+)/im)?.[1];
  assert.equal(sitemap, canonical + '/sitemap.xml', 'Unexpected sitemap location');
  if (/^disallow:[ \t]*\S/im.test(rules) || (rules.match(/^user-agent:/gim) ?? []).length > 1) {
    manual.push('Review custom robots groups and exclusions for search and AI crawlers.');
  }
}

async function checkSitemap() {
  const response = await get('/sitemap.xml', /^(application|text)\/xml/i);
  const entries = [...(await response.text()).matchAll(/<url>([\s\S]*?)<\/url>/gi)];
  const locations = entries.map(([, entry]) => new URL(entry.match(/<loc>([^<]+)<\/loc>/i)?.[1]).href);
  assert.deepEqual(locations.sort(), languages.map(publicUrl).sort(), 'Sitemap locale URLs differ');
  for (const [, entry] of entries) checkAlternates(tags(entry, 'xhtml:link'), false);
}

function addImage(value, source) {
  const image = new URL(value);
  assert.ok([canonical, site.origin].includes(image.origin), `Unexpected origin in ${source}`);
  // Remap canonical paths to the target so a local test cannot pass by fetching production.
  assert.match(image.pathname, /^\/(?:(?:en|es|pt)\/)?(?:opengraph-image|twitter-image)(?:\/(?:en|es|pt))?$|^\/assets\/img\/[\w.-]+\.(?:jpg|png|webp)$/, source);
  const path = image.pathname + image.search;
  if (!images.has(path)) images.set(path, []);
  images.get(path).push(source);
}

async function checkPage(locale) {
  const route = routes[locale];
  const response = await get(route, /^text\/html/i);
  const html = await response.text();
  const head = html.split('</head>')[0];
  const links = tags(head, 'link');
  const meta = tags(head, 'meta');
  const value = key => meta.find(tag => (tag.name || tag.property) === key)?.content?.trim();
  const title = head.match(/<title>([^<]+)<\/title>/i)?.[1].trim();
  const robots = meta.filter(tag => /^(robots|googlebot|bingbot)$/i.test(tag.name)).map(tag => tag.content);
  robots.push(response.headers.get('x-robots-tag'));
  assert.doesNotMatch(robots.join(','), /\b(?:noindex|none|nofollow)\b/i, 'Restrictive indexing directive');
  assert.equal(tags(head, 'html')[0]?.lang, locale, 'HTML language mismatch');
  assert.ok(title?.includes('Stefano Cintioli') && value('description'), 'Missing name, title or description');
  const canonicals = links.filter(tag => tag.rel === 'canonical');
  assert.ok(canonicals.length === 1 && new URL(canonicals[0].href).href === publicUrl(locale), 'Incorrect canonical URL');
  checkAlternates(links, true);
  assert.equal(new URL(value('og:url')).href, publicUrl(locale), 'Open Graph URL mismatch');
  for (const key of ['og:title', 'og:description', 'og:type', 'og:image:alt', 'twitter:card', 'twitter:image:alt']) {
    assert.ok(value(key), `Missing ${key}`);
  }
  for (const key of ['og:image', 'twitter:image']) addImage(value(key), `${locale} ${key}`);

  const schemas = [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)]
    .map(([, json]) => JSON.parse(json));
  const person = schemas.find(item => item['@type'] === 'Person');
  const website = schemas.find(item => item['@type'] === 'WebSite');
  assert.ok(person?.name === 'Stefano Cintioli' && person.worksFor?.name === 'BNB Chain' && person.sameAs?.length,
    'Missing Person attribution, organization or profiles');
  assert.ok(website?.inLanguage === locale && person['@id'] && website.publisher?.['@id'] === person['@id'],
    'WebSite language or link to Person missing');
  for (const schema of [website, person]) {
    assert.ok(schema['@context'] === 'https://schema.org' && new URL(schema.url).href === publicUrl('en'),
      'Incorrect schema context or identity URL');
  }
  addImage(person.image, `${locale} Person.image`);

  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] ?? '';
  const text = main.replace(/<(script|style|template)\b[^>]*>[\s\S]*?<\/\1>/gi, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  assert.equal(tags(main, 'h1').length, 1, 'Expected one primary heading');
  assert.match(main, /<h1\b[^>]*>Stefano Cintioli<\/h1>/i, 'Missing visible author heading');
  assert.match(text, /BNB Chain/, 'Missing visible organization');
  const sources = new Set(tags(main, 'a').map(link => link.href)
    .filter(href => /^https:\/\/(?:x\.com\/\w+\/status\/\d+|www\.youtube\.com\/watch\?v=)/.test(href)));
  const years = [...new Set(text.match(/\b20\d{2}\b/g))];
  const work = /BNB (Guilds|Builder Sessions)/.test(text);
  const roleAttribution = /\b(I (?:lead|work|helped)|coordino|coordeno|estoy asumiendo|estou assumindo)\b/i.test(text);
  if (!years.length || !work || !roleAttribution || !sources.size) manual.push(`${route} — review dated work, role attribution and source links.`);
  pages[route] = { title, lang: locale, canonical: publicUrl(locale), years, work, roleAttribution, sourceLinks: sources.size };
}

async function inspect(label, check) {
  try {
    await check();
  } catch (error) {
    failures.push({ check: label, reason: error.message, code: error.cause?.code });
  }
}

await Promise.all([
  inspect('robots.txt', checkRobots),
  inspect('sitemap.xml', checkSitemap),
  ...languages.map(locale => inspect(routes[locale], () => checkPage(locale))),
]);
for (const [path, sources] of images) {
  await inspect(sources.join(', '), async () => {
    const response = await get(path, /^image\//i, true);
    assert.ok((await response.arrayBuffer()).byteLength > 0, 'Empty image');
  });
}
console.log(JSON.stringify({
  target: site.origin, status: failures.length ? 'failed' : manual.length ? 'attention' : 'pass',
  pages, metadataImagesChecked: images.size, failures, manual,
  limits: 'Static markup and public HTTP responses only. Rendering, factual accuracy, indexing, rankings and AI citations require separate evidence.',
}, null, 2));
if (failures.length) process.exitCode = 1;
