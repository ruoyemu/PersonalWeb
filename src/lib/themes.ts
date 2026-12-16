export type ThemeId = 'gemini' | 'anime';

interface ThemeDefinition {
  id: ThemeId;
  name: string;
  themeColor: string;
  images: {
    hero: string;
    about: string;
    connect: string;
  };
}

export const THEME_STORAGE_KEY = 'blog-theme';
export const defaultTheme: ThemeId = 'anime';

export const themes: ThemeDefinition[] = [
  {
    id: 'gemini',
    name: 'Gemini',
    themeColor: '#f0f4f9',
    images: {
      hero: '/images/themes/gemini/hero.webp?v=2',
      about: '/images/themes/gemini/about.webp',
      connect: '/images/themes/gemini/connect.webp'
    }
  },
  {
    id: 'anime',
    name: '二次元',
    themeColor: '#fdf5f9',
    images: {
      hero: '/images/themes/anime/hero.webp',
      about: '/images/themes/anime/about.webp',
      connect: '/images/themes/anime/connect.webp'
    }
  }
];

export const THEME_COLORS: Record<ThemeId, string> = {
  gemini: themes[0].themeColor,
  anime: themes[1].themeColor
};
