# Markdown reference

[Quick start](../README.md) · [한국어 사용법](./README.ko.md) · [Sample note](./try-it.md)

The builders write Markdown. You can edit it directly in Source mode. To avoid losing custom properties, the builders only reopen formats they can reproduce. Keep a copy of a hand-written block before changing its format.

## Card grid

````markdown
```card-buttons
[setting]
columns: auto
ratio: 4:3
img-ratio: 60
preset: minimal

[card]
title: Find tasks
desc: Review work in progress
icon: list-checks
action: search | #todo

[card]
title: Home
icon: house
action: open | Home.md
```
````

Use one `[setting]` section per grid and one `[card]` per item.

| Grid field | Values and behavior |
| --- | --- |
| `preset` | `classic` (default), `minimal`, `launcher`, `list`, `cover`, `pop` |
| `columns` | `auto` fits up to three columns. A number sets the count. Omit to fit all cards in one row. List defaults to one column. Viewports up to 600 px show at most two columns. |
| `ratio` | Width to height, e.g. `4:3` or `16:9`. List uses fixed-height rows. |
| `direction` | `vertical` or `horizontal` for Classic, Minimal and Pop |
| `img-ratio` | Visual share from 0 to 100 for Classic, Minimal and Pop. Legacy `img_ratio` is supported. |
| `title-size`, `desc-size` | Font sizes in pixels |
| `style` | Space-separated custom style IDs from settings |

Set `title` and optionally `desc`. Use `icon: calendar` or `picture: Images/cover.jpg`. Append ` | only` to an image path for an image-only card. Missing images fall back to the text. A remote URL requests the image from its host when the note renders.

Use `color` for the background or icon surface and `textColor` for the foreground. Both accept CSS colors or saved palette names. Some designs use theme colors for text. Set `if: false` to hide a card. Omit `action` for a card with no click action.

For custom CSS, target the grid's `.card-buttons-container` or its children, including `.card-item`, `.card-icon-container`, `.card-img-container`, `.card-title` and `.card-desc`. For example, save this rule under the ID `rounded` and add `style: rounded` to the grid settings.

```css
.card-buttons-container .card-item {
    border-radius: 18px;
}
```

## Inline buttons

Keep the backticks. The first three fields are the action, label and value. Optional text and background colors come next, followed by named options. With URL actions the optional mobile URL goes immediately after the web address.

```markdown
`[!copy|Copy email|hello@example.org!]`
`[!open|Notes|Home.md|preset=pill|icon=calendar!]`
`[!search|Tasks|#todo|preset=outline!]`
`[!url|Calendar|https://calendar.google.com|googlecalendar://|preset=link|icon=none!]`
`[!search|Bookmarks|#star|#824207|#fff0cf|preset=marker|icon=star!]`
`[!toggle|Done|done|preset=key|extra=Tasks.md!]`
```

- Choose `classic`, `pill`, `outline`, `link`, `marker` or `key` with `preset=`. Omit the option for Classic.
- Choose a [Lucide icon](https://lucide.dev/icons/) with `icon=`, hide it with `icon=none`, or omit it to follow the action.
- Use `extra=` for template properties or a target note for toggles. Avoid pipes, backticks and line breaks in inline fields.

## Actions

These examples go after `action:` in a card. Inline buttons use the same action IDs.

| Action | Card example | Result |
| --- | --- | --- |
| Open | `open \| Home.md` | Open a note in a new tab. |
| Search | `search \| #todo` | Use the Search core plugin. |
| Copy | `copy \| Hello` | Replace clipboard contents. |
| Website | `url \| https://example.org` | Open a web address. You can append a mobile app URL. |
| Command | `command \| graph:open` | Run a command by ID if available. |
| Create | `create \| Templates/Daily.md \| work, daily` | Copy a template to a new note in the vault root and replace its tags. |
| Toggle | `toggle \| done` | Flip a checkbox in the source note. Missing or empty properties become checked. Existing text, lists and numbers are preserved. Append a path to target another note. |

The optional final field of `create` can also be a JSON object, for example `{"status":"draft"}`. Specified properties overwrite matching keys. Rewriting the new note's YAML can change formatting and remove comments. The original template is left intact.

## Note fields

Version 2.0.0 reads fields from the note containing the button. Use them in card titles, descriptions and inline labels in either builder. The preview displays the current value and the Markdown keeps the placeholder.

| Field | Result |
| --- | --- |
| `${file.name}` | File name without the final `.md` |
| `${file.path}` | Vault path including the file extension |
| `${prop.score}` | A text, number or checkbox property in the note’s frontmatter |
| `${prop.done ? "Done" : "In progress"}` | One of two quoted strings based on a property |
| `${!prop.done}` | The opposite of a checkbox value |

In Source mode, you can also use a single field as an `if` condition and choose colors conditionally. Paste this into a new note. The button changes its label when you select it and hides the card when the task is done.

````markdown
---
done: false
---

`[!toggle|${prop.done ? "Reopen" : "Mark done"}|done!]`

```card-buttons
[setting]
columns: 1
preset: list

[card]
title: ${file.name}
desc: Ready for review
if: ${!prop.done}
action: open | ${file.path}
```
````

Use letters, digits, underscores or hyphens in property names. Conditions accept a leading `!` and two single- or double-quoted alternatives. Use actual checkboxes for boolean values. Unknown fields, missing properties and unsupported expressions stay visible as written in text. An unresolved `if` hides the card. Values are read once and never interpreted as more fields.

### Migrating from 1.x

- Action Cards no longer runs JavaScript from notes. The former permission has no effect. Existing Markdown is preserved. Replace disabled `js` actions in Source mode with a [built-in action](#actions), such as `toggle | done` or `command | graph:open`.
- `${dv.current().file.name}`, `${dv.current().file.path}` and `${dv.current().done}` are aliases for the corresponding file fields and `${prop.done}`. Simple conditions using these aliases also work. No Dataview installation is needed. Inline Dataview fields outside frontmatter, arbitrary function calls, nested values, lists and arithmetic are unsupported.
- Only `open | ${file.path}` and its legacy spelling `open | ${dv.current().file.path}` accept a dynamic action target. Other actions containing placeholders are disabled. Use literal command IDs, URLs, paths and other action arguments. Image paths must also be literal.
