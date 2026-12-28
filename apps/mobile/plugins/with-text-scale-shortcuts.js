/**
 * Registers standard Apple hardware-keyboard text-size shortcuts (`⌘+`, `⌘=`, `⌘-`, `⌘0`)
 * and a macOS / iPadOS View -> Text Size menu on iOS (`expo prebuild` config plugin).
 *
 * Emits `blackstory:textScaleCommand` via `RCTDeviceEventEmitter` on the New Architecture
 * `RCTHost`, which `TextScaleProvider` listens to and persists in `user_state`.
 */
const { withAppDelegate } = require('expo/config-plugins');

const MARKER = 'blackstory:textScaleCommand';

const SHORTCUTS_BLOCK = `
  // Hardware-keyboard text-size shortcuts (⌘+, ⌘=, ⌘-, ⌘0) for iPadOS and macOS ("Designed for iPad").
  public override var keyCommands: [UIKeyCommand]? {
    var commands = super.keyCommands ?? []
    let zoomInPlus = UIKeyCommand(
      title: "Bigger Text",
      action: #selector(handleTextScaleIncrease),
      input: "+",
      modifierFlags: .command
    )
    let zoomInEquals = UIKeyCommand(
      title: "Bigger Text",
      action: #selector(handleTextScaleIncrease),
      input: "=",
      modifierFlags: .command
    )
    let zoomOut = UIKeyCommand(
      title: "Smaller Text",
      action: #selector(handleTextScaleDecrease),
      input: "-",
      modifierFlags: .command
    )
    let zoomReset = UIKeyCommand(
      title: "Actual Size",
      action: #selector(handleTextScaleReset),
      input: "0",
      modifierFlags: .command
    )
    commands.append(contentsOf: [zoomInPlus, zoomInEquals, zoomOut, zoomReset])
    return commands
  }

  public override func buildMenu(with builder: UIMenuBuilder) {
    super.buildMenu(with: builder)
    guard builder.system == .main else { return }

    let bigger = UIKeyCommand(
      title: "Bigger Text",
      action: #selector(handleTextScaleIncrease),
      input: "=",
      modifierFlags: .command
    )
    let smaller = UIKeyCommand(
      title: "Smaller Text",
      action: #selector(handleTextScaleDecrease),
      input: "-",
      modifierFlags: .command
    )
    let actual = UIKeyCommand(
      title: "Actual Size",
      action: #selector(handleTextScaleReset),
      input: "0",
      modifierFlags: .command
    )
    let textSizeMenu = UIMenu(
      title: "Text Size",
      image: nil,
      identifier: UIMenu.Identifier("app.blackstory.mobile.textSize"),
      options: .displayInline,
      children: [bigger, smaller, actual]
    )
    builder.insertChild(textSizeMenu, atStartOfMenu: .view)
  }

  @objc private func handleTextScaleIncrease() {
    emitTextScaleCommand("increase")
  }

  @objc private func handleTextScaleDecrease() {
    emitTextScaleCommand("decrease")
  }

  @objc private func handleTextScaleReset() {
    emitTextScaleCommand("reset")
  }

  private func emitTextScaleCommand(_ action: String) {
    guard let factory = reactNativeFactory?.rootViewFactory else { return }
    let eventArgs: [Any] = ["blackstory:textScaleCommand", ["action": action]]
    if let bridge = factory.bridge {
      bridge.enqueueJSCall("RCTDeviceEventEmitter", method: "emit", args: eventArgs, completion: nil)
      return
    }
    // In New Architecture / Bridgeless mode, RCTHost is behind #if defined(__cplusplus) in RN headers.
    // Dispatch -[RCTHost callFunctionOnJSModule:method:args:] safely via Objective-C runtime.
    if let reactHost = factory.value(forKey: "reactHost") as? NSObject {
      let selector = NSSelectorFromString("callFunctionOnJSModule:method:args:")
      if reactHost.responds(to: selector) {
        typealias CallFn = @convention(c) (AnyObject, Selector, NSString, NSString, NSArray) -> Void
        let imp = reactHost.method(for: selector)
        let fn = unsafeBitCast(imp, to: CallFn.self)
        fn(reactHost, selector, "RCTDeviceEventEmitter" as NSString, "emit" as NSString, eventArgs as NSArray)
      }
    }
  }
`;

const ANCHOR = /\n\}\n\nclass ReactNativeDelegate:/;

/** Injects UIKeyCommand + UIMenuBuilder handlers into AppDelegate.swift. Idempotent. */
function applyTextScaleShortcuts(contents) {
  if (contents.includes(MARKER)) return contents;
  if (!ANCHOR.test(contents)) {
    throw new Error(
      '[with-text-scale-shortcuts] AppDelegate.swift no longer matches the expected Expo SDK 57 class boundary.',
    );
  }
  return contents.replace(ANCHOR, `${SHORTCUTS_BLOCK}\n}\n\nclass ReactNativeDelegate:`);
}

function withTextScaleShortcuts(config) {
  return withAppDelegate(config, (mod) => {
    if (mod.modResults.language !== 'swift') {
      throw new Error('[with-text-scale-shortcuts] expected a Swift AppDelegate');
    }
    mod.modResults.contents = applyTextScaleShortcuts(mod.modResults.contents);
    return mod;
  });
}

module.exports = withTextScaleShortcuts;
module.exports.applyTextScaleShortcuts = applyTextScaleShortcuts;
