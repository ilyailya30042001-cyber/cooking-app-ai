import { useColorScheme } from 'react-native';

const light = {
  background: '#F3F6F4',
  surface: '#FFFFFF',
  sunken: '#E6ECE8',
  text: '#17211C',
  muted: '#5C6B63',
  border: '#D5DED9',
  primary: '#1F6B45',
  onPrimary: '#FFFFFF',
  tint: '#DCEDE3',
  accent: '#C4391D',
};

const dark: typeof light = {
  background: '#101613',
  surface: '#1A221E',
  sunken: '#26302B',
  text: '#EDF3EF',
  muted: '#9DADA4',
  border: '#313D37',
  primary: '#6CC796',
  onPrimary: '#0C1A12',
  tint: '#1F3A2C',
  accent: '#FF8A6B',
};

export type Theme = typeof light;
export const useTheme = (): Theme => (useColorScheme() === 'dark' ? dark : light);
