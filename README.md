# Action Cards

Build dashboards and inline buttons in Obsidian. Preview each shortcut as you edit it, then save it in your note as plain Markdown.

[한국어 사용법](./docs/README.ko.md) · [Install](#install-or-update-manually) · [Try a sample note](./docs/try-it.md) · [Markdown reference](./docs/syntax.md) · [Screenshots](./docs/screenshots/README.md)

![A studio dashboard with three Cover cards, inline buttons and five Launcher shortcuts](./docs/screenshots/en/01-studio.png)

## Install or update manually

Action Cards requires Obsidian 1.5.7 or later. If you have **With Buttons** or an earlier build of Action Cards in a `with-buttons` folder, [migrate your installation first](#migrate-from-with-buttons).

1. Download the three files from the [latest GitHub release](https://github.com/Ryeom/obsidian-action-cards/releases/latest) or [build from source](#develop).
2. Copy `main.js`, `manifest.json` and `styles.css` from the same build into `<vault>/.obsidian/plugins/action-cards/`. Keep your existing `data.json` when upgrading.
3. Reload Obsidian and enable **Action Cards** under **Settings → Community plugins**.

### Migrate from With Buttons

The plugin ID changed from `with-buttons` to `action-cards`. Obsidian treats them as separate plugins. Follow these steps once per vault.

1. Disable the old plugin, quit Obsidian and back up the `.obsidian/plugins/with-buttons/` folder outside the vault.
2. Rename that folder to `action-cards`. Keep `data.json` for settings, presets, palettes and custom styles. If both folders exist, back up both and keep only the installation you want under `action-cards`. Avoid overwriting either settings file.
3. Install the three files above and enable **Action Cards**. Reassign any plugin hotkeys under **Settings → Hotkeys**.

Existing `card-buttons` blocks and inline buttons keep their syntax. If a button or automation calls this plugin by command ID, change the prefix from `with-buttons:` to `action-cards:` (for example, `action-cards:open-card-builder`).

**Upgrading from 1.x?** Version 2.0.0 removes JavaScript execution from notes. Existing `js` buttons are disabled and the old permission is ignored. Your Markdown stays intact. Basic `dv.current()` fields work without Dataview. See [supported fields and migration](./docs/syntax.md#note-fields).

## Make your first shortcut

1. In an editable note, open the command palette and run **Action Cards → Create or edit cards**.
2. Name the first card **Find tasks**. Keep **Search vault** and the query `#todo`, or choose **Open note** and browse for a note.
3. Pick a design below the preview and select **Insert cards**. Switch to Reading view to try it.

![A card grid with two shortcuts and the design picker open](./docs/en/card-builder.png)

For an inline button, select a phrase and run **Action Cards → Create or edit inline button**. Both commands are also available in the editor context menu. The preview shows how the buttons will look without running their actions.

![A sentence containing the selected phrase as a button in the inline editor](./docs/en/inline-builder.png)

To edit a generated button, switch to Source mode, place the cursor inside its code and run the same command. In Live Preview, moving the cursor away from inline code reveals the button. If you added custom fields or comments, edit the Markdown directly to preserve them.

## Choose a design

Card grids follow the note width set by your theme in Reading view and Live Preview. No CSS snippet is required.

If you use DataviewJS, turn on **Settings → Action Cards → Note layout → Fit DataviewJS widgets to note width** to align full-width widgets with your cards. This option is off by default. With **Readable line length** enabled, it also applies to notes without cards. It overrides inline maximum widths on outer widgets styled with `width: 100%`. Wide and dashboard notes keep their own layouts. To exclude another note, add `keep-widget-width` to its `cssclasses` property.

**Cards** work well for a start page. Use Launcher for app-like shortcuts, List for compact rows, or Cover for a photo with a title. Cover draws a landscape when no image is set. Classic, Minimal and Pop let you adjust the split between the visual and text.

![The same three shortcuts in all six card designs](./docs/en/presets.png)

**Inline buttons** work inside paragraphs. Choose Classic, Pill, Outline, Link, Marker or Keycap. Use the action's default icon, choose your own, or show text only.

![Six inline buttons in a daily note](./docs/en/inline-presets.png)

Both builders support opening notes and websites, searching the vault, running commands, copying text, creating notes from templates and toggling properties. Search requires the **Search** core plugin.

## Save a preset

Select **Save preset** in either builder, give the design a name and select **Save**. The saved design is applied to your current draft. Use **Apply saved preset** to reuse it in another note. You can also create, rename, edit or delete designs under **Settings → Action Cards → My presets**.

- **Cards** remember the layout, custom style ID and sequence of color pairs. The sequence repeats as you add cards. Card icons, images and text stay with the note.
- **Inline buttons** remember the preset, colors and icon choice, including Auto and Text only. Labels and actions stay with the note.
- Defaults are independent for cards and inline buttons. They only affect new items. Editing or deleting a preset never rewrites existing notes. Named palette colors and custom CSS are still resolved from the vault settings.

![A named card preset with a two-color sequence and a live preview](./docs/en/preset-editor.png)

To try the examples without a download, use **Settings → Action Cards → Help → Copy Markdown** and paste into a new note.

## Share presets between vaults

Open **Settings → Action Cards → My presets → Share presets**. Try the [starter pack](./docs/starter-presets.json) with two card designs and two inline designs.

1. **Export** lets you select saved designs. Choose **Copy JSON** or **Save to vault**. Files are saved at the vault root as `Action Cards presets.json` with a numeric suffix if needed.
2. In the destination vault, choose **Import** and select a JSON file, or paste the JSON and select **Preview**.
3. Review the names and select **Import**. A name collision within the same type gets a new name such as `Aurora (2)`. Identical presets with the same name are unchecked by default.

![Import preview with a name conflict and an identical preset](./docs/en/import.png)

Only design fields and preset names are shared. Named card palette colors are exported as values. Custom CSS stays local, so a style ID uses the destination vault's matching CSS if present. Imports leave notes and defaults unchanged. Each file supports up to 500 designs and 1 MiB. Invalid files are rejected as a whole.

## Show note properties

In either builder, use `${file.name}` for the current note’s name or `${prop.score}` for a property. For a button that changes its label when clicked, set the checkbox property `done` to false and paste this line into the note.

```markdown
`[!toggle|${prop.done ? "Reopen" : "Mark done"}|done!]`
```

## Language

Action Cards follows the Obsidian interface language. Korean uses the original Korean file names for notes created from templates. Other languages use English and names such as `Untitled 2026-12-26 09-05-03.md`. Before Obsidian 1.8.7, the plugin uses the device language. Changing languages leaves existing notes, preset names and Markdown syntax unchanged.

## Privacy and permissions

- No account, payment or telemetry. The builders work offline and store buttons in the note. Settings, palettes and custom styles are saved locally.
- Website actions open the configured destination when clicked. A remote image in `picture` contacts its host when the note renders. Custom CSS can also reference remote assets. Use vault images and local styles to stay offline.
- File pickers and autocomplete use the vault's file list locally to suggest notes and images. Copy buttons and export tools write to the clipboard on request. Action Cards never reads the clipboard.
- Actions can change note properties, create files or invoke other plugins. Check buttons in shared notes before using them.

## Develop

Use Node.js 22.13 or later and npm.

```sh
npm ci
npm run lint
npm test
npm run build
```

Use `npm run dev` for watch mode. The entry point is `src/main.ts`. The build produces `main.js` in the repository root.

## Release checks

Run `npm run release:check` from a clean checkout. It reads the manifest, package,
both lockfile versions and the current entry in `versions.json` without changing them.
Every release needs its own key, even if the minimum Obsidian version stays the same.

1. Run `npm ci`, `npm run lint`, `npm test` and `npm run build`. The build also checks
   that `main.js` and `styles.css` exist and are nonempty.
2. To cut a release, use `npm version patch` (or another stable `x.y.z`) on a clean
   branch. npm creates a local commit and tag. Review all four JSON files in that commit.
3. Before upload, run `npm run build` and `npm run release:check -- --assets --tag <tag>`
   from the tagged checkout. Use the exact tag without a leading `v`. The check also
   reads `RELEASE_TAG` or a GitHub tag ref when no explicit tag is supplied.
   Attach `manifest.json`, `main.js` and `styles.css` individually.

This repository maintains the release tools shared with Dynamic Lock. Keep
`version-bump.mjs`, `scripts/release.mjs`, `scripts/check-release.mjs` and
`tests/release.test.mjs` portable. Sync them together using the Dynamic Lock README.

## Support

[Report a bug or suggest a feature](https://github.com/Ryeom/obsidian-action-cards/issues/new/choose) in English or Korean. Remove private note content, file paths and URLs before posting.

## License

[BSD Zero Clause License (0BSD)](./LICENSE)
