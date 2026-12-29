// Creates the personal signing key once. Android refuses updates signed with any other key, so back this folder up.
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { javaHome } from './android-env.mjs'

const dir = join(homedir(), '.config/nutri-android')
const store = join(dir, 'release.p12')
const credentials = join(dir, 'keystore.properties')

const present = [store, credentials].filter(existsSync)
if (present.length === 2) {
  console.log(`Signing key: ${store}`)
  process.exit(0)
}
if (present.length === 1) {
  console.error(`Found only ${present[0]}. Restore the other file from a backup; a new key could not update installed copies.`)
  process.exit(1)
}

mkdirSync(dir, { recursive: true, mode: 0o700 })
const password = randomBytes(24).toString('hex')
writeFileSync(credentials, `storeFile=${store}\nstorePassword=${password}\nkeyAlias=nutri\nkeyPassword=${password}\n`, {
  mode: 0o600,
  flag: 'wx',
})
const { status } = spawnSync(
  join(javaHome, 'bin/keytool'),
  [
    '-genkeypair', '-keystore', store, '-storetype', 'PKCS12', '-alias', 'nutri', '-dname', 'CN=Nutri',
    '-keyalg', 'RSA', '-keysize', '4096', '-validity', '18250',
    '-storepass:env', 'NUTRI_STORE_PASSWORD', '-keypass:env', 'NUTRI_STORE_PASSWORD',
  ],
  { stdio: 'inherit', env: { ...process.env, NUTRI_STORE_PASSWORD: password } },
)
if (status !== 0) {
  rmSync(credentials)
  process.exit(status ?? 1)
}
chmodSync(store, 0o600)
console.log(`Created signing key ${store}. Back up ${dir}.`)
