import z from '@deepseek-ai/schemastery';

// Self-contained for schema serialization. The browser never opens this URL.
export function normalizePageUrl(value) {
  if(typeof value!=='string' || value.length>2048 || !/^https?:\/\//i.test(value) ||
     /[\u0000-\u0020\u007f]/u.test(value)) throw new Error('Enter an HTTP or HTTPS URL.');
  const u=new URL(value);
  if(!u.hostname || u.username || u.password || !['http:','https:'].includes(u.protocol))
    throw new Error('Enter a website URL without embedded credentials.');
  return u.href;
}
export const Config=z.object({
  breakPageUrl:z.transform(z.string(),normalizePageUrl,true).volatile(),
});
