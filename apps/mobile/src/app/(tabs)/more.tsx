/**
 * Retired `/more` tab alias: redirects directly to the `/utility` sheet so saved links and
 * restored navigation state never render the pre-pocket More screen.
 */
import { Redirect } from 'expo-router';

export default function MoreRedirectScreen() {
  return <Redirect href="/utility" />;
}
