import siteData from '../../content/site.json';
import socialData from '../../content/social.json';
import appsData from '../../content/apps.json';

export const site = siteData;
export const social = socialData;
export const apps = appsData;

interface NavItem {
  id: string;
  label: string;
  href: string;
}

export const nav: NavItem[] = [
  { id: 'about', label: '自述', href: '/#about' },
  { id: 'timeline', label: '足迹', href: '/#timeline' },
  { id: 'articles', label: '手记', href: '/#articles' },
  { id: 'apps', label: '奇物', href: '/#apps' },
  { id: 'connect', label: '传讯', href: '/#connect' }
];

export function isSafeAppHref(href: string): boolean {
  return /^(https?:\/\/|\/)/i.test(href.trim());
}

export function getLiveAppsCount(): number {
  return apps.items.filter((item) => isSafeAppHref(item.href || '')).length;
}
