// node scripts/portfolio-links.mjs [portfolio-origin]
// Only GET public portfolio pages, known profiles, and official oEmbed metadata.
import assert from 'node:assert/strict';

const site = new URL(process.argv[2] || 'https://stefanocintioli.vercel.app');
const local = ['localhost', '127.0.0.1', '[::1]'].includes(site.hostname);
assert.ok(site.href === site.origin + '/' && (site.protocol === 'https:' || (local && site.protocol === 'http:')),
  'Provide a plain HTTPS origin or a local preview origin');
const email = 'mailto:stefano.cintioli@bnbchain.org';
const profiles = new Map([
  ['https://x.com/s_cintioli_', /s_cintioli_|Stefano Cintioli/i],
  ['https://x.com/BNBChainLatAm', /BNBChainLatAm|BNB Chain LatAm/i],
  ['https://linkedin.com/in/stefanocintioli', /Stefano Cintioli/i],
  ['https://www.instagram.com/stefano_cintioli_/', /stefano_cintioli_/i],
  ['https://t.me/StefanoCintioli', /@StefanoCintioli/i],
  ['https://github.com/Stefano-Cintioli', /Stefano-Cintioli/i],
]);
const video = /^https:\/\/www\.youtube\.com\/watch\?v=([\w-]{11})$/;
const post = /^https:\/\/x\.com\/\w+\/status\/(\d+)$/;
const get = url => fetch(url, {
  redirect: 'manual', signal: AbortSignal.timeout(12_000), headers: { 'Accept-Language': 'en' },
});

async function collect(route) {
  const response = await get(new URL(route, site));
  assert.equal(response.status, 200, `Cannot inspect ${route}`);
  const html = await response.text();
  const links = new Set();
  // Inspect prerendered anchors only, excluding metadata and serialized React state.
  for (const [, href] of html.matchAll(/<a\b[^>]*?\shref="([^"]+)"/gi)) {
    const url = new URL(href.replaceAll('&amp;', '&'), site);
    if (url.origin !== site.origin) links.add(url.href);
  }
  const addresses = [...links].filter(href => href.startsWith('mailto:'));
  assert.ok(addresses.length === 1 && addresses[0] === email, `Unexpected contact email on ${route}`);
  links.delete(email);
  return links;
}

async function inspect(href) {
  const videoId = href.match(video)?.[1];
  const postId = href.match(post)?.[1];
  const profile = profiles.get(href);
  if (!videoId && !postId && !profile) return { status: 'manual', reason: 'Unrecognized destination omitted' };
  let target = href;
  if (videoId) target = 'https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(href);
  if (postId) target = 'https://publish.x.com/oembed?url=' + encodeURIComponent(href);
  try {
    let response = await get(target);
    // The profile intentionally links to LinkedIn's bare domain. Allow only its canonical redirect.
    if (target === 'https://linkedin.com/in/stefanocintioli' && response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (/^https:\/\/www\.linkedin\.com\/in\/stefanocintioli\/?$/.test(location)) response = await get(location);
    }
    if (!response.ok) {
      const status = [404, 410].includes(response.status) ? 'broken' : 'manual';
      return { href, status, reason: `HTTP ${response.status}` };
    }
    if (profile) {
      const title = (await response.text()).match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? '';
      if (profile.test(title) && !/sign in|log in|challenge|not found|captcha/i.test(title)) {
        return { href, status: 'verified', via: 'profile title' };
      }
    } else {
      const data = await response.json();
      const matches = videoId
        ? data.title && data.thumbnail_url?.includes(`/${videoId}/`)
        : data.author_name && data.url?.endsWith(`/status/${postId}`);
      if (matches) return { href, status: 'verified', via: 'oEmbed' };
    }
    return { href, status: 'manual', reason: 'No matching public metadata' };
  } catch (error) {
    return { href, status: 'manual', reason: error.name };
  }
}

const routes = ['/', '/es', '/pt'];
const pages = await Promise.all(routes.map(collect));
const links = [...new Set(pages.flatMap(page => [...page]))];
const results = [];
for (let i = 0; i < links.length; i += 3) {
  results.push(...await Promise.all(links.slice(i, i + 3).map(inspect)));
}
const counts = { verified: 0, manual: 0, broken: 0 };
for (const [index, result] of results.entries()) {
  result.routes = routes.filter((_, i) => pages[i].has(links[index]));
  counts[result.status]++;
}
const status = counts.broken || counts.manual ? 'attention' : 'pass';
console.log(JSON.stringify({ status, counts, emailVerifiedOn: routes, results }, null, 2));
if (counts.broken) process.exitCode = 1;
