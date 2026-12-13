export type ThemeId =
  | 'white'
  | 'dark'
  | 'dopamine-sunset'
  | 'dopamine-mint'
  | 'dopamine-berry'
  | 'dopamine-citrus'

export interface ThemeDefinition {
  id: ThemeId
  name: string
  category: 'clasico' | 'dopamina'
  description: string
  swatches: [string, string, string]
  isDark: boolean
}

export const APP_THEMES: readonly ThemeDefinition[] = [
  {
    id: 'white',
    name: 'Blanco Puro',
    category: 'clasico',
    description: 'Minimalismo limpio sobre base blanca.',
    swatches: ['#FFFFFF', '#F7F7F7', '#171717'],
    isDark: false
  },
  {
    id: 'dark',
    name: 'Modo Oscuro',
    category: 'clasico',
    description: 'Interfaz grafito de alto confort visual.',
    swatches: ['#0F1115', '#181B22', '#F4F4F5'],
    isDark: true
  },
  {
    id: 'dopamine-sunset',
    name: 'Sunset Pop',
    category: 'dopamina',
    description: 'Coral eléctrico, magenta y energía solar.',
    swatches: ['#FFF7F5', '#FF4D6D', '#7B2CBF'],
    isDark: false
  },
  {
    id: 'dopamine-mint',
    name: 'Menta Eléctrica',
    category: 'dopamina',
    description: 'Turquesa vibrante con acentos cian y lima.',
    swatches: ['#071917', '#00E5B0', '#B8FF2C'],
    isDark: true
  },
  {
    id: 'dopamine-berry',
    name: 'Berry Neo',
    category: 'dopamina',
    description: 'Uva luminosa, rosa chicle y lavanda viva.',
    swatches: ['#FCF5FF', '#D946EF', '#4F46E5'],
    isDark: false
  },
  {
    id: 'dopamine-citrus',
    name: 'Citrus Turbo',
    category: 'dopamina',
    description: 'Amarillo ácido, mandarina y contraste audaz.',
    swatches: ['#FFFCF0', '#FF7A00', '#16A34A'],
    isDark: false
  }
] as const

export const APP_THEME_MAP: Record<ThemeId, ThemeDefinition> = {
  white: APP_THEMES[0],
  dark: APP_THEMES[1],
  'dopamine-sunset': APP_THEMES[2],
  'dopamine-mint': APP_THEMES[3],
  'dopamine-berry': APP_THEMES[4],
  'dopamine-citrus': APP_THEMES[5]
}
