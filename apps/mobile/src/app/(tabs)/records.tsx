/**
 * Legacy `/records` tab alias: redirects directly to the live Explore root (`/`) while preserving
 * query parameters.
 */
import { Redirect, useLocalSearchParams } from 'expo-router';

export default function RecordsRedirectScreen() {
  const params = useLocalSearchParams();
  const hasParams = Object.keys(params).length > 0;
  return <Redirect href={hasParams ? { pathname: '/', params } : '/'} />;
}
