# BLEEDOUT

A side-scrolling 3D shooter with active ragdolls and simulated bleeding, shipped as a desktop app for Linux and Windows (Electron).

## Run / build
```bash
npm install
npm start              # play from source
npm run dist           # executables in dist/: BLEEDOUT-linux-x64/BLEEDOUT and BLEEDOUT-win32-x64/BLEEDOUT.exe
```
Each build folder is self-contained: copy the whole folder and run the executable inside it. F11 toggles fullscreen.
The GitHub Actions workflow `build-desktop` builds both when run by hand or on a `v*` tag.

## Controls
- A/D move · W jumps · S crouches (or fast-falls in the air)
- The mouse drives your weapon hand. Click to fire. Swing the mouse to melee with anything, guns included; faster swings hit harder. Blades move in the screen plane: up/down swings and in/out stabs.
- Blades sink in. While one's stuck, moving drags the victim; pull back along the blade to rip it out.
- G or middle-click lets go of your weapon. Mid-swing, that's a throw: blades stick into bodies and walls. E or right-click picks up weapons, or grabs and drags a body.
- Hold Tab or Q for the weapon wheel (time nearly stops). 1–9 or the scroll wheel quick-switch.
- F/Space kicks · hold B to bandage · hold Shift for slow motion · P pauses

**Experimental mode** has no waves. Space spawns an enemy with a random weapon, and the wheel holds every weapon.

## Systems
- **Active ragdolls** (`src/body.js`): each character is a Verlet skeleton pulled toward procedural poses by PD muscles. Characters keep their balance, stagger and step to recover, throw their arms out to break a fall, clutch their wounds, writhe, crawl away, shoot from the ground, and get back up. They go limp as they lose blood.
- **Physiology**: each wound has its own bleed rate and clots over time. Arterial wounds pulse with a heart rate that climbs as blood volume drops, then fails. Characters lose consciousness, then bleed out.
- **Clothing**: characters get randomized outfits: headbands, bandanas, respirators, beanies, caps, fedoras, shades, goggles, gloves and vests. Hats and eyewear can be knocked off by force on the upper body. The higher and harder the hit, the likelier they fly, and they come off as loose props. Headbands, bandanas and respirators stay on.
- **Dismemberment**: severed limbs and heads become separate pieces that keep their stumps bleeding.
- **Blood** (`src/blood.js`): droplets are simulated as particles and paint onto tiled canvas layers on the floor and walls. It forms pools, runs down walls as drips, gets soaked up by clothing, leaves bloody footprints, and smears when bodies are dragged.
