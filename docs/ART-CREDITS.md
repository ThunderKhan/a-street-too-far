# Asset and development credits

| File | Provenance | Runtime use |
| --- | --- | --- |
| `public/assets/title-street.png` | Original project-specific generated illustration of a courier resting outside the DAAK depot after rain, selected for this game. | Source image for the title art. |
| `public/assets/title-street.webp` | Optimized derivative of the project title illustration. | Play-menu background. |
| `public/art/mohalla-panels.webp` | Project-specific generated facade illustration, arranged as a four-panel atlas. | Original facade dressing on procedural street buildings; not the source of the authoritative landmark facts. |
| `public/assets/dispatch-riders.webp` | Optimized derivative of an original generated cast portrait strip. | The three character choices in the dispatch form. |
| `src/game/streetScore.ts` and `audio.ts` | Procedural Web Audio score and synthesized effects. | Engine, ambient navigation, messages and handoff cues; no recorded artist's track. |

The visual references and instructional links listed in [the resource index](RESOURCE_INDEX.md) were **not** copied into the game as visual assets. Fontsource packages ship the upstream font licenses. The game includes project-local development guides by Nemanja Dragun and the awesome-gamedev-agent-skills contributors under their respective [license notices](../.agents/skills/SOURCE.md).

## Editable 3D models

The GLB files in `public/assets/` are the runtime source for the following models. Import them in Blender with glTF 2.0, preserve node and material names, pivots, custom properties and metre scale, then export as binary glTF with custom properties enabled.

- `courier.glb` holds the scooter and rider. The wheel, fork, lean and body nodes are animation pivots. Named materials control paint, lights and clothing.
- `traffic.glb` holds the other scooters. `street.glb` holds the rickshaw, parked motorbike, dogs and cow.
- `people.glb` holds resident and pedestrian rigs. `trees.glb` holds five tree variants with moving crowns.
- `architecture.glb` holds the Blender-authored streetlamp and alley window. Their origins sit at pavement level and at the centre of the wall opening, respectively.

The first five files were baked from this project's existing designs. The street layout, custom buildings, dynamic signage, weather and game logic remain procedural.
