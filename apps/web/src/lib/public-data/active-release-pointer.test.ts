import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createActiveReleasePointerMemo } from './active-release-pointer';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

test('concurrent cold and expired readers each share one authoritative fetch', async () => {
  let time = 0;
  let loads = 0;
  const first = deferred<string>();
  const second = deferred<string>();
  const get = createActiveReleasePointerMemo(
    () => (++loads === 1 ? first : second).promise,
    () => time,
  );
  const coldReaders = Promise.all(Array.from({ length: 32 }, () => get()));
  assert.equal(loads, 1);
  time = 1_000;
  first.resolve('first');
  assert.deepEqual(
    await coldReaders,
    Array.from({ length: 32 }, () => 'first'),
  );

  time = 29_999;
  assert.equal(await get(), 'first');
  assert.equal(loads, 1);

  time = 30_000;
  const freshReaders = Promise.all(Array.from({ length: 32 }, () => get()));
  assert.equal(loads, 2);
  second.resolve('second');
  assert.deepEqual(
    await freshReaders,
    Array.from({ length: 32 }, () => 'second'),
  );
});

test('one rejected refresh reaches all waiters without stale fallback and can recover', async () => {
  let time = 0;
  let loads = 0;
  const failed = deferred<string>();
  const error = new Error('database unavailable');
  const get = createActiveReleasePointerMemo(
    async () => {
      loads += 1;
      if (loads === 1) return 'old';
      if (loads === 2) return failed.promise;
      return 'new';
    },
    () => time,
  );
  assert.equal(await get(), 'old');
  time = 30_000;
  const outcomes = Promise.allSettled([get(), get()]);
  assert.equal(loads, 2);
  failed.reject(error);
  assert.deepEqual(await outcomes, [
    { status: 'rejected', reason: error },
    { status: 'rejected', reason: error },
  ]);
  assert.equal(await get(), 'new');
  assert.equal(loads, 3);
});

test('an absent pointer is shared for that fetch, but not cached', async () => {
  let loads = 0;
  const get = createActiveReleasePointerMemo(async () => (++loads === 1 ? undefined : 'found'));
  assert.deepEqual(await Promise.all([get(), get()]), [undefined, undefined]);
  assert.equal(loads, 1);
  assert.equal(await get(), 'found');
  assert.equal(loads, 2);
});

test('memo factories never share pointers or pending work', async () => {
  const first = deferred<string>();
  const getFirst = createActiveReleasePointerMemo(() => first.promise);
  const getSecond = createActiveReleasePointerMemo(async () => 'second');
  const pending = getFirst();
  assert.equal(await getSecond(), 'second');
  first.resolve('first');
  assert.equal(await pending, 'first');
  assert.equal(await getFirst(), 'first');
});

test('no caller gets a pointer from an overlong refresh', async () => {
  let time = 0;
  let loads = 0;
  const first = deferred<string>();
  const get = createActiveReleasePointerMemo(
    async () => {
      loads += 1;
      return loads === 1 ? first.promise : 'fresh';
    },
    () => time,
  );
  const started = get();
  time = 30_000;
  await assert.rejects(get(), /exceeded freshness window/);
  assert.equal(loads, 1);
  first.resolve('old');
  await assert.rejects(started, /exceeded freshness window/);
  assert.equal(await get(), 'fresh');
  assert.equal(loads, 2);
});

test('an optional pointer peek never starts or waits on a refresh and stops at expiry', async () => {
  let time = 0;
  let loads = 0;
  const inFlight = deferred<string>();
  const get = createActiveReleasePointerMemo(
    () => {
      loads += 1;
      return inFlight.promise;
    },
    () => time,
  );
  assert.equal(get.peek(), undefined);
  assert.equal(loads, 0);
  const pending = get();
  assert.equal(get.peek(), undefined);
  assert.equal(loads, 1);
  inFlight.resolve('release');
  assert.equal(await pending, 'release');
  assert.equal(get.peek(), 'release');
  time = 30_000;
  assert.equal(get.peek(), undefined);
  assert.equal(loads, 1);
});
