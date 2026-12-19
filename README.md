# BLEEDOUT

A first-person 3D shooter, seen through a bodycam, with active ragdolls and simulated bleeding, shipped as a desktop app for Linux and Windows (Electron).

## Run / build
```bash
npm install
npm start              # play from source
npm run dist           # executables in dist/: BLEEDOUT-linux-x64/BLEEDOUT and BLEEDOUT-win32-x64/BLEEDOUT.exe
```
Each build folder is self-contained: copy the whole folder and run the executable inside it. F11 toggles fullscreen.
The GitHub Actions workflow `build-desktop` builds both when run by hand or on a `v*` tag.

## How it plays
First person, seen through a cheap police bodycam. Waves of enemies come at you in a generated arena you can cross in any direction, with cover, pillars and raised platforms. Each arena takes a different shape: an open hall, a cross, a ring round a solid core, rooms joined by wide doorways, an L, or a long gallery, in varying sizes and ceiling heights.

**Maps:** every run is a different place. Pick one from the pictures on the title screen, or RANDOM (which never repeats the last map). Map and team can only be changed on the title screen.
- **Facility:** the original concrete hall: steel platforms, crates, hanging lamps.
- **Forest:** a clearing walled in by firs. Rocks to climb, fallen logs to crouch behind, wooden hunting platforms, bushes and tall grass you can hide in (bullets go straight through them). Enemies wear woodland camo, helmets and boonie hats, and carry WW2 surplus (Kar98k, Mosin, MP40, Garand); the big ones are hunters in flannel.
- **Jungle:** dark and humid, with leaf litter, broad canopy, hanging vines, buttress-rooted trees and broken temple columns and mossy ruin stones. Enemies wear tiger stripe and boonies and carry Vietnam-era kit (M16, AK, SKS, M1 Carbine, Thompson, Ithaca).
- **Desert:** a mud-brick compound under a hard sun: sand, hesco barriers, sandbag walls, oil drums, palms and flat-roofed houses past the walls. Enemies wear khaki and desert camo with shemaghs and helmets, and carry Kalashnikovs.
- **New York:** a street between brick and brownstone fronts, with shopfronts, fire escapes and lit windows, and towers and a water tower over the roofs. The road has lanes, a crosswalk, manholes and pavements. Cover is parked cars and cabs (climb onto the roof), jersey barriers, dumpsters, newsstands and phone booths, with streetlamps, hydrants, rubbish bags and traffic cones. Enemies wear hoodies (some with the hood up) and jeans and carry handguns and SMGs; the heavies are tactical teams in black.
- **Backrooms:** low ceilings, damp mustard carpet, yellow wallpaper and buzzing fluorescent panels, with stretches of wall standing on their own in a maze. Enemies wear hazmat suits with respirators.
- **Open Desert (test):** not an arena but a mile of desert to wander, generated fresh every run. The ground rolls, with dune fields, rocky highlands and a dry riverbed winding right across, and the far mountains on the horizon. Dirt roads join ten places: two villages of mud-brick and plastered houses round a square with a well and market stalls, a walled compound with guard towers and a two-storey barracks, an oasis with a pool, palms, reeds and tents, a gas station, a hilltop outpost with a radio mast, a crashed transport plane, old ruins, a camp and a road checkpoint, with rock outcrops, boulders, scrub and telegraph poles in between. You can go inside the buildings: rooms with doorways and windows, tiled floors, furniture, stairs up to a second floor, and outside stairs up to the roof. There are no waves; some places have a few guards posted, who stand about until they see you, get hit or hear a shot nearby, and then the whole post comes for you. Each place has a gun and a medkit lying about. The top-left line shows your heading and the nearest place, how far it is and which way.

**Teams:** forest, jungle and desert are fought between sides. Pick yours from the group photos under the map pictures (each shows a few of that side in their kit); the enemies are the other side. Your side sets your uniform (you'll see it on your sleeves and gloves) and your starting guns. The sides are made up:
- **Forest:** **WESTMARK** (mixed-tan camo, plate carriers, mounted helmets; starts with Glock, M4 and Mk18) against **VOSTRA** (digital green, balaclavas; starts with pistol, AK-12 and SVD).
- **Jungle:** **RIVER FORCE** (olive drab, steel pots with covers, boonies; M1911, M16, Ithaca) against the **PEOPLE'S FRONT** (black pyjamas or khaki, pith helmets and conical hats; pistol, Type 56, SKS).
- **Desert:** three sides. The **COALITION** (desert camo, helmets and goggles; M1911, M4, M14) or the **COALITION (EARLY)**, still in woodland camo from the first months (pistol, M16, shotgun; their heavies carry M60s), about two in five of them buttoned up in MOPP gear for a gas attack: baggy oversuits, rubber gloves and overboots, a full-face gas mask under its hood, a chocolate-chip or woodland helmet cover on top, always against the **INSURGENTS** (whatever they had on, shemaghs, chest rigs; pistol, AKM, SVD). Play the Insurgents and you face one of the two Coalitions, picked at random each run.

On a random map the button reads SIDE A or SIDE B (the first or second side of whichever map comes up). Each side carries its own guns, and heavies on the AK sides bring rockets from wave 4.

Outside, the reverb is mostly gone (just a slap back off the walls and trees), and shots into the sky go on forever. You are a full ragdoll body; the camera sits on your chest.

**Controls**
- **WASD** move, **Space** jump (once: no jumping again in the air; the gun sinks as you go up and bounces when you land), **Ctrl / C** crouch, **1–9 / scroll** switch weapons, **R** reload, **G** pick up the weapon you're standing at (the one you're facing first; the prompt shows a picture of it), or its ammo if you already have it, **Shift** sprint (any direction; you can fire, but not raise the sights, and the camera bounces hard: heavy footfalls, and after a moment of flat-out running, wind past the mic), **Q / E** lean left / right (eases over; a wall stops it short), **F** hit them with your gun (a rifle's stock, a handgun's butt; with a melee weapon it just swings it). The blow jars them and shoves them: whether they stagger back or go over is down to the physics, how hard and where it landed, **Esc / P** pause. EXIT GAME (title screen and pause menu) closes the game.
- **Mouse:** free aim, as in Insurgency. The gun moves first, inside a small round deadzone, and the view drifts after it, turning fully once the gun reaches the edge.
- **Left click:** fire. With a melee weapon, swing it: a cut across, or a stab with short blades.
- **Right click:** long guns come up to the cheek with their iron sights dead in the middle of the view, level (each gun's sight height is taken from its model; the M60 and MG42 have a rear notch and a tall front post, and the open-bolt SMGs sit a little higher so the round receiver stays out of the way); handguns come up the middle held out at arm's length, rolled a little to the right. The view zooms in a little and the crosshair goes (optics barely zoom the view: the glass does the magnifying); it holds much steadier, kicks less and spreads less. A long gun has some weight: it swings after your aim, overshoots and settles, rolls a little into fast turns and trails behind when you start, stop and strafe (a little less on the sights), and on the sights the round goes where the sights point. Raising the gun makes a soft cloth swish and a bit of kit shifting, and now and then walking, running or sharp turns do too (a random mix of little noises each time). Guns with an optic come right up to the eye and you aim through it:
- **Options** (title screen or pause): AUDIO is a mixer, with master, gunfire, explosions, hits, blood (70% out of the box), weapon handling, gear, footsteps, voices, casings (twice as loud as before), the world (ricochets, glass) and wind, 0–150% each and remembered; letting go of a slider plays a sound from that channel. Then MUSIC, VIDEO (fullscreen, shadows, motion blur, shake; resolution, 1920x1080 out of the box, or native; a frame limiter, 30–240 fps; vsync, which takes effect when the game is next started; an FPS counter; render scale, FOV), CROSSHAIR and GAMEPLAY (mouse sensitivity, 80% out of the box; body censor, on out of the box; manual bolt). ESC backs out.
- **Sound in the world:** everything that happens away from you (shots, blasts, hits, blood, reloads, casings) is heard from where it happens: quieter, duller and later the further off it is, and panned to the side it came from. Most things lose about 25 dB between arm's length and 20 m; gunfire and explosions carry much further (a rifle at 80 m is about 30 dB down on your own).
- **Footsteps** are recorded, walking and running, on whatever's underfoot: concrete (facility, street), grass (forest, jungle), sand (desert), carpet (backrooms), wood (crates and platforms), and snow, ready for a winter map.
- **Blood** is heard, all of it recorded, and on what it lands on: hard ground (concrete, tile, stone, wood) or soft (carpet, sand, grass, earth, snow). Drops landing patter; heavy or fast ones splash, and so does anything on a wall; an artery spurts with the heartbeat, and opening one spurts hard; pools growing are heard spreading; and the nearest few bodies bleeding hard keep going, a sustained spurt while an artery jets a stream, or a pour from a stump or a body emptying out. Your own body makes none of it.
- **Groans:** an enemy who goes down for good (a leg gone or dead, or too much blood lost) and is still awake has a two-in-five chance to groan; one killed outright has a one-in-five chance, unless the head came off or they already groaned while down: one of 21 recorded takes, heard from where they lie, played out to the end even if they die partway through.
- **Your own gunfire** has its own chain in the mix: every shot ducks everything else (music, wind, footsteps, the world) almost to silence, and it swells back after.
- **Stamina:** ten seconds of sprinting from full, five seconds to get it all back; run it dry and you can't sprint again until it's back to a third. The bar sits under HEALTH.
- **Bodies hit the floor like sandbags:** a fallen or stumbling body's heavy parts (hips, chest, shoulders, head, knees) each slam down with a deep, dead thump, the shush and slap of a full sack, and a second settling thud from a hard one, as loud as the fall was hard.
- **Blood soaks into soft floors:** on carpet, grass, earth and sand it's a dull stain, not a wet sheen, and it takes on the floor's weave (darker in the dark fibres, thinner on the light tufts); hard floors and walls keep the shine.
- **A body goes quiet:** five seconds after an enemy dies its blood stops making noise (spurts, pours, splashes, drips), all but the pools it is still spreading; a groan already started still plays to the end.
- **Spent cases** lie where they land for half a minute, then shrink away.
- **Sound:** every sound is levelled against the others (guns loudest, then hits, reloads, casings, gear and footsteps), and everything but gunfire comes out a hair higher or lower each time. The mix ducks a touch under your own shots and running strides. Gear, aiming and reloads use recorded gun-handling and cloth foley, cut up and mixed fresh each time. Spent cases fly out of the port and bounce, each knock heard from where it lands: carpet, sand or earth sounds soft, concrete and tile hard, crates both, and walls always a hard tick. Shotguns load with a first-shell sound and a different one for each after it; bolt actions work a recorded bolt, and the Garand pings out its clip on the last round. All weapon handling and kit noise is recorded foley (only footsteps are synthesized).
- **Sound test:** the SOUND TEST button on the title screen has a labelled button for every sound in the game (with the bodycam mic on or off, and a repeat), to hunt down ones that sound wrong.
  - **Red dots** (M4A1, HK416, MK18, SCAR-L, AK-12): the dot is drawn at infinity, so it sits where the gun really points. The gun isn't locked to your face: it sways, breathes and kicks, and the dot drifts in the glass with it. Rounds go where the dot is.
  - **Scopes** (SVD 4×, L85 SUSAT 4×, AUG 1.5×): the eyepiece shows the scene magnified, with its own reticle (the PSO chevron, the AUG ring, the SUSAT post), dark at the rim and blacking out if your eye's off its axis. The glass sits back inside a flared eyepiece bell.
- **Look sway:** the gun lags a turn a touch and rolls into it, then settles (less on the sights).
- **Mantling:** press Space at a waist- or chest-high block (walking into one doesn't climb it), or catch an edge in a jump, and you haul yourself up: the gun swings out of the way, your off hand plants on the top and the view dips toward it.
- **Middle click:** let go with your off hand (or take hold again). Guns are held in both hands by default, melee weapons in one.

**The view**
- **Bodycam:** the only way the game is seen. It renders at about 720p and goes through a fake JPEG pass, so you get 8x8 compression blocks and smeared colour. There's a fisheye lens (the camera sees 20° wider to make up for it), colour fringing, wobbling lines, scanlines, grain, the faintest darkening in the corners, a washed-out grade, a REC timestamp, and a sway with every step. As your health runs low the camera gets worse: bigger compression blocks, coarser colour, the picture down to 360 lines, and the colour pushed harder. The camera trails your aim a little, so the gun leads and the view catches up. The sound goes through a tinny body mic: thin, clipped and squashed flat.
- **Censor bodies** (OPTIONS): corpses and severed pieces are pixellated out with a big-tile mosaic, the way released footage is. Bodies hidden behind walls are left alone.
- **Dying:** there's no slow motion and no camera pulling out. You stay on the chest camera as your body goes down, with one loud slam when it hits the ground. You groan, and your blood is heard for the only time (while you live it's silent). A thin ringing in the ears rises slowly while the rest of the sound sinks under it, and the picture comes apart: bigger blocks, coarser colour, the resolution dropping to 180 lines. After six seconds it cuts to black and silence.
- **Weapon models:** every gun and melee weapon is built from shaped parts: side profiles with rounded corners, turned barrels and suppressors, and rounded boxes, instead of plain blocks. The urinals stay as they were.
- **Viewmodel:** guns are carried low and in toward the middle of the chest. Your arms and gun are drawn in their own pass, so they never poke through walls.
- **Motion blur:** turning the camera smears the picture the way a real camera's exposure does. On by default; MOTION BLUR toggles it.
- **Screen shake:** shots, hits and blasts shake the camera hard. J turns it off.
- **Recoil:** every shot punches the camera hard up and sideways. Long guns, from the hip or on the sights, are driven back into the shoulder and fought level; pistols flip up.
- **Crosshair:** a dot between two brackets, showing where the rounds actually go. When it's dynamic, the brackets open while you shoot, wider the longer you hold the trigger, and close again when you stop. It's hidden on the sights. K toggles it and J toggles screen shake; colour, size, solid or hollow fill, and dynamic on/off are under OPTIONS.
- **Field of view:** the camera FOV and the viewmodel FOV each have a slider under OPTIONS. Out of the box the camera is 80° (65° on an ultrawide) and the viewmodel 75°; the crosshair starts white, hollow, dynamic and at half size, with an 8 px dot.

**Reloading:** every gun has a magazine and spare rounds, shown bottom right as *in the gun / spare*. R reloads, and an empty gun reloads by itself once you let go of the trigger. A gun you put away is topped up from its spare rounds. A magazine reload is all on screen: the gun comes up and cants over, your off hand pulls the magazine (the empty drops to the floor), goes down to the pouch, brings a fresh one back and slaps it in, then reaches over and racks the action if the gun ran dry (which takes longer). Tube-fed shotguns, the SKS, the M79 and the bolt actions load **one round at a time**; you see each round or shell pushed in by hand. Pull the trigger to stop partway and fire what's loaded. You can't aim down the sights while reloading. A gun you already carry shows up as a box of its rounds instead: walk over it and they're yours. Between waves you scrape together at least two spare loads for each gun you carry. Enemies reload too.

**Bolt actions** work the bolt by themselves after each shot: your hand goes to the handle and runs it back and forward. With **MANUAL BOLT** on (OPTIONS), you click again to cycle the bolt before the next shot.

**Waves:** enemies come in through doors in the outer walls and find their way round the walls inside. Weapon pickups glow faintly red, and float and spin around the arena, along with a medkit or two, and enemies sometimes drop one when they die. Walk over a medkit to heal 45% of your health and close every wound; it's only picked up when you're hurt. Clear a wave and the next one pours in.

**You** have one health pool, four times what it takes to put an enemy down through the body, and medkits are the only way to get it back. You don't bleed out, your limbs don't give out, and nothing knocks you down: you stay on your feet until you die. A stun gun or taser doesn't drop you either: for a few seconds you're slowed right down and the gun jerks about in your hands, so aiming is hard.

**Enemies** shot through the head usually (60% of the time) take a few blind, stumbling steps before they drop.

## Linux on Wayland (KDE etc.)

A plain Wayland window gets no real mouse lock on some desktops (the cursor runs off into other
monitors). Play through gamescope instead: install it (`sudo dnf install gamescope`) and start the game
with `./bleedout-gamescope.sh` from the install folder. It runs at your primary monitor's size and refresh
rate (override with `BLEEDOUT_W`, `BLEEDOUT_H`, `BLEEDOUT_HZ`). Started normally on Wayland, the game
falls back to edge aim: the cursor's place aims, pushing into the screen edges turns the view.

## Music
Pick a folder of your own music under OPTIONS · MUSIC (title screen or pause menu). In the desktop app the folder is remembered between launches, and RESCAN picks up files you add later. Subfolders are included, and mp3, wav, ogg, flac, m4a, aac and opus all play. Tracks shuffle. M skips to the next one.

The music is part of the room. When nothing's happening it plays quietly through a thin, boxy "ceiling speaker". When fighting starts it swells to full range, dry and up front, then settles back a few seconds after the last shot. Each room's reverb is built from its size, kept short and low in the mix. Sound effects share the same reverb, and run through saturation and a hard compressor so gunshots and hits land with weight: a snap, a deep thump and a gritty body, with bone crunch for what they hit. Blood itself makes no sound.

## Arsenal
75 weapons:
- **Pistols:** pistol, Glock, M1911, Five-seveN, silenced pistol, Desert Eagle, revolver, Automag, Luger, P38, Webley, C96 Broomhandle
- **SMGs:** Uzi, SMG, UMP, CQB, Thompson, MP40, PPSh-41 (drum), M3 Grease Gun, Sten
- **Rifles:** M16 (3-round burst), Steyr AUG, L85, StG 44
- **Semi-auto rifles:** SKS, M14, Mini-14, SVD Dragunov, M1 Garand, M1 Carbine, SVT-40, G43
- **Bolt actions:** Mosin-Nagant, Kar98k, Lee-Enfield SMLE, Springfield M1903, Arisaka, Obrez
- **ARs:** AR-15, M4, HK416, Mk18, SCAR-L
- **Kalashnikovs:** AK-47, AKM, AK-74, AKS-74U, AK-12, AK-103, Type 56, Zastava M70, RPK
- **Shotguns:** shotgun, Saiga-12, Ithaca 37, Trench 97
- **Heavy:** M60, minigun (spins up), flamegun, BAR, Lewis gun, MG42
- **Explosives:** RPG, grenade launcher, M79, suicide bomb
- **Melee:** baseball bat, knife, baton, axe, urinal
- **Special:** railgun, jetpack

Enemies are bullet sponges to the body: about 13 pistol rounds to the torso, with slower bleeding from body wounds. The fight lasts and the ragdolls stay in play. Headshots still kill in one, and limbs still break and come off. A head that comes off doesn't fly off whole: it bursts into shards of skull and lumps of bloody grey matter that scatter, slap down and leave smears. Explosions gib and scorch. Fire spreads between bodies and chars them. The stun gun is a contact weapon: jab it into someone and their muscles lock up, then it needs 3 seconds to recharge. The railgun goes through everyone in line. A forceful hit shatters the urinal, and it breaks twice, losing chunks each time, before it is left as a plain blunt weapon. That works when it's swung or thrown.

## Systems
- **Active ragdolls** (`src/body.js`): each character is a Verlet skeleton driven toward procedural poses by PD muscles. Only the balance muscles (trunk and feet) act on the world. Limb muscles are internal: they push back on the body as hard as they pull, so a falling body moves under gravity and momentum alone and isn't dragged into the floor. Enemies stand and walk on physics (`src/balance.js`, in the spirit of SIMBICON and capture-point control). Planted legs prop the hips up with limited strength. Feet stick by static friction. Each step is placed where the capture point says the body can be caught. Walking is controlled falling. The trunk is held upright, and turning is a real twist of the body. Nothing animates the legs, so a shove makes them backpedal, stagger or go over depending on how hard it was. Walk into one and keep pushing and it backs off, then falls. A shot leg is weaker: it sags under load and is hurried off of, so they limp, and the hit hunches them over the wound. Jumps, mantles, ropes and drops hand over to the kinematic controller. Characters keep their balance, stagger and step to recover, throw their arms out to break a fall, clutch their wounds, writhe where they lie, shoot from the ground, and get back up. They go limp as they lose blood.
- **Physiology** (enemies): each wound has its own bleed rate and clots over time. Arterial wounds pulse with a heart rate that climbs as blood volume drops, then fails. Enemies lose consciousness, then bleed out.
- **Clothing**: characters get randomized outfits to suit the map: camo shirts and trousers (woodland, tiger stripe, desert), helmets, boonie hats, shemaghs, hoodies, jeans, hazmat suits, headbands, bandanas, respirators, beanies, caps, fedoras, shades, goggles, gloves and vests. Hats and eyewear can be knocked off by force on the upper body. The higher and harder the hit, the likelier they fly, and they come off as loose props. Respirators come off only from a direct hit to the head. Headbands and bandanas never come off.
- **Dismemberment**: severed limbs and heads become separate pieces that keep their stumps bleeding.
- **Blood** (`src/blood.js`): wounds, severed stumps and exit holes shoot streams: chains of simulated drops drawn as ribbons, which arc, waver and pulse with the heartbeat. Some wounds (most arteries) keep pumping a jet for a few seconds, even from a corpse. Your own wounds don't spray in first person. Blood also runs down the skin from each wound: it creeps whichever way is downhill for that limb right now, crosses joints onto the next limb, changes course when the body falls or turns over, and drips off the lowest point (a hanging hand, an elbow, the jaw). Loose droplets are the spatter around them. Both paint onto tiled canvas layers on the floor and walls. Rounds leave holes: chipped craters in walls, floors, cover and platforms (900 at a time, oldest reused first), and torn red wounds on bodies that move with them. It forms pools, runs down walls as drips, gets soaked up by clothing, leaves bloody footprints, and smears when bodies are dragged.

## Credits

- Ricochets (`assets/sfx/ric01-14.ogg`): cut from "R18-10 Classic Western Ricochets" by Craig Smith on Freesound (sound 486071).
- Gun handling (`assets/sfx/handling_*.ogg`): "A pistol being moved around and handled w/ foley" (725400), "A pistol or revolver being holstered/unholstered, 3 takes" (755986) and "A rifle stock being unfolded, full sequence" (719242) by serutonin-deprivd on Freesound.
- Cloth (`assets/sfx/cloth.ogg`): "Cloth Foley 3" by pepossum on Freesound (798839).
- Casings: "Gun shells on carpet 2" by Black Snow (145549), "Empty bullet casings falling on the floor" by Ruben Uitenweerde (486162), "Shotgun shell" by thompsonman (107342), on Freesound.
- Shotgun loading (`assets/sfx/shotgun_first.ogg`, `shotgun_next.ogg`): first shell and every shell after, cut by the project from "Load Shotgun 5" by drinkingwindgames on Freesound (789646).
- Garand clip ping (`assets/sfx/garand_ping.ogg`): "An M1 Garand clip being ejected w/ ping" by serutonin-deprivd on Freesound (725398).
- Bolt action (`assets/sfx/bolt.ogg`): supplied by the project owner.
- Groans (`assets/sfx/groan1-21.ogg`): supplied by the project owner.
- Blood (`assets/sfx/blood_*.ogg`: spurts, pools, splashes, pours and drips, each for hard ground and for cloth, cut up by the project): supplied by the project owner.
- Footsteps (`assets/sfx/step_*.ogg`, each step cut out of the take): "Footsteps on concrete" by florianreichelt (459964), "Footsteps Grass 3" by d-ryro (674335), "Footsteps Carpet" by lewisemmott5 (732573), "Footsteps_Sneakers on wood" by speedygonzo (235718), "Snow footsteps outside recording" by nimlos (432285), "Foley_Footsteps_Desert boots_Sand" by mossy4 (388289), on Freesound.
