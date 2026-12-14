import assert from 'node:assert/strict';
import test from 'node:test';
import {
  HybridStorageBackend,
  type AsyncKvStore,
} from '@/src/persistence/HybridStorageBackend';
import { createMemoryStorage, type StorageBackend } from '@/src/persistence/StorageBackend';

function createFakeStore(): AsyncKvStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    async getAll() {
      return [...data.entries()].map(([key, value]) => ({ key, value }));
    },
    async put(key, value) {
      data.set(key, value);
    },
    async delete(key) {
      data.delete(key);
    },
  };
}

function createQuotaBackend(failKeyFragment: string): StorageBackend {
  const inner = createMemoryStorage();
  return {
    isPersistent: true,
    getItem: (k) => inner.getItem(k),
    setItem: (k, v) => {
      if (k.includes(failKeyFragment)) {
        throw new DOMException('QuotaExceededError', 'QuotaExceededError');
      }
      inner.setItem(k, v);
    },
    removeItem: (k) => inner.removeItem(k),
  };
}

async function flushWrites(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 10));
}

test('[overflow] kuota LocalStorage penuh: key besar dialihkan ke IndexedDB dan terbaca kembali', async () => {
  const ls = createQuotaBackend('responses');
  const store = createFakeStore();
  const hybrid = new HybridStorageBackend(ls, store);
  await hybrid.ready;

  hybrid.setItem('nihongo:responses', '[{"big":true}]');
  // Tidak throw meski LS menolak; terbaca dari cache overflow.
  assert.equal(hybrid.getItem('nihongo:responses'), '[{"big":true}]');
  assert.deepEqual(hybrid.getOverflowKeys(), ['nihongo:responses']);
  assert.equal(ls.getItem('nihongo:responses'), null);

  await flushWrites();
  assert.equal(store.data.get('nihongo:responses'), '[{"big":true}]');

  // Tulis berikutnya ke key yang sama tetap lewat overflow.
  hybrid.setItem('nihongo:responses', '[{"big":2}]');
  assert.equal(hybrid.getItem('nihongo:responses'), '[{"big":2}]');

  // Key kecil tetap di LocalStorage + mirror ke store.
  hybrid.setItem('nihongo:settings', '{"theme":"dark"}');
  assert.equal(ls.getItem('nihongo:settings'), '{"theme":"dark"}');
  await flushWrites();
  assert.equal(store.data.get('nihongo:settings'), '{"theme":"dark"}');
});

test('[overflow] tanpa IndexedDB, error kuota tetap diteruskan (mode LocalStorage-only)', async () => {
  const ls = createQuotaBackend('responses');
  const hybrid = new HybridStorageBackend(ls, null);
  await hybrid.ready;
  assert.throws(() => hybrid.setItem('nihongo:responses', 'x'));
  hybrid.setItem('nihongo:settings', '{"theme":"dark"}');
  assert.equal(hybrid.getItem('nihongo:settings'), '{"theme":"dark"}');
});

test('[overflow] removeItem membersihkan keduanya dan daftar overflow', async () => {
  const ls = createQuotaBackend('responses');
  const store = createFakeStore();
  const hybrid = new HybridStorageBackend(ls, store);
  await hybrid.ready;
  hybrid.setItem('nihongo:responses', 'data');
  hybrid.removeItem('nihongo:responses');
  assert.equal(hybrid.getItem('nihongo:responses'), null);
  assert.deepEqual(hybrid.getOverflowKeys(), []);
  await flushWrites();
  assert.equal(store.data.has('nihongo:responses'), false);
});

test('[overflow] boot kedua: key overflow dimuat dari IndexedDB saat hidrasi', async () => {
  const store = createFakeStore();
  store.data.set('nihongo:responses', '[{"boot":true}]');
  const ls = createQuotaBackend('responses');
  ls.setItem('nihongo:idb-overflow-keys', JSON.stringify(['nihongo:responses']));
  const hybrid = new HybridStorageBackend(ls, store);
  await hybrid.ready;
  assert.equal(hybrid.getItem('nihongo:responses'), '[{"boot":true}]');
});
