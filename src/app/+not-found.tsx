import { Redirect } from 'expo-router';

/** An old or mistyped link opens the app normally instead of Expo's English error page. */
export default function UnknownLink() {
  return <Redirect href="/" />;
}
