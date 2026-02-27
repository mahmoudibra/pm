export const theme = {
  colors: {
    primary: {
      main: '#209dd7',
      light: '#4db3e3',
      dark: '#1a7eb0',
      contrastText: '#ffffff',
    },
    secondary: {
      main: '#753991',
      light: '#9561a8',
      dark: '#5d2d74',
      contrastText: '#ffffff',
    },
    accent: {
      main: '#ecad0a',
      light: '#f0bd38',
      dark: '#bd8a08',
      contrastText: '#032147',
    },
    text: {
      primary: '#032147',
      secondary: '#888888',
      disabled: '#c4c4c4',
    },
    background: {
      default: '#f7f8fb',
      paper: '#ffffff',
      elevated: '#ffffff',
    },
    surface: {
      main: '#f7f8fb',
      variant: '#ffffff',
    },
    divider: 'rgba(3, 33, 71, 0.08)',
    error: {
      main: '#d32f2f',
      light: '#ef5350',
      dark: '#c62828',
      contrastText: '#ffffff',
    },
    success: {
      main: '#2e7d32',
      light: '#4caf50',
      dark: '#1b5e20',
      contrastText: '#ffffff',
    },
  },
  spacing: (factor: number) => `${factor * 8}px`,
  shape: {
    borderRadius: {
      small: '8px',
      medium: '12px',
      large: '16px',
      xlarge: '24px',
      xxlarge: '32px',
      full: '9999px',
    },
  },
  elevation: {
    0: 'none',
    1: '0 2px 4px rgba(3, 33, 71, 0.06)',
    2: '0 4px 8px rgba(3, 33, 71, 0.08)',
    3: '0 8px 16px rgba(3, 33, 71, 0.1)',
    4: '0 12px 24px rgba(3, 33, 71, 0.12)',
    5: '0 18px 40px rgba(3, 33, 71, 0.14)',
  },
  typography: {
    fontFamily: {
      display: 'var(--font-display)',
      body: 'var(--font-body)',
    },
    fontSize: {
      xs: '0.75rem',
      sm: '0.875rem',
      base: '1rem',
      lg: '1.125rem',
      xl: '1.25rem',
      '2xl': '1.5rem',
      '3xl': '1.875rem',
      '4xl': '2.25rem',
    },
    fontWeight: {
      regular: 400,
      medium: 500,
      semibold: 600,
      bold: 700,
    },
  },
  transitions: {
    duration: {
      shortest: '150ms',
      shorter: '200ms',
      short: '250ms',
      standard: '300ms',
      complex: '375ms',
    },
    easing: {
      easeInOut: 'cubic-bezier(0.4, 0, 0.2, 1)',
      easeOut: 'cubic-bezier(0.0, 0, 0.2, 1)',
      easeIn: 'cubic-bezier(0.4, 0, 1, 1)',
      sharp: 'cubic-bezier(0.4, 0, 0.6, 1)',
    },
  },
} as const;

export type Theme = typeof theme;
