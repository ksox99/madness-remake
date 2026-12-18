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
**Movement**
- A/D move · Space jumps (again in the air: double jump, or wall jump off a wall you're touching) · S crouches, or fast-falls in the air · S+Space drops through a catwalk (catwalks are solid otherwise: get onto one from its end, or mantle up its edge)
- Jetpack (from the wheel): Space lights it and Space again cuts it. While it's lit, W climbs, S sinks, letting go hovers, and A/D fly you along. Touching down cuts it.
- Push into a wall mid-air to slide down it and break the fall. Jumping at a ledge, or walking into a waist-high block, mantles over it.
- Falls hurt: fall more than about 7 m and you take damage (it counts the height you fell, so slamming down with S is free), and a big drop knocks you down. To get down safely use the rope: hold F to plant it where you stand, then walk wherever you like with it paying out behind you. Walk off a ledge and you swing down under the lip on a floppy cable: A/D pump the swing, W climbs (all the way up and you haul yourself over the edge), S lets it run, Space jumps off with your swing, and letting go of F drops you. Holding F just after jumping off a ledge also catches it. A tap of F kicks.

**Weapons**
- You face the way you move. The mouse is your weapon hand: the hand goes straight to the cursor (as far as your arm reaches), whatever your body is doing. Let go mid-swing and the weapon flies the way you flung the mouse. The camera stays on you and doesn't drift toward the cursor. Enemies only open fire once they're on screen.
- Every weapon moves on a circle around you in the screen plane (forward, back, up, down, never toward or away from the camera). Reaching back behind you turns a gun upside down, the way an arm actually would. Click to fire.
- Swing the mouse to melee with anything, guns included. Faster swings hit harder. Blades cut and keep going; only a hard, point-first stab sinks one in. A stuck blade drags the victim while it holds, comes out when you pull back or wrench it, and they slide off it on their own after about a second. Thrown blades work loose and drop out too.
- Hold right click to focus: both hands on the weapon, the camera tightens in, and aim and recoil steady (you move slower). Middle click toggles a two-handed grip for looks only.
- G lets go of your weapon. Mid-swing, that's a throw. E picks up a weapon, or grabs and drags a body.
- Hold Tab or Q for the weapon wheel (time nearly stops). Point at a category, then scroll or click to cycle within it. 1–9 or the scroll wheel quick-switch.
- The flamethrower squirts a stream of burning fuel that arcs out to about twice its old reach; where it lands it keeps burning as a puddle that sets fire to anyone standing in it.
- Hold Shift for slow motion · L toggles the laser sight, K the cursor dot (it replaces the mouse cursor; size slider in the pause menu), J screen shake · Esc/P pauses (resume, fullscreen, quit to title)

**Waves** take place on a newly generated map each wave: crate stacks, tall blocks, catwalk tiers and high walkways, stairs, escalators (up or down) and lifts, plus things that kill you: ceiling crushers that flash and slam, floor saws that run along a slot, spike pits that run you through and pin you, and bottomless pits. Enemies are placed across every level and climb, drop, and jump the pits to reach you (or don't). Weapon pickups float and spin around the map, along with a medkit or two. Enemies sometimes drop one when they die. Walk over a medkit to heal 45% of your health and close every wound (no more bleeding); it's only picked up when you're hurt. Clearing a wave moves you to the next map.

**You** have one health pool, four times what it takes to put an enemy down through the body, and medkits are the only way to get it back. You don't bleed out, your limbs don't give out, and bullets and blows don't stagger you. Only explosions knock you around. When you're down, mash W to fill the key and get back up (you get up on your own after a few seconds anyway).

**Experimental mode** is a flat hall with no waves and no pickups. N spawns an enemy with a random weapon, and the wheel holds every weapon.

### Linux on Wayland (KDE etc.)

A plain Wayland window gets no real mouse lock on some desktops (the cursor runs off into other
monitors). Play through gamescope instead: install it (`sudo dnf install gamescope`) and start the game
with `./bleedout-gamescope.sh` from the install folder. It runs at your primary monitor's size and refresh
rate (override with `BLEEDOUT_W`, `BLEEDOUT_H`, `BLEEDOUT_HZ`). Started normally on Wayland, the game
falls back to edge aim: the cursor's place aims, pushing into the screen edges turns the view.

## Arena (first person)

ARENA on the title screen starts a first-person wave mode in a generated arena you can cross in any direction, with cover, pillars and raised platforms. Each one takes a different shape: an open hall, a cross, a ring round a solid core, rooms joined by wide doorways, an L, or a long gallery, in varying sizes and ceiling heights. You are the same ragdoll body as in the side view; the camera sits in your head, and your head and torso aren't drawn.

- **Mouse:** free aim, as in Insurgency. The gun moves first, inside a small round deadzone, and the view drifts after it, turning fully once the gun reaches the edge.
- **Left click:** fire; with a melee weapon, swing it (a cut across, or a stab with short blades).
- **Right click:** raise the sights. The view swings onto the gun, zooms in, and the deadzone closes.
- **Recoil:** every shot punches the camera sharply up and sideways. Long guns, from the hip or on the sights, are driven back into the shoulder and fought level; pistols flip up.
- **Crosshair:** a dot between two brackets, showing where the rounds actually go. When it's dynamic, the brackets open while you shoot, wider the longer you hold the trigger, and close again when you stop. It's hidden on the sights. K toggles it; colour, size, solid or hollow fill, and dynamic on/off are in the pause menu.
- **Field of view:** the camera FOV and the viewmodel FOV each have a slider in the pause menu. Your arms and gun are drawn in their own pass, so they never poke through walls.
- **Bodycam** (pause menu): the view as a cheap chest camera. It renders at about 720p and is squeezed through a fake JPEG pass, so you get 8x8 compression blocks and smeared colour. Fisheye lens (the camera sees 20° wider to make up for it), colour fringing, wobbling lines, scanlines, grain, a washed-out grade, a REC timestamp, and a sway with every step. The camera trails your aim a little and the gun sits a bit higher, so the gun leads and the view catches up. The sound goes through a tinny body mic: thin, clipped and squashed flat.
- **E** picks up the weapon you're standing at (the one you're facing first). Everything the enemies drop can be picked up, plus whatever's lying around the hall.
- **WASD** move, **Space** jump, **Ctrl / C** crouch, **1–9 / wheel** switch weapons, **Esc** pause (releases the mouse).
- Enemies come in through doors in the outer walls, and find their way round the walls inside. No throwing, kicks or rope in first person yet.

## Music
Pick a folder of your own music from the panel on the title screen or in the pause menu. In the desktop app the folder is remembered between launches, and RESCAN picks up files you add later. Subfolders are included, and mp3, wav, ogg, flac, m4a, aac and opus all play. Tracks shuffle. M skips to the next one.

The music is part of the room. When nothing's happening it plays quietly through a thin, boxy "ceiling speaker" and is heard mostly through the reverb. When fighting starts it swells to full range, dry and up front, then settles back a few seconds after the last shot. Each room's reverb is built from its size. It's drier and darker under a low catwalk. Sound effects share the same reverb, and run through saturation and a hard compressor so gunshots and hits land with weight: a snap, a deep thump and a gritty body, with bone crunch for what they hit. Blood itself makes no sound. Slow motion drags the music's speed and pitch down.

## Arsenal
28 weapons, each with its own icon:
- **Pistols:** pistol, silenced pistol, Desert Eagle, Automag
- **SMGs:** Uzi, SMG, UMP
- **Rifles:** CQB, M16 (3-round burst), AK-47, Steyr AUG, L85
- **Shotguns:** shotgun, Saiga-12
- **Heavy:** M60, minigun (spins up), flamegun
- **Explosives:** RPG, grenade launcher, suicide bomb
- **Melee:** baseball bat, knife, baton, axe, urinal
- **Special:** stun gun, railgun, jetpack

Enemies are bullet sponges to the body: about 13 pistol rounds to the torso, with slower bleeding from body wounds. The fight lasts and the ragdolls stay in play. Headshots still kill in one, and limbs still break and come off. Explosions gib and scorch. Fire spreads between bodies and chars them. The stun gun is a contact weapon: jab it into someone and their muscles lock up, then it needs 3 seconds to recharge. The railgun goes through everyone in line. A forceful hit shatters the urinal, and it breaks twice, losing chunks each time, before it is left as a plain blunt weapon. That works when it's swung or thrown.

## Systems
- **Active ragdolls** (`src/body.js`): each character is a Verlet skeleton driven toward procedural poses by PD muscles. Only the balance muscles (trunk and feet) act on the world. Limb muscles are internal: they push back on the body as hard as they pull, so a falling body moves under gravity and momentum alone and isn't dragged into the floor. Enemies stand and walk on physics (`src/balance.js`, in the spirit of SIMBICON and capture-point control). Planted legs prop the hips up with limited strength. Feet stick by static friction. Each step is placed where the capture point says the body can be caught. Walking is controlled falling. The trunk is held upright, and turning is a real twist of the body. Nothing animates the legs, so a shove makes them backpedal, stagger or go over depending on how hard it was. Walk into one and keep pushing and it backs off, then falls. A shot leg is weaker: it sags under load and is hurried off of, so they limp, and the hit hunches them over the wound. Jumps, mantles, ropes and drops hand over to the kinematic controller. Characters keep their balance, stagger and step to recover, throw their arms out to break a fall, clutch their wounds, writhe, crawl away, shoot from the ground, and get back up. They go limp as they lose blood.
- **Physiology** (enemies): each wound has its own bleed rate and clots over time. Arterial wounds pulse with a heart rate that climbs as blood volume drops, then fails. Enemies lose consciousness, then bleed out.
- **Clothing**: characters get randomized outfits: headbands, bandanas, respirators, beanies, caps, fedoras, shades, goggles, gloves and vests. Hats and eyewear can be knocked off by force on the upper body. The higher and harder the hit, the likelier they fly, and they come off as loose props. Respirators come off only from a direct hit to the head. Headbands and bandanas never come off.
- **Dismemberment**: severed limbs and heads become separate pieces that keep their stumps bleeding.
- **Blood** (`src/blood.js`): wounds, severed stumps and exit holes shoot streams: chains of simulated drops drawn as ribbons, which arc, waver and pulse with the heartbeat. Some wounds (most arteries) keep pumping a jet for a few seconds, even from a corpse. Your own wounds don't spray in first person. Blood also runs down the skin from each wound: it creeps whichever way is downhill for that limb right now, crosses joints onto the next limb, changes course when the body falls or turns over, and drips off the lowest point (a hanging hand, an elbow, the jaw). Loose droplets are the spatter around them. Both paint onto tiled canvas layers on the floor and walls. Rounds leave holes: chipped craters in walls, floors, cover and platforms (900 at a time, oldest reused first), and torn red wounds on bodies that move with them. It forms pools, runs down walls as drips, gets soaked up by clothing, leaves bloody footprints, and smears when bodies are dragged.
