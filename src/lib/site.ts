import siteData from '../../content/site.json';
import socialData from '../../content/social.json';
import musicData from '../../content/music.json';
import appsData from '../../content/apps.json';

export const site = siteData;
export const social = socialData;
export const music = musicData;
export const apps = appsData;

export interface NavItem {
  id: string;
  label: string;
  href: string;
}

export const nav: NavItem[] = [
  { id: 'about', label: '关于', href: '/#about' },
  { id: 'timeline', label: '历程', href: '/#timeline' },
  { id: 'music', label: '音乐', href: '/#music' },
  { id: 'articles', label: '文章', href: '/#articles' },
  { id: 'apps', label: '应用', href: '/#apps' },
  { id: 'connect', label: '联系', href: '/#connect' }
];
