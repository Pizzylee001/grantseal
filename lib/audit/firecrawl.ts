import Firecrawl from '@mendable/firecrawl-js';
import type { CrawledPage } from '@/lib/types';

const PRIVATE_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^169\.254\./,
  /^::1$/,
  /^0\.0\.0\.0$/,
];

export function validatePublicHttpUrl(raw: string): URL {
  const parsed = new URL(raw.trim());
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only http and https URLs are permitted.');
  }
  if (PRIVATE_HOST_PATTERNS.some((re) => re.test(parsed.hostname))) {
    throw new Error('Private network or localhost URLs cannot be audited.');
  }
  return parsed;
}

function stripHtmlToText(html: string): { title: string; text: string; links: string[] } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : '';

  const links: string[] = [];
  const hrefRegex = /href=["'](https?:\/\/[^"']+)["']/gi;
  let m: RegExpExecArray | null;
  while ((m = hrefRegex.exec(html)) !== null && links.length < 40) {
    links.push(m[1]);
  }

  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim();

  return { title, text, links };
}

async function fetchDirectFallback(url: string): Promise<CrawledPage> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': 'GrantSeal-Auditor/1.0 (+https://grantseal.app)',
      },
    });
    const html = await res.text();
    const { title, text, links } = stripHtmlToText(html);
    return {
      url,
      ok: res.ok,
      httpStatus: res.status,
      title: title || url,
      markdown: text.slice(0, 12000),
      links,
      crawlSource: 'direct_fallback',
      error: res.ok ? undefined : `HTTP ${res.status} returned by target URL`,
    };
  } catch (err) {
    return {
      url,
      ok: false,
      httpStatus: null,
      title: url,
      markdown: '',
      links: [],
      crawlSource: 'direct_fallback',
      error: err instanceof Error ? err.message : 'Unable to fetch target URL.',
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function crawlPublicUrl(rawUrl: string): Promise<CrawledPage> {
  const validated = validatePublicHttpUrl(rawUrl);
  const targetUrl = validated.toString();
  const apiKey = process.env.FIRECRAWL_API_KEY?.trim();

  if (!apiKey) {
    return fetchDirectFallback(targetUrl);
  }

  try {
    const firecrawl = new Firecrawl({ apiKey });
    const doc = await firecrawl.scrape(targetUrl, {
      formats: ['markdown', 'links'],
      onlyMainContent: true,
      timeout: 25000,
    });

    const statusCode =
      typeof doc.metadata?.statusCode === 'number' ? doc.metadata.statusCode : 200;
    const title =
      (typeof doc.metadata?.title === 'string' && doc.metadata.title) || targetUrl;
    const markdown = doc.markdown ?? '';
    const links = Array.isArray(doc.links) ? doc.links.slice(0, 60) : [];

    return {
      url: targetUrl,
      ok: statusCode >= 200 && statusCode < 400 && markdown.trim().length > 0,
      httpStatus: statusCode,
      title,
      markdown: markdown.slice(0, 20000),
      links,
      crawlSource: 'firecrawl',
      error:
        statusCode >= 400
          ? `Firecrawl observed HTTP ${statusCode} on ${targetUrl}`
          : undefined,
    };
  } catch (err) {
    // Surface exact Firecrawl failure, then attempt direct read so the reviewer gets actionable context.
    const fallback = await fetchDirectFallback(targetUrl);
    if (fallback.ok) {
      return fallback;
    }
    return {
      url: targetUrl,
      ok: false,
      httpStatus: null,
      title: targetUrl,
      markdown: '',
      links: [],
      crawlSource: 'firecrawl',
      error:
        err instanceof Error
          ? `Firecrawl scrape failed: ${err.message}`
          : 'Firecrawl scrape failed.',
    };
  }
}
