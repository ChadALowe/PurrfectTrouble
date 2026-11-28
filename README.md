# Purrfect Trouble 🐾

A free-roam 3D cat game for the browser. Go through the cat flap into a four-room house, where too much mischief brings the human. Play as Calico or Tux in a garden: climb, walk the fences, hunt, make mischief and spend time with your friend.

## Play
Open `index.html` in a modern browser. The game is a single self-contained file.

**On phones** it plays in landscape. Tapping a "Play as" button asks for full screen and a landscape lock where the browser allows it; otherwise turn the phone sideways. If your browser has no full screen option (common on iPhone), host the game on the web, then use Share → Add to Home Screen and open it from that icon.

**Touch:** left stick to move (drag past the ring to run), drag the screen to look around, buttons for actions.

**Keyboard:** WASD move, Shift run, Space jump, F pounce, E swipe, C sneak, Z sit, Q meow, R action, T switch cat, 1–5 friend actions, J/L camera.

## Progress
Goals, the last cat played, the sound setting and the daily streak are saved in your browser. Three daily mischief challenges change with the date on your device. Use **To-do → Reset progress** to start again.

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
| `house.js` | The rooms indoors, furniture and the human |
| `nextdoor.js` | The neighbour's garden and the sleepy dog |
| `extras.js` | Saved progress and daily mischief |
| `anim.js` | Cat animations used in the game |
| `catmodel.js`, `tuxmodel.js` | The two in-game cat models |
| `sound.js` | Synthesised sound effects |
| `main.js`, `app.js` | Calico viewer |
| `fluffy.js`, `fapp.js` | Fluffy cat viewer |

Built with [three.js](https://threejs.org/).
