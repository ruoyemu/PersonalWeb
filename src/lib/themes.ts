export interface ThemeDefinition {
  id: 'gemini' | 'liuli';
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
      hero: '/images/themes/gemini/bili_poster-1796467376342.png',
      about: '/images/themes/gemini/bili_poster-1796470535507.png',
      connect: '/images/themes/gemini/bili_poster-1796467309286.png'
    }
  },
  {
    id: 'liuli',
    name: '琉璃色',
    themeColor: '#e6f2f9',
    images: {
      hero: '/images/themes/liuli/20250812_000453.jpg',
      about: '/images/themes/liuli/20250812_000637.jpg',
      connect: '/images/themes/liuli/illust_91108963_20250812_150856.jpg?v=2'
    }
  }
];

export const defaultTheme = 'gemini';
