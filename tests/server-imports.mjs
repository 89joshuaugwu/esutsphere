// Some serverless runtimes disable require(ESM). Catch module-load failures
// before a handler can return a controlled error, without connecting to Firebase.
import assert from 'node:assert/strict';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { getMessaging } from 'firebase-admin/messaging';
import { createTransport } from 'nodemailer';

for (const service of [getAuth, getFirestore, getStorage, getMessaging, createTransport]) {
  assert.equal(typeof service, 'function');
}
console.log('Account, database, storage, messaging and mail modules loaded.');
