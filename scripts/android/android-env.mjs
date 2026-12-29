import { existsSync } from 'node:fs'

const firstDir = (name, candidates) => {
  const found = candidates.find((dir) => dir && existsSync(dir))
  if (!found) throw new Error(`Set ${name}`)
  return found
}

export const javaHome = firstDir('JAVA_HOME to a JDK 21', [
  process.env.JAVA_HOME,
  '/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home',
])
export const androidHome = firstDir('ANDROID_HOME to an Android SDK', [
  process.env.ANDROID_HOME,
  '/opt/homebrew/share/android-commandlinetools',
])
