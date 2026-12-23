// Jest mock for expo-symbols so iOS SF Symbol icons render cleanly in tests.
const React = require('react');
const { View } = require('react-native');

function SymbolView({ name, size, tintColor, fallback, style, ...rest }) {
  return React.createElement(
    View,
    {
      testID: rest.testID ?? `sf-symbol-${name}`,
      accessibilityLabel: rest.accessibilityLabel,
      style: [{ width: size, height: size }, style],
      'data-symbol-name': name,
      'data-tint-color': tintColor,
    },
    fallback ?? null,
  );
}

module.exports = {
  SymbolView,
};
