# floppybird-unity

A small 3D flappy-bird-style game made in Unity while learning the engine. The
bird flies forward on its own. Press **Space** to flap upward, steer through the
gaps between obstacles, and score a point for each gap you clear. Touching
anything restarts the level.

The game also has a browser version in [`web/`](web/), rebuilt in
[Three.js](https://threejs.org/) from the Unity scene. It needs no Unity
install or licence. See [Play in the browser](#play-in-the-browser).

![The browser version](web/screenshot.jpg)

## Controls

| Action | Keyboard | Gamepad |
|---|---|---|
| Flap | Space | Joystick button 3 |

In the browser version you can also click or tap to flap.

These come from the `Jump` input in Unity's Input Manager (*Edit → Project
Settings → Input Manager*).

## How it works

The game is a single scene, `Assets/floppy/level1.unity`, driven by three scripts
in `Assets/floppy/`:

| Script | What it does |
|---|---|
| `Bird.cs` | Pushes the bird's `Rigidbody` forward every frame, adds an upward force when `Jump` is pressed, and caps its speed at `topSpeed`. Hitting any collider reloads `level1`. Passing through a trigger tagged `Score` adds one point. |
| `RandomCube.cs` | At startup, spawns `levelWidth` copies of `obstacle.prefab` (10 by default) along the Z axis. They are spaced `minDistance` to `maxDistance` apart, at heights between `minHeight` and `maxHeight`. |
| `ScoreUI.cs` | Writes `Score : N` to a UI `Text` every frame. |

You can tune `thrust`, `acceleration`, `topSpeed`, the spawn distances and
heights, and `levelWidth` in the Inspector without touching code.

## Getting started

1. Install [Unity Hub](https://unity.com/download) and a current Unity editor.
   Unity 6 LTS is the target.
2. Clone the repository:
   ```bash
   git clone https://github.com/Paul1205/floppybird-unity.git
   ```
3. In Unity Hub, choose **Add → Add project from disk** and select the cloned folder.
4. Open `Assets/floppy/level1.unity` and press **Play**.

> **Upgrade note:** the project was last saved in Unity 5.6.0f3. Its original
> UnityScript (`.js`) code was ported to C# so newer editors can compile it, but
> it has not yet been opened, upgraded and play-tested in a current editor. On
> first open, Unity converts the project and asks to upgrade it. If a component
> in `level1` shows *Missing script*, or the flight feels different from before,
> that comes from the upgrade. Physics changed a lot between 5.6 and Unity 6,
> and `Bird` applies its forces in `Update`, so frame rate affects how it flies.

## Project layout

```
Assets/
  floppy/                       The game: scene, obstacle prefab, scripts
  SailCharacterPack/            Third-party character pack (models, animations, demo scene)
  Standard Assets/Toon Shading/ Unity's legacy toon shaders
  TL_Grass_02/                  Grass textures
  Hand Painted Grass Texture/   Grass texture
  New Terrain*.asset            Terrain data
ProjectSettings/                Unity project settings
web/                            Browser version (Three.js): index.html, main.js, assets, vendor
```

## Play in the browser

`web/` is a static site, so any web server works. To play it locally:

```bash
cd web
python3 -m http.server 8000
```

Then open http://localhost:8000. Opening `index.html` directly from disk
doesn't work, because browsers block module scripts loaded from `file://`.

`.github/workflows/pages.yml` publishes `web/` to GitHub Pages whenever
something under `web/` changes on `main`. Turn it on once under
*Settings → Pages → Build and deployment → Source: GitHub Actions*.

**What was carried over from Unity.** The values were read from the Unity
project files, not estimated:

- **Bird:** the Sail Character Pack seagull with its *Fly* animation, converted to
  glTF from the pack's Blender source. It keeps the toon shading from
  `Seagull.mat` (texture, grey tint and the "toony lighting" ramp), the
  capsule collider, mass 1.5, gravity −9.81 and the 0.02 s physics step.
- **Camera:** attached to the bird at (18.29, 1, 0), looking sideways, FOV 60.
- **Obstacles:** `obstacle.prefab` with two 1×30×1 cubes, a 6 m gap, the same
  two grass materials, the "Score" trigger, and the gold sparkle particles.
  `RandomCube` spacing is 5–10 m and gap heights are 3–19 m.
- **World:** the flat 500 m terrain with grass tiled every 15 m, starting 50 m
  behind and to the side of the start. The edge where the grass ends is in the
  original too. Directional light at (50°, −30°), warm white, with shadows.
  Score text in Arial 14 at the same spot.

**What is different:**

- **Speed.** In `level1` the bird has acceleration 10000 and top speed 15000.
  That is a constant forward acceleration of about 133 m/s², and the speed cap
  is never reached, so the bird crosses the level in about a second. The
  browser version defaults to acceleration 450 (about 6 m/s²) and top speed 8.
  Add `?original` to the URL to play with the exact Unity values, including
  the original obstacle layout and the level that ends after 10 obstacles.
- **Easier layout.** In Unity, gaps are 5–10 m apart at any height from 3 to
  19 m, so a gap 16 m above the previous one can come 5 m later, which is
  close to impossible. By default gaps are 9–15 m apart, the first one is
  farther from the start, and each gap is at most 4 m higher or lower than the
  one before.
- **Endless level.** By default obstacles keep coming and the ground moves with
  the bird. In Unity the level stops after 10 obstacles.
- **Flap strength** is fixed at the value Unity gives at 60 fps (+4.44 m/s).
  In Unity it depended on the frame rate, because `Bird` applied it in `Update`.
- **Sky.** Unity's default procedural skybox is approximated with a gradient,
  matched by eye.
- **No toon outline.** The seagull's outline shader offsets by clip-space depth,
  which is close to zero under the reversed depth buffer Unity 5.5+ uses on
  Direct3D 11. On Windows the original almost certainly showed no outline, so
  none is drawn.

Three.js 0.187.0 is included in `web/vendor/three/` (MIT licence), so the page
loads nothing from other sites.

## Building

To build the Unity version, use *File → Build Profiles* (*Build Settings* in older editors). `level1` is the
only scene in the build list. Put build output under `em-build/` or `Build/`.
Both are ignored by git.

## Credits

- **Sail Character Pack** by Zak Reynolds ([zakjr.com](http://www.zakjr.com)).
  See `Assets/SailCharacterPack/Readme.txt`.
- **Toon Shading** from Unity's Standard Assets.
- **[Three.js](https://threejs.org/)** (MIT) for the browser version.
- Grass textures in `TL_Grass_02/` and `Hand Painted Grass Texture/` are
  third-party assets. Check their original licences before you redistribute them.
