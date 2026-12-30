# 👁️🎄 Holiday Screens (Halloween Eyeballs)

Turn three screens into one big, living holiday decoration. Pick the theme in the control panel:

- **🎃 Halloween**: three giant eyeballs that watch your guests.
- **🎄 Christmas**: one snowy world seen through all three screens, with Santa, reindeer, a Yule log and plenty of surprises. [More below](#the-christmas-theme).
- **🐘 White Elephant mode**: draws who picks the next present, with a drum roll. [More below](#white-elephant-gift-exchange).

![The Christmas village, Yule log, forest and market across three screens](docs/christmas.jpg)

## Halloween

![Preview of the three screens and some of the specials](docs/preview.jpg)

- **Each monitor is one eye**: `/L`, `/C`, `/R`. They're realistic WebGL eyeballs with procedural irises, bloodshot veins, wet corneal reflections, and lids that blink, squint and follow the gaze.
- **They behave as a group**. The server looks at a shared point in the room and every eye converges on it from its own position, each with its own reaction delay. Most of the time they drift slowly around the room. Now and then one darts somewhere fast and the others "notice" a beat later. They take turns glancing at each other, wander off on their own, then snap back into eerie unison.
- **About every 5 minutes, something special happens.** There are 34 specials: demon eyes, hellfire, a bat swarm that flies across all three screens, a jack-o'-lantern face made of the three monitors, writing on the wall, googly eyes, and more (full list below).
- **About every 45 seconds there's a smaller quirk**, one of 22: a wink, a double take, side-eye at a guest, a fly buzzing past, a blink wave. The iris palette also changes every 15 minutes or so, so even after a couple of hours there's still something new.
- **The server runs the show.** Everything the auto-director does can also be triggered from the control panel (`/control`) or the HTTP API, so later you can wire it to buttons, Home Assistant, a motion sensor, or anything else.
- **One small container.** Node.js with zero npm dependencies, no build step. Images are published to `ghcr.io` for amd64 and arm64 (Raspberry Pi works as the server).

---

## Quick start

```bash
docker run -d --name eyeballs --restart unless-stopped \
  -p 8080:8080 -p 8443:8443 -v eyeballs-data:/data \
  ghcr.io/richunclecody/halloween-eyeballs:latest
```

Or, with Docker Compose, use the included [`compose.yaml`](compose.yaml): `docker compose up -d`.

Then, on the computer(s) driving the monitors:

| Monitor | Open |
|---|---|
| left   | `http://<server>:8080/L` |
| centre | `http://<server>:8080/C` |
| right  | `http://<server>:8080/R` |

Click once on each screen to go fullscreen (or press **F**). Open `http://<server>:8080/control` on your phone to run the show. `http://<server>:8080/wall` shows all three eyes side by side, which is handy for testing on one screen.

> If the package is private, run `docker login ghcr.io` first, or make it public under
> GitHub → your profile → Packages → halloween-eyeballs → Package settings.

### One computer with three monitors

Run the container on that computer and open three browser windows: `http://localhost:8080/L`, `/C` and `/R`. Drag one onto each monitor and press **F** in each. Because it's `localhost`, the screen wake lock works without any extra steps.

Chrome kiosk mode puts each window straight onto a monitor with no browser chrome. Each window needs its own `--user-data-dir`:

```bash
chrome --kiosk --new-window --user-data-dir=/tmp/eyeL --window-position=0,0 http://localhost:8080/L
```

```bash
chrome --kiosk --new-window --user-data-dir=/tmp/eyeC --window-position=1920,0 http://localhost:8080/C
```

```bash
chrome --kiosk --new-window --user-data-dir=/tmp/eyeR --window-position=3840,0 http://localhost:8080/R
```

### Several computers

Run the container on any machine on the network (one of the three PCs is fine) and point each browser at it. The screens synchronise their clocks with the server, so they stay in lock-step even across different machines.

---

## Keeping the screens awake 💤

Each page asks the browser for a **Screen Wake Lock**, which stops the display from sleeping while the page is visible. Browsers only allow this on secure pages, which means `https://…` or `http://localhost`.

| How the screen loads the page | Wake lock |
|---|---|
| `http://localhost:8080/L` (server on the same PC) | ✅ works |
| `https://<server>:8443/L` | ✅ works. The server makes its own self-signed certificate, so click **Advanced → Proceed** once per machine |
| `http://<server-ip>:8080/L` | ⚠️ the browser blocks it. The page falls back to a hidden looping video that usually, but not always, keeps the display on |

Press **D** on any screen to see which keep-awake method is active. The control panel shows it for every screen too.

To be sure, also turn off display sleep on the machines driving the monitors:

- **Windows**: `powercfg /change monitor-timeout-ac 0` and `powercfg /change standby-timeout-ac 0`
- **macOS**: run `caffeinate -d` in a Terminal while the show runs, or set System Settings → Lock Screen → "Turn display off" → Never
- **Linux (X11)**: `xset s off -dpms`. GNOME: `gsettings set org.gnome.desktop.session idle-delay 0`
- **Chrome on plain http**: you can also tell Chrome to treat the server as secure:
  `--unsafely-treat-insecure-origin-as-secure=http://192.168.1.50:8080 --user-data-dir=/tmp/eyes`

---

## The Christmas theme

Choose **🎄 Christmas** at the top of the control panel. The three screens become windows onto one scene, placed the way your real screens hang, so Santa really does leave the big screen and turn up on the small one.

- **Four scenes**, changing every 10 minutes or so: a **snowy village** by a frozen pond, a **Yule log** living room (real filmed flames, a tree, a cat that breathes in its sleep, and milk and cookies), a **reindeer forest** with a cabin, and a **Christmas market** with a tall tree on the square and a carousel that turns.
- **Always moving**: every string of lights is live, the fire lights the room, snow falls at several depths and lands behind the houses, and the weather drifts between flurries, clear skies, snowfall and northern lights.
- **24 specials** (about one every 5 minutes): 🎅 `santa` · 🌕 `moonride` · 🚂 `express` · 🦌 `herd` · 🌌 `aurora` · ❄️ `snowfight` · 🌨️ `blizzard` · 🎆 `fireworks` · 🐧 `penguins` · 🎁 `giftdrop` · 🛸 `ufo` · 👁️ `eyes` (guess who's back) · 🎄 `lightshow` · 💡 `message` · 📅 `countdown` · 🍪 `gingerdash` · ⛄ `snowmen` · 💂 `nutmarch` · 🐘 `elephant` · 🥛 `cookies` · 🔥 `magicfire` · 🚃 `toytrain` · 🧝 `mantelelves` · 🕯️ `storytime`
- **12 quirks** (about one every 45 seconds): 🌠 `shootingstar` · 💨 `gust` · 🔴 `farsleigh` · 🪟 `whowindow` · 🐧 `icepenguin` · 🧝 `elfpeek` · ✨ `twinkle` · 🔌 `shortout` · 🎇 `embers` · 🐈 `catnap` · 🍪 `mousedash` · 🕯️ `candlepuff`

If you play something by hand that belongs in another scene, the show goes there first.

### Screen sizes and positions

The **Screens** card in the control panel holds the real size, shape and position of each screen, in inches or centimetres. Drag the screens on the little map, or type the two distances a tape measure gives you: the sideways gap from the centre screen's edge, and how far a side screen's top is below the centre screen's bottom edge (negative if they overlap). Then turn on the **alignment pattern** and nudge until the lines and circles run straight from one screen to the next.

The side screens hang where the foreground is, so they show a somewhat wider view than the centre screen. The **Side screens zoomed out** slider sets how much (1× is the strict, life-size view).

It starts out set for a 65″ TV with a 32″ monitor below it on either side.

---

## White Elephant gift exchange

1. In the control panel, type everyone's names into the **White Elephant** card, one per line, and save.
2. Press **Enter White Elephant mode**. An elephant and a very large present take over all three screens, whichever theme is on.
3. Press **Draw the next name**, or call the webhook. Name tags fly out of the side screens into the box, it rattles, and 11 seconds later the lid blows off and the name is up in lights.
4. Leave the mode to go back to the theme you had.

Everybody is drawn once. The side screens show who has had a turn and who is still in the box. You can put a person back in the box, start over, or edit the list halfway through, and it all survives a restart.

**Tablet button:** open `http://<server>:8080/button` on a tablet for one big button. It starts White Elephant mode, then draws the next name, counts down with the screens, and shows who is up. Names are still added, put back and reset from the control panel. Tap **Full screen**, or add the page to the home screen, to hide the browser. With `CONTROL_TOKEN` set, open `/button?token=<token>`.

**Webhook:** `http://<server>:8080/hook/draw`, `GET` or `POST`, no body needed. It enters the mode by itself if you forgot, and answers `409` while a draw is running, so a double press never uses up a second name. If you set `CONTROL_TOKEN`, add `?token=<token>`.

---

## The control panel (`/control`)

From the control panel you can:

- Switch between Halloween and Christmas, run the White Elephant draw, and (for Christmas) choose the scene, lights and weather and set up the screens.
- Play any special or quirk, or a random one. Untick a checkbox to drop an effect from the auto rotation.
- Write your own three words across the screens ("HAPPY / BIRTHDAY / SAM").
- Tap a top-down map of the room to make every eye look at that spot, or drag to have them follow your finger.
- Set the mood (angry, suspicious, sleepy…), the gaze mode, or the iris palette.
- Change how often specials and quirks happen, or switch the auto-director off.
- Put the eyes to sleep, wake them with a start, reload every screen, and watch a live preview.

Settings are saved to `/data/config.json`, so they survive restarts.

---

## HTTP API

Every action is a `POST`. Bodies are JSON (or form-encoded). Responses are JSON.

```bash
S=http://localhost:8080

# play an effect (any special or quirk id, or "random")
curl -X POST $S/api/trigger/bats
curl -X POST $S/api/trigger/random
curl -X POST $S/api/trigger/message -H 'Content-Type: application/json' -d '{"words":["HAPPY","BIRTHDAY","SAM"]}'
curl -X POST $S/api/trigger/wink -d 'eye=L'

# stop whatever special is playing
curl -X POST $S/api/stop

# everyone look at a point in the room for 8 seconds (see "Room coordinates")
curl -X POST $S/api/look -H 'Content-Type: application/json' -d '{"x":3,"y":-0.5,"z":5,"hold":8}'

# continuous tracking, e.g. from a person detector (call ~5x per second)
curl -X POST $S/api/look -H 'Content-Type: application/json' -d '{"x":1.2,"y":0,"z":4,"ease":"track","hold":1}'

curl -X POST $S/api/blink -d 'kind=double'        # normal | slow | double | half; eyes=L,R
curl -X POST $S/api/mood  -d 'mood=angry&hold=20' # neutral relaxed wide suspicious sleepy angry sad
curl -X POST $S/api/mode  -d 'mode=conversation'  # together leader independent conversation sweep lazy alert
curl -X POST $S/api/palette -d 'palette=crimson'  # or {} for a surprise, or {"L":"ice","C":"gold","R":"toxic"}
curl -X POST $S/api/sleep                         # eyes close and stay closed
curl -X POST $S/api/wake                          # ...and snap open
curl -X POST $S/api/config -H 'Content-Type: application/json' -d '{"specialMean":180,"quirkMean":30,"auto":true,"disabled":["googly"]}'
curl -X POST $S/api/reload                        # reload every screen

# themes and Christmas
curl -X POST $S/api/theme   -d 'theme=christmas'     # or halloween
curl -X POST $S/api/scene   -d 'scene=room'          # village | room | forest | market, or {} for the next one
curl -X POST $S/api/lights  -d 'lights=candycane'    # classic warm candycane icicle evergreen sugarplum
curl -X POST $S/api/weather -d 'weather=aurora'      # flurries clear snowfall aurora
curl -X POST $S/api/config  -d 'scene=room'          # stay in one scene ("auto" to rotate again)
curl -X POST $S/api/align   -d 'on=true'             # alignment pattern
curl -X POST $S/api/layout  -H 'Content-Type: application/json' -d '{"layout":{"screens":{"C":{"diag":77}}}}'

# White Elephant
curl -X POST $S/api/elephant/names -H 'Content-Type: application/json' -d '{"names":["Alex","Sam","Grandma Jo"]}'
curl -X POST $S/api/elephant/enter                   # also: exit, reset, putback
curl -X POST $S/hook/draw                            # draw the next name

curl $S/api/state     # what's happening now, connected screens, history
curl $S/api/catalog   # every effect, mood, mode and palette id
```

If you set `CONTROL_TOKEN`, every POST needs `Authorization: Bearer <token>` (or `?token=<token>`). The control panel has a field for it.

**Room coordinates** are measured in monitor-heights, with the centre monitor at the origin: `x` runs left (−) to right (+), `y` runs down (−) to up (+), and `z` is the distance into the room. The dinner table is roughly `y = -2.5, z = 3..5`, and people sitting across the room are around `z = 4..9`.

---

## Configuration

| Env var | Default | |
|---|---|---|
| `PORT` | `8080` | HTTP port |
| `HTTPS_PORT` | `8443` | HTTPS port (`0` turns it off) |
| `TLS_CERT`, `TLS_KEY` | – | Paths to your own certificate. Without them, a self-signed one is generated and cached in `/data` |
| `TLS_HOSTS` | – | Extra hostnames/IPs for the self-signed cert, e.g. `eyes.local,192.168.1.50` |
| `THEME` | `halloween` | Theme to start with (`halloween` or `christmas`) |
| `SPECIAL_MEAN_SECONDS` | `300` | Average time between specials |
| `QUIRK_MEAN_SECONDS` | `45` | Average time between quirks |
| `PALETTE_MINUTES` | `15` | Average time between iris palette changes (light colours at Christmas) |
| `AUTO` | `true` | Auto-director on/off |
| `DISABLED` | – | Comma-separated effect ids to leave out of the rotation |
| `CONTROL_TOKEN` | – | Require a token for API actions |
| `DATA_DIR` | `/data` (`./data` outside Docker) | Where config and the generated certificate are stored |

Values saved from the control panel (`/data/config.json`) override the env defaults.

**Per-screen URL options:** `?size=0.9` changes the eye size, `?gap=0.05` sets the bezel gap between monitors (as a fraction of the monitor width, so things that fly across screens line up), and `?q=0.7` sets the render quality. The renderer also lowers its resolution automatically on slow machines.

---

## What can happen

### Specials (about one every 5 minutes, never the same one twice in a row)

| | Special | | |
|---|---|---|---|
| 😈 | Demon Awakens | `demon` | Blood-red sclera, slit pupils, angry brows, a heartbeat pulsing through all three screens while they pick out a victim |
| 🔥 | Hellfire | `hellfire` | Flames rise from the bottom of every screen, the irises turn molten, embers drift up |
| 💙 | Soulfire | `soulfire` | Cold blue spectral flames and ghostly wisps |
| 🧪 | Witch's Brew | `witchbrew` | Toxic green glow, bubbling cauldron fog, suspicious squint |
| 🐈‍⬛ | Black Cat | `cat` | Glowing cat eyes with sideways-blinking third eyelids. Then a laser dot zips across the screens and they all chase it |
| 👁️ | Possessed | `possessed` | Eyes roll back to the whites and tremble while the lights flicker, then snap down to stare at someone |
| 🌀 | Hypnosis | `hypnosis` | Synchronised spinning spiral irises, colour cycling |
| ⚫ | The Void | `void` | Pitch-black eyes with a single white pinpoint, slowly turning to stare |
| 🌌 | Cosmic Eye | `cosmic` | Galaxy irises in a starfield, with shooting stars that cross between monitors |
| 🌑 | Eclipse | `eclipse` | The pupils swallow the irises, then a blazing corona and a "diamond ring" flash |
| 🧟 | Undead | `undead` | Milky cataract eyes, droopy uneven lids, lazy wandering gaze, flies buzzing |
| 🧊 | Frozen Solid | `frozen` | Frost creeps in from the edges and the eyes freeze in place, until the ice shatters |
| ⛈️ | Thunderstorm | `storm` | Rain, lightning bolts across the whole wall, synchronised flashes. The eyes startle and pupils snap shut |
| 🦇 | Bat Swarm | `bats` | A swarm flies across all three monitors, some swooping at you, and every eye tracks the nearest bat |
| 🕷️ | Spider Drop | `spider` | A spider lowers itself on a thread in front of one eye, then a horde scurries along the bottom |
| 👻 | Ghost Passing | `ghost` | A ghost drifts across the screens, stops, and BOOs at one of the eyes |
| 🫣 | Many Eyes | `manyeyes` | The eye closes and dozens of small eyes open all over the screens, then all turn to look at the same person |
| 🩸 | Writing on the Wall | `message` | Dripping blood letters, one word per screen ("I / SEE / YOU", "TRICK / OR / TREAT", "SAVE / ME / DESSERT"…) |
| 📺 | Signal Lost | `glitch` | Haunted-TV static, tearing, colour bars, NO SIGNAL |
| 🤪 | Googly Eyes | `googly` | Comic relief: the eyes become googly eyes whose pupils bounce and jiggle with physics |
| 🎃 | Jack-o'-Lantern | `pumpkin` | The three monitors become one carved pumpkin face, with burning eyes looking out through the triangles and a candle-lit grin |
| 💀 | Skull | `skull` | One giant skull across the monitors, with red pinpoints in the sockets and chattering teeth |
| 😵‍💫 | Dizzy | `dizzy` | Faster and faster eye circles that drift out of sync, then cross-eyed with cartoon stars |
| 👀 | Pass the Glance | `domino` | Choreography: they look at each other in turn, do a blink wave, nod, shake their heads, then stare at someone |
| 🫵 | The Stare | `stare` | All three lock onto one guest and narrow slowly without blinking |
| 🩸 | Weeping Blood | `weeping` | Sad brows, reddening eyes, and blood tears running down the screens |
| ⚡ | Electric Overload | `overload` | Arcing irises, sparks, brown-outs, and a bolt that jumps across all three monitors |
| 🌈 | Fever Dream | `fever` | Rainbow kaleidoscope irises in a colour wave across the monitors, figure-eight gazes |
| 😴 | Drowsy | `drowsy` | Heavy lids, nodding off one by one, Zzz… then all three SNAP awake |
| 🌚 | Something in the Dark | `darkness` | The eyes close, the screens go black, and pairs of glowing eyes blink open all over the darkness |
| 🐙 | From the Deep | `tentacles` | Octopus pupils as tentacles rise and curl up the screens |
| 🕯️ | Candlelight | `candle` | Cosy and calm: flickering warm candlelight from below while they look over the dinner table |
| 🐺 | Full Moon | `werewolf` | A moon rises in a night sky, the eyes turn wolf-gold, then claw marks rip across all three screens |
| 🌫️ | Fog Rolls In | `fog` | Fog drifts across the monitors and a shadow figure with glowing eyes walks through it |

### Quirks (about one every 45 seconds)

😉 `wink` · 😳 `doubletake` · 👉 `neighbor` (eyes glance at each other, then look away awkwardly) · 🤨 `squint` · 😮 `widen` · 🖤 `pupils` · 🌊 `cascade` · 🥴 `crosseyed` · 🍽️ `tabletop` (what's for dinner?) · ⚠️ `startle` · 😌 `slowblink` · 🙄 `sideeye` · 🔦 `scan` · 🎯 `snap` · 🙈 `peekaboo` · 🙄 `eyeroll` · 🪰 `critter` (a fly or moth crosses the screens) · ⚡ `twitch` · 🔴 `glint` · ❤️ `heartbeat` · 🌑 `shadow` · 🥶 `shiver`

### Ambient behaviour

The director rotates through seven gaze modes every minute or two:

- **together**: shared attention
- **leader**: one eye leads and the others follow a beat later
- **independent**: each eye wanders, then they snap into unison
- **conversation**: they look at each other
- **sweep**: a searchlight scan across the room
- **lazy** and **alert**

On top of that there are micro-saccades, drift, natural blinking (in groups, in waves, or alone), pupil "breathing", and lids that follow the gaze.

---

## How it works

```
server/director.js   the show: gaze modes, blinks, quirks, specials, palettes
server/index.js      HTTP + HTTPS, static files, the JSON API, Server-Sent Events
server/tls.js        tiny self-signed certificate generator (no OpenSSL needed)
shared/catalog.js    every special/quirk/mood/palette (used by server AND browser)
public/js/main.js    a screen: clock sync, event playback, compositing, keep-awake
public/js/shader.js  the eyeball (one GLSL fragment shader)
public/js/fx/*.js    the specials and visual quirks (2-D canvas + shader parameters)

shared/layout.js     the real-world wall: screen sizes and positions
shared/christmas.js  every Christmas scene, special, quirk, light set and sky
server/christmas.js  the Christmas show (extends director.js)
server/elephant.js   the White Elephant list and draw
public/js/xmas/*.js  the Christmas screens: WebGL stage, fire, events, name draw
public/art/          the rendered artwork
art/*.py             the scripts that make it
```

- The **server** sends small timestamped commands ("eye L: dart to (3, -0.5, 5) at 12:00:01.350", "special `bats` with seed 812 starts at 12:00:04"). Commands are scheduled about 350 ms ahead.
- Each **screen** measures its clock offset to the server (NTP-style), so events land on the same frame everywhere.
- **Specials** are deterministic functions of their seed and the elapsed time. Every screen computes the same bat flight paths and draws only the part on its own monitor, so things fly continuously from one monitor to the next. A screen that joins or reloads mid-effect picks up exactly where the others are.
- If the server goes away, each eye keeps looking around and blinking on its own until it reconnects. When the server is updated, screens reload themselves automatically.

### Adding an effect

1. Add an entry to `SPECIALS` (or `QUIRKS`) in `shared/catalog.js`.
2. Implement it in one of the `public/js/fx/*.js` files with `register({ myid(api) { return { theme, gaze, lids, pupil, blink, draw, drawBg } } })`. Every hook is optional. Look at `ghost` or `bats` for an example.
3. Preview it locally with `http://localhost:8080/wall?offline=1&fx=myid` (add `&t=4.5` to freeze at 4.5 s).
4. `npm test` checks that every catalog entry has an implementation.

### Christmas artwork

Everything was modelled in code and rendered with Blender's Cycles. Each scene is one panorama rendered in separate light groups (sky, windows, each colour of string light, fire), plus a depth map, and the browser mixes them live. To make changes, `pip install bpy numpy pillow openexr` and run the scripts in [`art/`](art): `village.py` and `livingroom.py` write a multi-layer EXR that `pack.py` turns into the files in `public/art`, and `characters.py` renders the sprites.

Those renders were then made to look like photos with open models, run on a rented GPU:

- **Scenes**: `repaint.py guide` writes the picture to repaint, Z-Image Turbo with its tile ControlNet repaints it while keeping every house and tree in place, and `repaint.py import` turns the result back into the layers above.
- **The market** began as a painted picture. Qwen-Image-Edit-2511 painted it a second time with all lights off, Depth Anything V2 Small measured its depth, and `relight.py` works out the light layers from the difference.
- **Characters, flames and the carousel** were filmed with Wan 2.2, starting from a still. BiRefNet cut the characters out, and `filmed.py` finds a clean loop and packs the sprite sheet.

Every one of these models is Apache 2.0, except BiRefNet, which is MIT. The scripts also need `pip install opencv-python-headless`. If a browser can't play the fire video, the screen falls back to a computed fire.

Preview one event with `http://localhost:8080/wall?theme=christmas&offline=1&scene=village&fx=santa` (add `&t=6` to freeze it).

### Development

```bash
npm start     # http://localhost:8080
npm test
```

There's no build step and no dependencies. Node 20+ is all you need.

---

Fonts: [Lilita One](https://fonts.google.com/specimen/Lilita+One) (SIL Open Font License), [Mountains of Christmas](https://fonts.google.com/specimen/Mountains+of+Christmas) (Apache License 2.0) and [Creepster](https://fonts.google.com/specimen/Creepster) by Font Diner (SIL Open Font License, `public/fonts/Creepster-OFL.txt`).
