/**
 * Legacy `/history` tab alias: forwards directly to the live Explore root (`/`).
 */
import { Redirect } from 'expo-router';

export default function HistoryRedirectScreen() {
  return <Redirect href="/" />;
}
