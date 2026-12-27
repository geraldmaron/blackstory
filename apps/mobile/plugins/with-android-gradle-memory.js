/**
 * Raises the Gradle JVM heap and Metaspace ceiling during `expo prebuild` and EAS cloud builds.
 *
 * Expo's Android template writes `org.gradle.jvmargs=-Xmx2048m -XX:MaxMetaspaceSize=512m` into
 * `android/gradle.properties`, which runs out of Metaspace on Release builds of this app.
 */
const { withGradleProperties } = require('expo/config-plugins');

const GRADLE_JVMARGS_KEY = 'org.gradle.jvmargs';
const GRADLE_JVMARGS_VALUE = '-Xmx4096m -XX:MaxMetaspaceSize=1024m';

/** Replaces or appends `org.gradle.jvmargs` in parsed gradle.properties items. Idempotent. */
function applyGradleMemory(properties) {
  let replaced = false;
  const next = [];
  for (const item of properties) {
    if (item.type === 'property' && item.key === GRADLE_JVMARGS_KEY) {
      if (!replaced) {
        next.push({ type: 'property', key: GRADLE_JVMARGS_KEY, value: GRADLE_JVMARGS_VALUE });
        replaced = true;
      }
      continue;
    }
    next.push(item);
  }
  if (!replaced) {
    next.push({ type: 'property', key: GRADLE_JVMARGS_KEY, value: GRADLE_JVMARGS_VALUE });
  }
  return next;
}

function withAndroidGradleMemory(config) {
  return withGradleProperties(config, (mod) => {
    mod.modResults = applyGradleMemory(mod.modResults);
    return mod;
  });
}

module.exports = withAndroidGradleMemory;
module.exports.GRADLE_JVMARGS_KEY = GRADLE_JVMARGS_KEY;
module.exports.GRADLE_JVMARGS_VALUE = GRADLE_JVMARGS_VALUE;
module.exports.applyGradleMemory = applyGradleMemory;
