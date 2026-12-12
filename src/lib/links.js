import { Linking } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { colors } from '../theme';

// Tickets and packages are sold by Nibiru; we only open their page, in an
// in-app browser so the user lands back here when they close it.
export async function openNibiru(url) {
  try {
    await WebBrowser.openBrowserAsync(url, {
      controlsColor: colors.pink,
      toolbarColor: colors.bg,
      dismissButtonStyle: 'close',
      presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
    });
  } catch {
    Linking.openURL(url);
  }
}
