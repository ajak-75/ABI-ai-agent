import { Platform } from 'react-native';

/**
 * The browser draws a 2px focus ring around a focused input, which breaks the
 * hairline paper look. Native has no such ring, so this only applies on web.
 * The caret and the underline/border already show focus.
 */
export const noFocusRing: object = Platform.OS === 'web' ? { outlineStyle: 'none' } : {};
