/**
 * Legacy `/search` tab alias: forwards directly to the live Explore root (`/`) while preserving
 * query parameters (`q`, `kind`, `era`, etc.).
 */
import { Redirect, useLocalSearchParams } from 'expo-router';

export default function SearchRedirectScreen() {
  const params = useLocalSearchParams();
  const hasParams = Object.keys(params).length > 0;
  return <Redirect href={hasParams ? { pathname: '/', params } : '/'} />;
}
