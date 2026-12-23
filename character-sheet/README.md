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
night in the window. Poses are set through `figure_parts(arm_l=..., arm_r=..., mid=...)`,
which returns the figure as three layers (two legs, upper body).

How the scene gets its depth:

- the kitchen is projected through one low pinhole camera; counter and fridge run toward
  the lens, the lamp hangs close above it;
- the three figure layers sit on tilted planes in that same camera (torso leans back, one
  leg steps toward the lens), so the near boot is larger than the head;
- lighting is applied to the assembled figure in screen space (`figFx`): rim light only on
  edges facing the light, heavy contour on the shadow side, haze on the far wall.
