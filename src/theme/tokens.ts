import type { TextStyle, ViewStyle } from 'react-native';

/**
 * Paleta oficial de 18 tokens de cor do Folio (papel de algodão, tinta mineral,
 * verde encadernação e modos de leitura Claro, Sépia e Escuro).
 */
export const colors = {
  bgCanvas: '#F7F8F5',
  bgSurface: '#FFFFFF',
  bgSubtle: '#EEF1EC',
  borderSubtle: '#DDE2DA',
  textPrimary: '#161B18',
  textSecondary: '#55605A',
  accentPrimary: '#1F4E43',
  accentOnPrimary: '#FFFFFF',
  accentTint: '#E3EFEA',
  accentBorder: '#B8D6CA',
  statusDanger: '#B42318',
  statusDangerTint: '#FEE4E2',
  readerSepiaBg: '#F3EAD8',
  readerSepiaChrome: '#E8DEC8',
  readerSepiaInk: '#3A2E21',
  readerDarkBg: '#141816',
  readerDarkChrome: '#1E2421',
  readerDarkInk: '#E4EAE6',
} as const;

/**
 * Escala base de espaçamentos em pixels (4, 8, 12, 16, 20, 24).
 */
export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

/**
 * Raios de borda do sistema visual.
 */
export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  pill: 999,
  screen: 28,
  sheetTop: 22,
} as const;

/**
 * Elevação suave para cards sobre o fundo papel (`#F7F8F5`).
 */
export const shadowCard: ViewStyle = {
  shadowColor: '#161B18',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.05,
  shadowRadius: 8,
  elevation: 2,
};

/**
 * Elevação mais destacada para bottom sheets e modais sobrepostos.
 */
export const shadowSheet: ViewStyle = {
  shadowColor: '#161B18',
  shadowOffset: { width: 0, height: -4 },
  shadowOpacity: 0.14,
  shadowRadius: 20,
  elevation: 10,
};

export const shadows = {
  card: shadowCard,
  sheet: shadowSheet,
} as const;

/**
 * Nomes exatos das fontes registradas em `useFolioFonts()`.
 * No Android, o peso deve vir exclusivamente no nome da fonte para evitar fallback.
 */
export const fontFamilies = {
  newsreaderRegular: 'Newsreader_400Regular',
  newsreaderMedium: 'Newsreader_500Medium',
  newsreaderSemiBold: 'Newsreader_600SemiBold',
  newsreaderBold: 'Newsreader_700Bold',
  newsreaderItalic: 'Newsreader_400Regular_Italic',
  jakartaRegular: 'PlusJakartaSans_400Regular',
  jakartaMedium: 'PlusJakartaSans_500Medium',
  jakartaSemiBold: 'PlusJakartaSans_600SemiBold',
  jakartaBold: 'PlusJakartaSans_700Bold',
  jakartaItalic: 'PlusJakartaSans_400Regular_Italic',
  monoRegular: 'JetBrainsMono_400Regular',
  monoMedium: 'JetBrainsMono_500Medium',
  monoBold: 'JetBrainsMono_700Bold',
} as const;

/**
 * Os 10 estilos tipográficos oficiais do Design System do Folio.
 */
export const typography = {
  displayBrand: {
    fontFamily: fontFamilies.newsreaderSemiBold,
    fontSize: 26,
    lineHeight: 32,
  },
  headingLg: {
    fontFamily: fontFamilies.newsreaderSemiBold,
    fontSize: 21,
    lineHeight: 27,
  },
  readerSerif: {
    fontFamily: fontFamilies.newsreaderRegular,
    fontSize: 15,
    lineHeight: 24,
  },
  headingMd: {
    fontFamily: fontFamilies.jakartaBold,
    fontSize: 16,
    lineHeight: 22,
  },
  headingSm: {
    fontFamily: fontFamilies.jakartaSemiBold,
    fontSize: 14,
    lineHeight: 20,
  },
  bodyMd: {
    fontFamily: fontFamilies.jakartaRegular,
    fontSize: 14,
    lineHeight: 20,
  },
  bodySm: {
    fontFamily: fontFamilies.jakartaRegular,
    fontSize: 12,
    lineHeight: 17,
  },
  labelMd: {
    fontFamily: fontFamilies.jakartaSemiBold,
    fontSize: 13,
    lineHeight: 18,
  },
  labelSm: {
    fontFamily: fontFamilies.jakartaSemiBold,
    fontSize: 12,
    lineHeight: 16,
  },
  codeMono: {
    fontFamily: fontFamilies.monoRegular,
    fontSize: 12,
    lineHeight: 18,
  },
} as const satisfies Record<string, TextStyle>;

export const theme = {
  colors,
  space,
  radius,
  shadows,
  shadowCard,
  shadowSheet,
  fontFamilies,
  typography,
} as const;

export type FolioTheme = typeof theme;
export type FolioColorToken = keyof typeof colors;
export type FolioTypographyToken = keyof typeof typography;
