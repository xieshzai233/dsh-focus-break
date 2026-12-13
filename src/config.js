import { readFileSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';

export const DEFAULT_CONFIG = Object.freeze({
  enabled: true, url: 'https://www.douyin.com/', startDelayMs: 1800, approvalDelayMs: 200,
  focusOnCompletion: true,
  processNames: Object.freeze(['DeepSeek Harness','DeepSeek Harness Desktop',
    'deepseek-harness-desktop','DSH Desktop','dsh-desktop','DSH']),
});
function err(key) {
  throw new TypeError('Invalid config value: ' + key);
}
export function validateConfig(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) err('root');
  for (const key of Object.keys(input)) if (!Object.hasOwn(DEFAULT_CONFIG,key)) err(key);
  const c = {...DEFAULT_CONFIG, ...input};
  if (typeof c.enabled !== 'boolean') err('enabled');
  if (typeof c.focusOnCompletion !== 'boolean') err('focusOnCompletion');
  if (typeof c.url !== 'string' || c.url.length > 2048 || !/^https?:\/\//i.test(c.url)
      || /[\u0000-\u0020\u007f]/u.test(c.url)) err('url');
  let u;
  try { u = new URL(c.url); } catch { err('url'); }
  if (!u.hostname || u.username || u.password || !['http:','https:'].includes(u.protocol)) err('url');
  c.url = u.href;
  for (const [key,max] of [['startDelayMs',60000],['approvalDelayMs',3000]]) {
    if (!Number.isInteger(c[key]) || c[key]<0 || c[key]>max) err(key);
  }
  if (!Array.isArray(c.processNames) || c.processNames.length < 1 || c.processNames.length > 12 ||
      c.processNames.some(n=>typeof n!=='string' || !/^[a-z\d][a-z\d ._-]{0,63}$/i.test(n))) err('processNames');
  c.processNames = Object.freeze([...new Set(c.processNames.map(s=>s.trim().replace(/\.exe$/i,'')))]);
  return Object.freeze(c);
}

export function configPath(env=process.env) {
  const override = env.DSH_FOCUS_BREAK_CONFIG;
  if (override) {
    if (!isAbsolute(override)) throw new Error('DSH_FOCUS_BREAK_CONFIG must be absolute.');
    return override;
  }
  return env.LOCALAPPDATA ? join(env.LOCALAPPDATA,'DshFocusBreak','config.json') : null;
}

export function loadConfig(env=process.env) {
  const path=configPath(env);
  if (!path) return validateConfig();
  let data;
  try { data=readFileSync(path,'utf8'); }
  catch (e) { if(e.code==='ENOENT' && !env.DSH_FOCUS_BREAK_CONFIG) return validateConfig(); throw e; }
  return validateConfig(JSON.parse(data.replace(/^\ufeff/,'')));
}
