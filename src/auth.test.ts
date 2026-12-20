import { expect, test } from 'vitest';
import { authError, cleanAuthUrl, redirectUrl, userLabel } from './auth';

test('after a sign-in redirect the auth params leave the URL, the app route stays', () => {
  expect(cleanAuthUrl('https://yrll.app/?code=abc#/p/1')).toBe('https://yrll.app/#/p/1');
  expect(cleanAuthUrl('https://yrll.app/?error=access_denied&error_description=No&x=1')).toBe('https://yrll.app/?x=1');
  expect(cleanAuthUrl('https://yrll.app/#/')).toBeNull(); // nothing to clean
});

test('a failed sign-in redirect is reported in plain words', () => {
  expect(authError('https://yrll.app/?error=access_denied&error_description=Email+link+is+invalid+or+has+expired')).toBe('Email link is invalid or has expired');
  expect(authError('https://yrll.app/?code=abc')).toBeNull();
});

test('sign-in comes back to the page it started on, without route or query', () => {
  expect(redirectUrl('https://yrll.fau-qa.com/?code=1#/p/9')).toBe('https://yrll.fau-qa.com/');
  expect(redirectUrl('http://127.0.0.1:5179/sub/#/')).toBe('http://127.0.0.1:5179/sub/');
});

test('the account chip shows a name, else the email, and one initial', () => {
  expect(userLabel({ email: 'budi@mail.com', user_metadata: { full_name: 'Budi Santoso' } })).toEqual({ name: 'Budi Santoso', initial: 'B' });
  expect(userLabel({ email: 'sari@mail.com', user_metadata: {} })).toEqual({ name: 'sari@mail.com', initial: 'S' });
  expect(userLabel({ user_metadata: {} })).toEqual({ name: 'Akun', initial: '?' });
});
