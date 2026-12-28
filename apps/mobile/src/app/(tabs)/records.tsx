/**
 * Legacy `/records` tab alias: forwards directly to the live Explore root (`/`).
 */
import { Redirect } from 'expo-router';

export default function RecordsRedirectScreen() {
  return <Redirect href="/" />;
}
