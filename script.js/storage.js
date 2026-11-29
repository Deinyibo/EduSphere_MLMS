/**
 * EduSphere storage layer.
 * Wraps localStorage with try/catch fallback to in-memory storage.
 * Supports encryption at rest when a passphrase is provided.
 */

(function (global) {
  'use strict';

  const memStore = Object.create(null);
  let storageReady = false;

  try {
    const testKey = '__es_storage_test__';
    global.localStorage.setItem(testKey, '1');
    global.localStorage.removeItem(testKey);
    storageReady = true;
  } catch (e) {
    storageReady = false;
  }

  const storage = {
    isPersistent() { return storageReady; },

    _key(name) { return `edusphere_${name}`; },

    async get(name, passphrase) {
      let raw;
      try {
        raw = storageReady ? global.localStorage.getItem(this._key(name)) : memStore[name];
      } catch (e) {
        raw = memStore[name];
      }
      if (raw == null) return null;
      if (passphrase && typeof raw === 'string' && raw.includes(':')) {
        try {
          const decrypted = await global.ESecurity.decrypt(passphrase, raw);
          return JSON.parse(decrypted);
        } catch (e) {
          return null;
        }
      }
      try {
        return JSON.parse(raw);
      } catch (e) {
        return raw;
      }
    },

    async set(name, value, passphrase) {
      let raw = JSON.stringify(value);
      if (passphrase) {
        raw = await global.ESecurity.encrypt(passphrase, raw);
      }
      try {
        if (storageReady) {
          global.localStorage.setItem(this._key(name), raw);
        } else {
          memStore[name] = raw;
        }
      } catch (e) {
        memStore[name] = raw;
      }
    },

    remove(name) {
      try {
        if (storageReady) global.localStorage.removeItem(this._key(name));
      } catch (e) { /* ignore */ }
      delete memStore[name];
    },

    async exportAll(passphrase) {
      const keys = storageReady ? Object.keys(global.localStorage).filter(k => k.startsWith('edusphere_')) : Object.keys(memStore);
      const data = Object.create(null);
      for (const key of keys) {
        const short = key.replace(/^edusphere_/, '');
        data[short] = await this.get(short, passphrase);
      }
      return data;
    },

    async importAll(data, passphrase) {
      for (const key of Object.keys(data)) {
        await this.set(key, data[key], passphrase);
      }
    },

    clear() {
      try {
        if (storageReady) {
          const keys = Object.keys(global.localStorage).filter(k => k.startsWith('edusphere_'));
          for (const k of keys) global.localStorage.removeItem(k);
        }
      } catch (e) { /* ignore */ }
      for (const k of Object.keys(memStore)) delete memStore[k];
    }
  };

  global.EStorage = storage;
})(window);
