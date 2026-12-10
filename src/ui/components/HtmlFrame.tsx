import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

interface HtmlFrameProps {
  html: string;
  testID?: string;
  /** Extra bottom padding for screens that keep a composer below the frame. */
  style?: object;
}

/**
 * Native renderer for generated documents and mini-apps. DOM storage is on so
 * a mini-app's localStorage values survive closing and reopening the app.
 */
export function HtmlFrame({ html, testID, style }: HtmlFrameProps) {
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
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#F4F2EE', overflow: 'hidden' },
  web: { flex: 1, backgroundColor: '#F4F2EE' },
});
