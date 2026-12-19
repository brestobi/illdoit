import { digest, getRandomValues, randomUUID, type CryptoDigestAlgorithm } from 'expo-crypto';
import { Platform } from 'react-native';

// Supabase uses Web Crypto to generate a verifier and hash its PKCE challenge.
if (Platform.OS !== 'web') {
  if (!globalThis.crypto) Object.assign(globalThis, { crypto: {} });
  const crypto = globalThis.crypto;
  if (!crypto.getRandomValues) Object.assign(crypto, { getRandomValues });
  if (!crypto.randomUUID) Object.assign(crypto, { randomUUID });
  if (!crypto.subtle) {
    Object.assign(crypto, {
      subtle: { digest: (algorithm: CryptoDigestAlgorithm, data: BufferSource) => digest(algorithm, data) },
    });
  }
}
