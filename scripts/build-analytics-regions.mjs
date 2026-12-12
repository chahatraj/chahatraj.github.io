import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const policy = JSON.parse(readFileSync(new URL('config/analytics-regions.json', root), 'utf8'));
const defaults = { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' };
const code = [
  "const setDefaultConsentState = require('setDefaultConsentState');",
  `setDefaultConsentState(${JSON.stringify(defaults)});`,
  "const getTimestampMillis = require('getTimestampMillis');"
];
const permanent = policy.groups.filter(group => !group.expiresBefore).flatMap(group => group.regions.map(region => region.code)).sort();
code.push(`setDefaultConsentState(${JSON.stringify({ analytics_storage: 'granted', region: permanent })});`);
for (const group of policy.groups.filter(group => group.expiresBefore)) {
  const expiry = Date.parse(group.expiresBefore);
  if (!Number.isFinite(expiry)) throw new Error(`Invalid expiry: ${group.id}`);
  code.push(`if (getTimestampMillis() < ${expiry}) {`);
  code.push(`  setDefaultConsentState(${JSON.stringify({ analytics_storage: 'granted', region: group.regions.map(region => region.code) })});`);
  code.push('}');
}
code.push('data.gtmOnSuccess();', '');
writeFileSync(new URL('config/gtm-regional-analytics.js', root), code.join('\n'));
const transitions = [...new Set(policy.groups.filter(group => group.expiresBefore).map(group => Date.parse(group.expiresBefore)))].sort((a, b) => a - b);
const clientPath = new URL('js/site-analytics.js', root);
writeFileSync(clientPath, readFileSync(clientPath, 'utf8').replace(/var regionalTransitions = \[[^\]]*\];/, `var regionalTransitions = ${JSON.stringify(transitions)};`));
const regions = policy.groups.flatMap(group => group.regions.map(region => ({...region, expiresBefore: group.expiresBefore}))).sort((a, b) => a.name.localeCompare(b.name));
if (new Set(regions.map(region => region.code)).size !== regions.length) throw new Error('Duplicate region');
const list = regions.map(region => `<li>${region.name}${region.expiresBefore ? ` (until ${new Date(region.expiresBefore).toLocaleDateString('en-US', {timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric'})} UTC)` : ''}</li>`).join('\n      ');
const pagePath = new URL('privacy.html', root);
const page = readFileSync(pagePath, 'utf8');
writeFileSync(pagePath, page.replace(/(<ul id="analytics-regions">)[\s\S]*?(<\/ul>)/, `$1\n      ${list}\n    $2`));
