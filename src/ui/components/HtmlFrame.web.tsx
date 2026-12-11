import { createElement } from 'react';

interface HtmlFrameProps {
  html: string;
  testID?: string;
  style?: object;
  openLinksExternally?: boolean;
}

/**
 * Web preview fallback. react-native-webview is native-only, so the browser
 * build renders the same standalone HTML in a sandboxed iframe. `allow-same-
 * origin` is required for the mini-app localStorage; the HTML is produced by
 * our own template library, never pasted from outside.
 */
export function HtmlFrame({ html, testID, style }: HtmlFrameProps) {
  return createElement('iframe', {
    srcDoc: html,
    title: testID ?? 'abi-html-frame',
    'data-testid': testID ?? 'abi-html-frame',
    sandbox: 'allow-scripts allow-same-origin allow-forms allow-modals',
    style: {
      border: '0',
      width: '100%',
      height: '100%',
      background: '#F4F2EE',
      display: 'block',
      ...(style as Record<string, unknown> | undefined),
    },
  });
}
