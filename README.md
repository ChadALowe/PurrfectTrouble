# Purrfect Trouble 🐾

A free-roam 3D cat game for the browser. Play as Calico or Tux in a garden: climb, walk the fences, hunt, make mischief and spend time with your friend.

## Play
Open `index.html` in a modern browser. It is a single self-contained file.

**Touch:** left stick to move (drag past the ring to run), drag the screen to look around, buttons for actions.

**Keyboard:** WASD move, Shift run, Space jump, F pounce, E swipe, C sneak, Z sit, Q meow, R action, T switch cat, 1–5 friend actions, J/L camera.

## Cat model viewers
- `models/calico-cat.html`
- `models/fluffy-cat.html` (with adjustable fur)

## Build from source
```
npm install
npm run build
```

| File in `src/` | What it does |
|---|---|
| `game.js` | Movement, climbing, creatures, goals, companion cat, controls |
| `world.js` | The garden and its collision boxes |
| `anim.js` | Cat animations used in the game |
| `catmodel.js`, `tuxmodel.js` | The two in-game cat models |
| `sound.js` | Synthesised sound effects |
| `main.js`, `app.js` | Calico viewer |
| `fluffy.js`, `fapp.js` | Fluffy cat viewer |

Built with [three.js](https://threejs.org/).
