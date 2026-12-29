// Builds the installable app. Pass --debug for a debuggable build.
import { spawnSync } from 'node:child_process'
import { existsSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { androidHome, javaHome } from './android-env.mjs'

const root = resolve(import.meta.dirname, '../..')
const type = process.argv.includes('--debug') ? 'debug' : 'release'
const env = { ...process.env, JAVA_HOME: javaHome, ANDROID_HOME: androidHome }

function run(command, args, cwd = root) {
  const { status, error } = spawnSync(command, args, { cwd, env, stdio: 'inherit' })
  if (error) throw error
  if (status !== 0) process.exit(status ?? 1)
}

if (!existsSync(join(root, 'public/food.db'))) {
  console.error('public/food.db is missing. Run `npm run fetch-data` once, then `npm run import`.')
  process.exit(1)
}
if (type === 'release') run(process.execPath, ['scripts/android/keystore.mjs'])
run('npm', ['run', 'build'])
run('npx', ['cap', 'sync', 'android'])
// Android refuses to install a lower version code over a higher one, so it follows the clock.
const now = new Date()
const versionCode = Math.floor(now.getTime() / 60_000)
const versionName = now.toISOString().slice(0, 10).replaceAll('-', '.')
run(
  './gradlew',
  [type === 'debug' ? 'assembleDebug' : 'assembleRelease', `-PversionCode=${versionCode}`, `-PversionName=${versionName}`],
  join(root, 'android'),
)

const apk = join(root, `android/app/build/outputs/apk/${type}/app-${type}.apk`)
console.log(`\n${apk} (${Math.round(statSync(apk).size / 1e6)} MB)`)
