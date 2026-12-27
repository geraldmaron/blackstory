/**
 * Legacy `/archive` tab alias: redirects directly to the live Explore root (`/`).
 */
import { Redirect } from 'expo-router';

export default function ArchiveRedirectScreen() {
  return <Redirect href="/" />;
}
