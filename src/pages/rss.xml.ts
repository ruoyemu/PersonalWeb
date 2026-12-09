import type { APIRoute } from 'astro';
import { getAllArticles } from '../lib/articles';
import { site } from '../lib/site';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export const GET: APIRoute = async ({ site: astroSite }) => {
  const origin = (astroSite?.toString() || 'https://majoelaina.top').replace(/\/$/, '');
  const articles = await getAllArticles();

  const itemsXml = articles
    .map((article) => {
      const link = `${origin}/articles/${encodeURIComponent(article.id)}`;
      const pubDate = article.data.date.toUTCString();
      return [
        '    <item>',
        `      <title>${escapeXml(article.data.title)}</title>`,
        `      <link>${escapeXml(link)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(link)}</guid>`,
        `      <pubDate>${pubDate}</pubDate>`,
        `      <category>${escapeXml(article.data.category)}</category>`,
        `      <description>${escapeXml(article.data.description)}</description>`,
        '    </item>'
      ].join('\n');
    })
    .join('\n');

  const lastBuildDate = (articles[0]?.data.date ?? new Date()).toUTCString();

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    `    <title>${escapeXml(site.title)}</title>`,
    `    <link>${escapeXml(origin)}/</link>`,
    `    <description>${escapeXml(site.description)}</description>`,
    '    <language>zh-CN</language>',
    `    <lastBuildDate>${lastBuildDate}</lastBuildDate>`,
    `    <atom:link href="${escapeXml(origin)}/rss.xml" rel="self" type="application/rss+xml" />`,
    itemsXml,
    '  </channel>',
    '</rss>'
  ].join('\n');

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8'
    }
  });
};
