export interface ThemeDefinition {
  id: 'gemini' | 'iroha';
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
      about: '/images/themes/gemini/bili_poster-1796467333674.jpg',
      connect: '/images/themes/gemini/bili_poster-1796467376342.png'
    }
  },
  {
    id: 'iroha',
    name: '酒寄彩葉',
    themeColor: '#edf5f4',
    images: {
      hero: '/images/themes/iroha/hero.svg',
      about: '/images/themes/iroha/about.svg',
      connect: '/images/themes/iroha/connect.svg'
    }
  }
];

export const defaultTheme = 'gemini';
