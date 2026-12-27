import { C } from '../theme';

// Places UI Kit colour theming (documented --gmp-mat-* CSS custom properties).
// Blue -> brand red. "Open" stays green and "Closed" stays red on purpose (they carry meaning).
export const kitTheme = {
  colorScheme: 'light',
  '--gmp-mat-color-surface': C.creamLight,
  '--gmp-mat-color-on-surface': C.ink,
  '--gmp-mat-color-on-surface-variant': C.brown,
  '--gmp-mat-color-primary': C.red,                       // links, review counts, icons
  '--gmp-mat-color-secondary-container': '#F6E3E3',       // the round "open in Maps" buttons
  '--gmp-mat-color-on-secondary-container': C.red,
  '--gmp-mat-color-info': C.red,                          // accessibility icon
  '--gmp-mat-color-outline-decorative': C.creamDeep,
  '--gmp-mat-color-neutral-container': C.cream,
};
