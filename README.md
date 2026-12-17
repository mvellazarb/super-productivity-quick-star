# Quick Star

One-click (or one-tap) starring for [Super Productivity](https://super-productivity.com/).

Quick Star adds a star to task rows. Click the outline to set the existing task's priority to High; click the filled star to clear the priority. It works with subtasks, and also exposes a **Toggle star** keyboard shortcut for the focused task. Assign it through the application's shortcut settings.

## Install

Requires Super Productivity 19.3.1 or newer.

1. Download `Quick-Star.zip` from the [Releases page](https://github.com/mvellazarb/super-productivity-quick-star/releases).
2. Open Settings → Plugins → Community → Install from file and choose the ZIP.
3. Review the plugin's permissions and enable it.

## Behavior and limitations

- The star is the built-in High priority, not a separate metadata field. Starring replaces Low or Medium; unstarring sets no priority.
- Only the selected open task's priority is changed. Quick Star does not modify recurrence settings, templates, or other tasks. Recurrence generation and priority inheritance are controlled by Super Productivity.
- The plugin makes no network requests, stores no additional data, and uses the application's existing task sync.
- The row button depends on Super Productivity's current HTML structure. Future UI changes may require an update.
- Automated mock-DOM and PluginAPI tests pass; real-device Android and Linux testing has not been independently completed.

## Source and tests

`manifest.json` and `plugin.js` are the complete plugin. The version 1.0.0 ZIP contains these two files at its root. No build step or npm dependencies.

With Node.js and unzip installed, run `node checks.cjs` from the repository root to test the distributed ZIP against a simulated task store and DOM.

Created using AI assistance.
