import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesContent = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');

test('firestore.rules enforces default-deny catch-all and rules_version 2', () => {
  assert.match(rulesContent, /rules_version\s*=\s*'2';/);
  assert.match(rulesContent, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
});

test('firestore.rules blocks unverified email spoofing on bootstrapped admin', () => {
  assert.match(rulesContent, /function isBootstrappedAdmin\(\)/);
  assert.match(rulesContent, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesContent, /request\.auth\.token\.email == 'souravbarua374@gmail\.com'/);
});

test('firestore.rules enforces PII isolation and avoids get/exists inside allow list', () => {
  // Users list check restricts to owner uid or bootstrapped admin without get/exists
  const usersMatch = rulesContent.match(/match \/users\/\{userId\}\s*\{[\s\S]*?\n\s*\}/);
  assert.ok(usersMatch);
  assert.match(usersMatch[0], /allow get: if isValidId\(userId\) && \(isOwner\(userId\) \|\| isAdmin\(\)\);/);
  assert.match(usersMatch[0], /allow list: if \(isSignedIn\(\) && resource\.data\.uid == request\.auth\.uid\) \|\| isBootstrappedAdmin\(\);/);
});

test('firestore.rules validates submission rates server-side and keeps payments append-only', () => {
  assert.match(rulesContent, /matchesConfiguredRate\(incoming\(\)\)/);
  assert.match(rulesContent, /match \/payments\/\{paymentId\}[\s\S]*allow update: if false;\s*allow delete: if false;/);
});
