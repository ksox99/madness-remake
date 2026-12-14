# BLEEDOUT

A side-scrolling 3D shooter with active ragdolls and simulated bleeding. It's plain ES modules with three.js vendored in `vendor/`, so there's no build step.

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

## Controls
A/D move · the mouse drives your weapon hand · click to fire · swing the mouse to use melee weapons, where faster swings hit harder · 1–5/Q/wheel switch weapons · Space kicks · E or right-click grabs and drags a body · hold B to bandage · hold Shift for slow motion · P pauses

## Systems
- **Active ragdolls** (`src/body.js`): each character is a Verlet skeleton pulled toward procedural poses by PD muscles. Characters keep their balance, stagger and step to recover, throw their arms out to break a fall, clutch their wounds, writhe, crawl away, shoot from the ground, and get back up. They go limp as they lose blood.
- **Physiology**: each wound has its own bleed rate and clots over time. Arterial wounds pulse with a heart rate that climbs as blood volume drops, then fails. Characters lose consciousness, then bleed out.
- **Clothing**: characters get randomized outfits: headbands, bandanas, respirators, beanies, caps, fedoras, shades, goggles, gloves and vests. Hats and eyewear can be knocked off by force on the upper body. The higher and harder the hit, the likelier they fly, and they come off as loose props. Headbands, bandanas and respirators stay on.
- **Dismemberment**: severed limbs and heads become separate pieces that keep their stumps bleeding.
- **Blood** (`src/blood.js`): droplets are simulated as particles and paint onto tiled canvas layers on the floor and walls. It forms pools, runs down walls as drips, gets soaked up by clothing, leaves bloody footprints, and smears when bodies are dragged.
