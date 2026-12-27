/* global describe, it, expect */
const {
  GRADLE_JVMARGS_KEY,
  GRADLE_JVMARGS_VALUE,
  applyGradleMemory,
} = require('../with-android-gradle-memory');

describe('with-android-gradle-memory', () => {
  it('replaces the default org.gradle.jvmargs ceiling while preserving surrounding entries', () => {
    const input = [
      { type: 'comment', value: 'Specifies the JVM arguments used for the daemon process.' },
      {
        type: 'property',
        key: GRADLE_JVMARGS_KEY,
        value: '-Xmx2048m -XX:MaxMetaspaceSize=512m',
      },
      { type: 'property', key: 'org.gradle.parallel', value: 'true' },
    ];

    const output = applyGradleMemory(input);
    expect(output).toEqual([
      { type: 'comment', value: 'Specifies the JVM arguments used for the daemon process.' },
      { type: 'property', key: GRADLE_JVMARGS_KEY, value: GRADLE_JVMARGS_VALUE },
      { type: 'property', key: 'org.gradle.parallel', value: 'true' },
    ]);
    expect(GRADLE_JVMARGS_VALUE).toBe('-Xmx4096m -XX:MaxMetaspaceSize=1024m');
  });

  it('appends org.gradle.jvmargs when missing and stays idempotent', () => {
    const input = [{ type: 'property', key: 'android.useAndroidX', value: 'true' }];

    const first = applyGradleMemory(input);
    expect(first).toEqual([
      { type: 'property', key: 'android.useAndroidX', value: 'true' },
      { type: 'property', key: GRADLE_JVMARGS_KEY, value: GRADLE_JVMARGS_VALUE },
    ]);
    expect(applyGradleMemory(first)).toEqual(first);
  });

  it('deduplicates repeated org.gradle.jvmargs declarations', () => {
    const input = [
      { type: 'property', key: GRADLE_JVMARGS_KEY, value: '-Xmx1024m' },
      { type: 'property', key: 'android.useAndroidX', value: 'true' },
      { type: 'property', key: GRADLE_JVMARGS_KEY, value: '-Xmx2048m' },
    ];

    const output = applyGradleMemory(input);
    expect(output.filter((item) => item.key === GRADLE_JVMARGS_KEY)).toEqual([
      { type: 'property', key: GRADLE_JVMARGS_KEY, value: GRADLE_JVMARGS_VALUE },
    ]);
  });
});
