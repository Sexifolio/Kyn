// Akwè end-to-end encryption, shared by Akwè Ché and Akwè Biz (one key per account).
//
// - A random 256-bit data key encrypts the cloud copy (AES-GCM) before it leaves the device.
// - The data key is stored in the account profile only in wrapped form: once with the user's
//   secret phrase (PBKDF2-SHA256, 600 000 rounds) and once with a random recovery key.
// - The phrase and the recovery key never leave the device. Without one of them, the cloud
//   copy cannot be read, by anyone with database access included.
// - Each device keeps the unwrapped data key next to its own local copy, which is readable
//   on that device anyway. Signing out removes both.
(function (root) {
  const cryptoApi = root.crypto || globalThis.crypto;
  const subtle = cryptoApi.subtle;
  const enc = new TextEncoder(),
    dec = new TextDecoder();
  const ITER = 600000,
    REC_ITER = 200000,
    MIN_PHRASE = 10;

  function b64(buf) {
    const bytes = new Uint8Array(buf);
    let s = '';
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(s);
  }
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const random = (n) => cryptoApi.getRandomValues(new Uint8Array(n));

  async function kekFrom(secret, salt, iterations) {
    const base = await subtle.importKey('raw', enc.encode(secret), 'PBKDF2', false, ['deriveKey']);
    return subtle.deriveKey(
      { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
      base,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt'],
    );
  }
  async function seal(key, bytes) {
    const iv = random(12);
    const ct = await subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes);
    return { iv: b64(iv), ct: b64(ct) };
  }
  async function open(key, box) {
    return new Uint8Array(await subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, key, unb64(box.ct)));
  }
  const dataKey = (raw) => subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
  const normPhrase = (s) => String(s || '').normalize('NFKC').trim();

  // Recovery key: 160 random bits, shown as 8 groups of 4 letters/digits (Base32, no 0/1/8/9 lookalikes).
  const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  function newRecovery() {
    const bytes = random(20);
    let bits = '',
      out = '';
    for (const b of bytes) bits += b.toString(2).padStart(8, '0');
    for (let i = 0; i < bits.length; i += 5) out += B32[parseInt(bits.slice(i, i + 5), 2)];
    return out.match(/.{4}/g).join('-');
  }
  // Typed 0/1/8 for O/I/B are accepted: those digits are not in the alphabet.
  const normRecovery = (s) =>
    String(s || '').toUpperCase().replace(/0/g, 'O').replace(/1/g, 'I').replace(/8/g, 'B').replace(/[^A-Z2-7]/g, '');

  async function wrapWith(raw, phrase, recovery, salt, base = {}) {
    const out = { ...base, v: 1, salt: b64(salt), iter: ITER, rIter: REC_ITER, at: new Date().toISOString() };
    if (phrase != null) out.pass = await seal(await kekFrom(normPhrase(phrase), salt, ITER), raw);
    if (recovery != null) out.rec = await seal(await kekFrom(normRecovery(recovery), salt, REC_ITER), raw);
    return out;
  }
  // New account key. Returns the profile entry, the raw key and the recovery key to show once.
  async function create(phrase) {
    if (normPhrase(phrase).length < MIN_PHRASE) throw Error('phrase-too-short');
    const raw = random(32),
      salt = random(16),
      recovery = newRecovery();
    return { meta: await wrapWith(raw, phrase, recovery, salt), raw, recovery };
  }
  // Unwraps the key with the phrase or the recovery key. Throws 'wrong-secret'.
  async function unlock(meta, secret, isRecovery) {
    if (!meta || !meta.pass) throw Error('no-keys');
    const salt = unb64(meta.salt);
    try {
      return isRecovery
        ? await open(await kekFrom(normRecovery(secret), salt, meta.rIter || REC_ITER), meta.rec)
        : await open(await kekFrom(normPhrase(secret), salt, meta.iter || ITER), meta.pass);
    } catch {
      throw Error('wrong-secret');
    }
  }
  // New phrase for the same data key: the recovery key keeps working.
  async function changePhrase(meta, raw, phrase) {
    if (normPhrase(phrase).length < MIN_PHRASE) throw Error('phrase-too-short');
    const salt = unb64(meta.salt);
    return { ...meta, pass: await seal(await kekFrom(normPhrase(phrase), salt, meta.iter || ITER), raw), at: new Date().toISOString() };
  }
  // New recovery key: the old one stops working, the phrase keeps working.
  async function changeRecovery(meta, raw) {
    const recovery = newRecovery(),
      salt = unb64(meta.salt);
    const rec = await seal(await kekFrom(normRecovery(recovery), salt, meta.rIter || REC_ITER), raw);
    return { meta: { ...meta, rec, at: new Date().toISOString() }, recovery };
  }

  // Cloud payload
  const isSealed = (data) => !!data && data.akwe_e2ee === 1 && typeof data.ct === 'string';
  async function encryptData(raw, obj) {
    return { akwe_e2ee: 1, ...(await seal(await dataKey(raw), enc.encode(JSON.stringify(obj)))) };
  }
  async function decryptData(raw, data) {
    try {
      return JSON.parse(dec.decode(await open(await dataKey(raw), data)));
    } catch {
      throw Error('locked');
    }
  }

  // Account state (Supabase user metadata) and this device's copy of the key
  const keys = (user) => (user && user.user_metadata && user.user_metadata.akwe_e2ee) || null;
  const enabled = (user) => !!(keys(user) && keys(user).pass && !keys(user).off);
  const paused = (user) => !!(user && user.user_metadata && user.user_metadata.akwe_sync_paused);
  const cacheKey = (uid) => 'akwe-e2ee-key.' + uid;
  function remember(uid, raw) {
    try {
      localStorage.setItem(cacheKey(uid), b64(raw));
    } catch {
      /* storage full: the phrase will be asked again */
    }
  }
  function cached(uid) {
    try {
      const s = localStorage.getItem(cacheKey(uid));
      return s ? unb64(s) : null;
    } catch {
      return null;
    }
  }
  function forget(uid) {
    try {
      localStorage.removeItem(cacheKey(uid));
    } catch {
      /* ignore */
    }
  }

  root.AkweCrypto = {
    MIN_PHRASE,
    create,
    unlock,
    changePhrase,
    changeRecovery,
    isSealed,
    encryptData,
    decryptData,
    keys,
    enabled,
    paused,
    remember,
    cached,
    forget,
  };
})(typeof window !== 'undefined' ? window : globalThis);
