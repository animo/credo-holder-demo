# Credo holder demo

A minimal [Credo](https://github.com/openwallet-foundation/credo-ts) (0.7.5) holder that receives an SD-JWT VC from an OpenID4VCI credential offer, for example one created in [Paradym](https://paradym.id).

It's a single script (`holder.ts`). You paste a credential offer URI, and the holder:

1. resolves the offer and the issuer's metadata
2. exchanges the pre-authorized code for an access token
3. requests the credential, bound to a fresh key (`did:key` if the issuer supports it, otherwise a JWK)
4. stores the SD-JWT VC and prints its claims

## Requirements

- Node.js 20 or later (tested with Node 24)
- macOS, Linux or Windows on a platform supported by [`@openwallet-foundation/askar-nodejs`](https://www.npmjs.com/package/@openwallet-foundation/askar-nodejs), which ships a native library

## Run it

```bash
npm install
npm run holder
```

Paste the offer URI (`openid-credential-offer://...`) when asked and press Enter.

You can also pass the URI as an argument. Use single quotes so the shell doesn't interpret `?`, `&` or `%`:

```bash
npx tsx holder.ts 'openid-credential-offer://?credential_offer_uri=...'
```

### Getting an offer from Paradym

Create an SD-JWT VC credential template in Paradym, then create an issuance offer for it. Copy the offer URI (the link behind the QR code) and paste it into the holder.

## Example output

```
Paste the credential offer URI: openid-credential-offer://?credential_offer_uri=...
Issuer: https://...
Offered: [ '...-sd-jwt-vc' ]
Binding key: ES256 (did:key)
Stored SD-JWT VC record: ...
Claims: {
  ...
}
```

## Limitations

- **In-memory wallet:** credentials are gone when the script exits.
- **Pre-authorized code flow only:** offers that require a transaction code (PIN) or the authorization code flow are not supported.
- **SD-JWT VC only:** other formats (such as mdoc) are not stored.
- **No presentation:** this demo only receives credentials. It doesn't respond to OpenID4VP requests.
