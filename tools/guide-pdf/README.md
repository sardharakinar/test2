# Guides PDF

Builds `docs/JewelleryHub-Guides.pdf`. It contains:

- a cover page
- a contents page
- one page per guide image
- an appendix with the original project requirements

Build it from the repo root (run `npm install` inside `tools/guide-pdf` once first):

```bash
npm run guides:pdf
```

## Adding things in future

All pages are listed in `guides.json`. Edit that file, then rebuild.

**Add a new guide image:** put the PNG in `docs/images/`, then add a line to `"guides"`:

```json
{ "title": "My new guide", "audience": "Who it is for", "image": "docs/images/my-new-guide.png" }
```

**Add a new prompt or requirement:** either of these works:

- Append it to the end of `docs/original-requirements.md`. Use a `# PART 3 — …` heading; it goes into the existing appendix.
- Or create a new `.md` file and add a line to `"appendix"`:

```json
{ "title": "Payment module requirements", "audience": "Reference", "file": "docs/payment-requirements.md" }
```

Supported markdown in appendix files: `#`–`####` headings, `-` bullets, `1.` lists, `**bold**`, ``` code blocks, `|` tables and `---` lines.

Fonts: the brand fonts (Poppins for text, Cormorant Garamond for headings) are in `tools/guide-pdf/fonts` under the SIL Open Font License (`fonts/OFL.txt`). Code blocks use Consolas from `C:/Windows/Fonts`; on another computer, set `FONT_DIR` to a folder containing `consola.ttf`.
