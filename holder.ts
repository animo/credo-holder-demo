// Minimal Credo 0.7.5 holder: receives an SD-JWT VC from a Paradym OpenID4VCI offer (pre-authorized code flow)
import { AskarModule } from '@credo-ts/askar'
import { Agent, ConsoleLogger, DidKey, type KeyDidCreateOptions, Kms, LogLevel } from '@credo-ts/core'
import { agentDependencies } from '@credo-ts/node'
import { OpenId4VcModule } from '@credo-ts/openid4vc'
import { NativeAskar } from '@openwallet-foundation/askar-nodejs'
import { createInterface } from 'node:readline/promises'

// Take the offer URI as an argument, or ask for it (avoids shell quoting of ?, & and %)
let offerUri = process.argv[2]
if (!offerUri) {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  offerUri = (await rl.question('Paste the credential offer URI: ')).trim()
  rl.close()
}
if (!offerUri) throw new Error('No offer URI given')

const agent = new Agent({
  config: { logger: new ConsoleLogger(LogLevel.Warn) },
  dependencies: agentDependencies,
  modules: {
    askar: new AskarModule({
      askar: NativeAskar,
      store: { id: 'robot-wallet', key: 'robot-wallet', database: { type: 'sqlite', config: { inMemory: true } } },
    }),
    openid4vc: new OpenId4VcModule({}),
  },
})
await agent.initialize()

// 1. Resolve the offer and the issuer's metadata
const resolvedCredentialOffer = await agent.openid4vc.holder.resolveCredentialOffer(offerUri)
console.log('Issuer:', resolvedCredentialOffer.metadata.credentialIssuer.credential_issuer)
console.log('Offered:', Object.keys(resolvedCredentialOffer.offeredCredentialConfigurations))

// 2. Pre-authorized code -> access token
const tokenResponse = await agent.openid4vc.holder.requestToken({ resolvedCredentialOffer })

// 3. Request the credential, bound to a new key in the robot's wallet
const { credentials } = await agent.openid4vc.holder.requestCredentials({
  resolvedCredentialOffer,
  ...tokenResponse,
  credentialBindingResolver: async ({ supportedDidMethods, supportsAllDidMethods, proofTypes }) => {
    const algorithm = proofTypes.jwt?.supportedSignatureAlgorithms[0] ?? 'ES256'
    const key = await agent.kms.createKeyForSignatureAlgorithm({ algorithm })
    const publicJwk = Kms.PublicJwk.fromPublicJwk(key.publicJwk)
    console.log('Binding key:', algorithm, supportsAllDidMethods || supportedDidMethods?.includes('did:key') ? '(did:key)' : '(jwk)')

    if (supportsAllDidMethods || supportedDidMethods?.includes('did:key')) {
      await agent.dids.create<KeyDidCreateOptions>({ method: 'key', options: { keyId: key.keyId } })
      const didKey = new DidKey(publicJwk)
      return { method: 'did', didUrls: [`${didKey.did}#${didKey.publicJwk.fingerprint}`] }
    }
    return { method: 'jwk', keys: [publicJwk] }
  },
})

// 4. Store and show it
for (const { record } of credentials) {
  const stored = await agent.sdJwtVc.store({ record })
  const decoded = agent.sdJwtVc.fromCompact(stored.firstCredential.compact)
  console.log('Stored SD-JWT VC record:', stored.id)
  console.log('Claims:', JSON.stringify(decoded.prettyClaims, null, 2))
}

await agent.shutdown()
