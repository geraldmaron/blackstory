import assert from 'node:assert/strict';
import test from 'node:test';
import { pinnedHttpsRequest } from './pinned-https.js';

test('pinnedHttpsRequest enforces https, exact hostname allowlist, and public DNS answers', async () => {
  await assert.rejects(
    pinnedHttpsRequest({
      url: 'http://www.nps.gov/subjects/nationalregister/upload/national-register-listed_20260522.xlsx',
      allowedHostnames: ['www.nps.gov'],
    }),
    /https_required/,
  );

  await assert.rejects(
    pinnedHttpsRequest({
      url: 'https://www.nps.gov.evil.example/data.json',
      allowedHostnames: ['www.nps.gov'],
    }),
    /domain_not_allowed/,
  );

  // Subdomain suffix bypass must be rejected by exact hostname matching.
  await assert.rejects(
    pinnedHttpsRequest({
      url: 'https://sub.www.nps.gov/data.json',
      allowedHostnames: ['www.nps.gov'],
    }),
    /domain_not_allowed/,
  );

  await assert.rejects(
    pinnedHttpsRequest({
      url: 'https://www.nps.gov/data.json',
      allowedHostnames: ['www.nps.gov'],
      resolveHost: async () => [{ address: '127.0.0.1', family: 4 }],
    }),
    /safe-fetch DNS pinning/,
  );

  await assert.rejects(
    pinnedHttpsRequest({
      url: 'https://www.nps.gov:80/data.json',
      allowedHostnames: ['www.nps.gov'],
    }),
    /safe-fetch policy/,
  );

  await assert.rejects(
    pinnedHttpsRequest({
      url: 'https://www.nps.gov/data.json',
      allowedHostnames: ['www.nps.gov'],
      maxBytes: 0,
    }),
    /maxBytes/,
  );
});
