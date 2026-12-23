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

## Scenes

`scenes/` holds finished scenes built from the same character parts.

    python3 scenes/kitchen_munich.py /tmp/scene.html
    node scenes/render_scene.js /tmp/scene.html scenes/kitchen-munich-night.png 1

`kitchen-munich-night.png` — 9:16, low camera, mop vs. filthy kitchen, Munich winter
night in the window. Poses are set through `figure_front(arm_l=..., arm_r=..., mid=...)`.
