import { Linking, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import type { WebViewNavigation } from 'react-native-webview';

interface HtmlFrameProps {
  html: string;
  testID?: string;
  /** Extra bottom padding for screens that keep a composer below the frame. */
  style?: object;
  /**
   * A sales site's buttons must really work: 전화·카톡·예약 links open in the
   * phone's dialer or browser instead of being swallowed by the WebView.
   */
  openLinksExternally?: boolean;
}

/** Same-origin page the HTML is rendered from; everything else is a link out. */
function isInternal(url: string): boolean {
  return (
    url.startsWith('https://abi.local') ||
    url.startsWith('about:') ||
    url.startsWith('data:') ||
    url.startsWith('blob:')
  );
}

/**
 * Native renderer for generated documents and mini-apps. DOM storage is on so
 * a mini-app's localStorage values survive closing and reopening the app.
 */
export function HtmlFrame({ html, testID, style, openLinksExternally }: HtmlFrameProps) {
  return (
    <View style={[styles.wrap, style]}>
      <WebView
        testID={testID}
        originWhitelist={['*']}
        // A stable https base gives the page a real origin, so a mini-app's
        // localStorage survives closing and reopening it on Android.
        source={{ html, baseUrl: 'https://abi.local/' }}
        style={styles.web}
        javaScriptEnabled
        domStorageEnabled
        setSupportMultipleWindows={false}
        allowFileAccess={false}
        mixedContentMode="never"
        javaScriptCanOpenWindowsAutomatically={false}
        {...(openLinksExternally
          ? {
              onShouldStartLoadWithRequest: (request: WebViewNavigation) => {
                if (isInternal(request.url)) return true;
                void Linking.openURL(request.url).catch(() => undefined);
                return false;
              },
            }
          : {})}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#F4F2EE', overflow: 'hidden' },
  web: { flex: 1, backgroundColor: '#F4F2EE' },
});
