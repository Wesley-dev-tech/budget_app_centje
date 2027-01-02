import { Service, signal } from '@angular/core';
import { DEMO } from '../platform/platform';
import { APP_NAME } from './brand';
import { fromBase64, randomBytes, toBase64 } from './secret';

// Face ID: een passkey op dit toestel. De iPhone toont daarvoor zijn eigen venster, de app krijgt nooit een gezicht te zien.
@Service()
export class FaceId {
  available = signal(false);

  async check() {
    try {
      this.available.set(!DEMO && !!window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
    } catch {
      this.available.set(false);
    }
  }

  // Maakt de passkey en geeft haar id terug
  async register(name: string): Promise<string> {
    const credential = await navigator.credentials.create({
      publicKey: {
        challenge: randomBytes(32),
        rp: { name: APP_NAME },
        user: { id: randomBytes(16), name: name, displayName: name },
        timeout: 60000,
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'preferred', userVerification: 'required' },
      },
    });
    return toBase64((credential as PublicKeyCredential).rawId);
  }

  // Gooit een fout als het gezicht niet herkend is
  async verify(id: string) {
    const challenge = randomBytes(32);
    const credential = await navigator.credentials.get({
      publicKey: {
        challenge: challenge, userVerification: 'required', timeout: 60000,
        allowCredentials: [{ type: 'public-key', id: fromBase64(id), transports: ['internal'] }],
      },
    });
    const response = (credential as PublicKeyCredential).response as AuthenticatorAssertionResponse;
    const returned = JSON.parse(new TextDecoder().decode(response.clientDataJSON)).challenge.replace(/-/g, '+').replace(/_/g, '/');
    // Met deze bit bevestigt de iPhone dat het gezicht herkend is
    const verified = new Uint8Array(response.authenticatorData)[32] & 4;
    if (returned !== toBase64(challenge).replace(/=+$/, '') || !verified) {
      throw new Error('Niet bevestigd');
    }
  }
}
