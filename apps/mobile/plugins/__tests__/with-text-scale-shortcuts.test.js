const { readFileSync } = require('node:fs');
const { join } = require('node:path');

const { applyTextScaleShortcuts } = require('../with-text-scale-shortcuts');

describe('with-text-scale-shortcuts', () => {
  const fixture = readFileSync(join(__dirname, 'AppDelegate.sdk57.swift.fixture'), 'utf8');

  it('injects UIKeyCommand, UIMenuBuilder, and RCTDeviceEventEmitter emission idempotently', () => {
    const once = applyTextScaleShortcuts(fixture);
    expect(once).toContain('public override var keyCommands: [UIKeyCommand]?');
    expect(once).toContain('public override func buildMenu(with builder: UIMenuBuilder)');
    expect(once).toContain('blackstory:textScaleCommand');
    expect(once).toContain('input: "+"');
    expect(once).toContain('input: "="');
    expect(once).toContain('input: "-"');
    expect(once).toContain('input: "0"');

    // Idempotent on second pass.
    expect(applyTextScaleShortcuts(once)).toBe(once);
  });
});
