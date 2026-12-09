const { sign } = require('node:crypto');
const { existsSync, readFileSync, writeFileSync } = require('node:fs');
const posts = require('../src/_data/posts.js');
const site = require('../src/_data/site.js');

const property = process.env.GA4_PROPERTY_ID;
const credentials = process.env.GA4_SERVICE_ACCOUNT_JSON;
const tokenUrl = 'https://oauth2.googleapis.com/token';

async function post(url, options) {
  const response = await fetch(url, { method: 'POST', signal: AbortSignal.timeout(30000), ...options });
  if (!response.ok) throw new Error(new URL(url).hostname + ' returned HTTP ' + response.status);
  return response.json();
}

async function accessToken() {
  const { client_email, private_key } = JSON.parse(credentials);
  const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    iss: client_email, aud: tokenUrl,
    scope: 'https://www.googleapis.com/auth/analytics.readonly',
    iat: now, exp: now + 3600
  };
  const unsigned = encode({ alg: 'RS256', typ: 'JWT' }) + '.' + encode(claims);
  const assertion = unsigned + '.' + sign('RSA-SHA256', Buffer.from(unsigned), private_key).toString('base64url');
  const result = await post(tokenUrl, {
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion })
  });
  return result.access_token;
}

async function rank(token, startDate, endDate) {
  const canonicalPaths = new Map(posts.map(article => [article.url.replace(/\/$/, ''), article.url]));
  const totals = new Map();
  const limit = 10000;
  const hostnames = [...new Set([new URL(site.base).hostname, 'thohoang-brainhub.github.io'])];
  for (let offset = 0; ; offset += limit) {
    const report = await post('https://analyticsdata.googleapis.com/v1beta/properties/' + property + ':runReport', {
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dateRanges: [{ startDate, endDate }],
        dimensions: [{ name: 'pagePath' }],
        metrics: [{ name: 'screenPageViews' }],
        dimensionFilter: { filter: { fieldName: 'hostName', inListFilter: {
          values: hostnames
        } } },
        orderBys: [{ dimension: { dimensionName: 'pagePath' } }],
        limit, offset
      })
    });
    for (const row of report.rows || []) {
      const path = row.dimensionValues[0].value.replace(/(?:\/index\.html|\/)$/, '');
      const url = canonicalPaths.get(path);
      const views = Number(row.metricValues[0].value);
      if (url && views > 0) totals.set(url, (totals.get(url) || 0) + views);
    }
    if (offset + limit >= report.rowCount || !report.rows?.length) break;
  }
  return [...totals].sort(([a, av], [b, bv]) => bv - av || a.localeCompare(b))
    .slice(0, 6).map(([url]) => url);
}

async function main() {
  if (!property && !credentials) {
    console.log('GA4 reporting is not configured.');
    return;
  }
  if (!/^\d+$/.test(property || '') || !credentials) {
    throw new Error('Configure both GA4_PROPERTY_ID and GA4_SERVICE_ACCOUNT_JSON.');
  }
  const token = await accessToken();
  let existing = { allTime: [], lastSevenDays: [] };
  if (existsSync('src/_data/articleViews.json')) {
    try { existing = JSON.parse(readFileSync('src/_data/articleViews.json', 'utf8')); } catch {}
  }
  const [allTime, lastSevenDays] = await Promise.all([
    rank(token, '2020-10-14', 'today'),
    rank(token, '7daysAgo', 'yesterday')
  ]);
  writeFileSync('src/_data/articleViews.json', JSON.stringify({
    allTime: allTime.length ? allTime : (existing.allTime || []),
    lastSevenDays: lastSevenDays.length ? lastSevenDays : (existing.lastSevenDays || [])
  }, null, 2));
}

main().catch(error => {
  console.error('Could not refresh GA4 rankings:', error.message);
  process.exitCode = 1;
});
