const cheerio = require('cheerio');

// ─── HTML parser — used by Puppeteer path and unit tests ─────────────────────

function parseGoogleResults(html) {
  const $ = cheerio.load(html);
  const results = [];

  $('#search .g, #rso .g').each((_i, el) => {
    if ($(el).parents('.g').length > 0) return;

    const anchor = $(el)
      .find('a[href^="http"]')
      .filter((_i, a) => $(a).closest('.g').is(el))
      .first();
    const url = anchor.attr('href');
    const title = $(el).find('h3').first().text().trim();
    const snippet =
      $(el).find('.VwiC3b').first().text().trim() ||
      $(el).find('[data-sncf]').first().text().trim() ||
      $(el).find('span.st').first().text().trim();

    if (title && url) results.push({ title, url, snippet: snippet || '' });
  });

  return results;
}

// ─── Google Custom Search JSON API parser ────────────────────────────────────

function parseApiResponse(data) {
  if (!data || !Array.isArray(data.items)) return [];
  return data.items
    .map(item => ({ title: item.title || '', url: item.link || '', snippet: item.snippet || '' }))
    .filter(r => r.title && r.url);
}

// ─── Serper.dev parser ───────────────────────────────────────────────────────

function parseSerperResponse(data) {
  if (!data || !Array.isArray(data.organic)) return [];
  return data.organic
    .map(item => ({ title: item.title || '', url: item.link || '', snippet: item.snippet || '' }))
    .filter(r => r.title && r.url);
}

// ─── Fetch methods ────────────────────────────────────────────────────────────

async function fetchViaSerper(query) {
  const res = await fetch('https://google.serper.dev/search', {
    method: 'POST',
    headers: {
      'X-API-KEY': process.env.SERPER_API_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ q: query, num: 10, gl: 'cz', hl: 'cs' }),
    signal: AbortSignal.timeout(15000),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`Serper error ${res.status}: ${data.message || JSON.stringify(data)}`);
  return parseSerperResponse(data);
}

async function fetchViaGoogleApi(query) {
  const url =
    'https://www.googleapis.com/customsearch/v1?' +
    new URLSearchParams({ key: process.env.GOOGLE_API_KEY, cx: process.env.GOOGLE_CX, q: query, num: 10 });
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  const data = await res.json();
  if (data.error) throw new Error(`Google API error ${data.error.code}: ${data.error.message}`);
  return parseApiResponse(data);
}

async function fetchViaPuppeteer(query) {
  const puppeteer = require('puppeteer-extra');
  const StealthPlugin = require('puppeteer-extra-plugin-stealth');
  puppeteer.use(StealthPlugin());

  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
    executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
  });

  try {
    const page = await browser.newPage();
    await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36');
    await page.setViewport({ width: 1280, height: 800 });

    await page.goto('https://www.google.com', { waitUntil: 'domcontentloaded', timeout: 30000 });

    // Accept EU consent dialog
    try {
      await page.waitForSelector('button[aria-label*="cept"], form[action*="consent"] button', { timeout: 3000 });
      await page.click('button[aria-label*="cept"], form[action*="consent"] button');
      await page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 5000 }).catch(() => {});
    } catch { /* no dialog */ }

    await page.waitForSelector('textarea[name="q"], input[name="q"]', { timeout: 8000 });
    await page.click('textarea[name="q"], input[name="q"]');
    await page.type('textarea[name="q"], input[name="q"]', query, { delay: 80 });
    await page.keyboard.press('Enter');

    if (page.url().includes('/sorry')) throw new Error('Google blocked the request. Configure SERPER_API_KEY in .env');

    await page.waitForSelector('#search h3, #rso h3', { timeout: 20000 });
    return parseGoogleResults(await page.content());
  } finally {
    await browser.close();
  }
}

// ─── Public API ───────────────────────────────────────────────────────────────

async function scrapeGoogle(query) {
  if (process.env.SERPER_API_KEY) return fetchViaSerper(query);
  if (process.env.GOOGLE_API_KEY && process.env.GOOGLE_CX) return fetchViaGoogleApi(query);
  return fetchViaPuppeteer(query);
}

module.exports = { scrapeGoogle, parseGoogleResults, parseApiResponse, parseSerperResponse };
