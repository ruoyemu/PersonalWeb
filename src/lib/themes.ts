export interface ThemeDefinition {
  id: 'gemini' | 'anime';
  name: string;
  themeColor: string;
  images: {
    hero: string;
    about: string;
    connect: string;
  };
}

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

export const defaultTheme = 'anime';
