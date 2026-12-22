# Character reference sheet

`character-reference-sheet.png` / `.svg` — the locked model sheet (front, side, back,
4 expressions, powered-up form, palette).

`build.py` is the single source of truth for the character: the palette and every
body part are defined once there and reused by every view. To keep the character
identical in future images, draw new poses/scenes from those same parts instead of
redrawing him.

Rebuild:

    python3 build.py        # writes character-reference-sheet.svg
    node render.js          # renders character-reference-sheet.png (needs Playwright)

Lettering uses Bangers (SIL Open Font License, see `fonts/OFL.txt`).
