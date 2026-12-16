# floppybird-unity

A small 3D flappy-bird-style game made in Unity while learning the engine. The
bird flies forward on its own. Press **Space** to flap upward, steer through the
gaps between obstacles, and score a point for each gap you clear. Touching
anything restarts the level.

## Controls

| Action | Keyboard | Gamepad |
|---|---|---|
| Flap | Space | Joystick button 3 |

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
```

## Building

Use *File → Build Profiles* (*Build Settings* in older editors). `level1` is the
only scene in the build list. Put build output under `em-build/` or `Build/`.
Both are ignored by git.

## Continuous integration

`.github/workflows/build.yml` builds the game for Linux, Windows and WebGL on
every push to `main`, on every pull request, and on demand from the **Actions**
tab. It uses [GameCI's Unity Builder](https://github.com/game-ci/unity-builder).
Each build is uploaded as an artifact named `floppybird-<platform>` and kept for
14 days.

Unity has to be activated in CI, so the workflow needs three repository secrets
(*Settings → Secrets and variables → Actions → New repository secret*):

| Secret | Value |
|---|---|
| `UNITY_EMAIL` | The email address of your Unity account |
| `UNITY_PASSWORD` | Your Unity account password |
| `UNITY_LICENSE` | The full contents of your `Unity_lic.ulf` licence file |

To get `Unity_lic.ulf`, sign in to Unity Hub on your own computer with an active
licence (Personal is fine). Then copy the file from:

- Windows: `C:\ProgramData\Unity\Unity_lic.ulf`
- macOS: `/Library/Application Support/Unity/Unity_lic.ulf`
- Linux: `~/.local/share/unity3d/Unity/Unity_lic.ulf`

Until these secrets are set, every run fails at its first step with a message
naming the missing ones.

The Unity version is pinned by `UNITY_VERSION` at the top of the workflow
(currently `6000.3.30f1`, Unity 6.3 LTS). GameCI has no images for the project's
original 5.6, so each run upgrades the project in batch mode before it builds.
After you upgrade the project locally and commit it, set `UNITY_VERSION` to the
version in `ProjectSettings/ProjectVersion.txt`.

## Credits

- **Sail Character Pack** by Zak Reynolds ([zakjr.com](http://www.zakjr.com)).
  See `Assets/SailCharacterPack/Readme.txt`.
- **Toon Shading** from Unity's Standard Assets.
- Grass textures in `TL_Grass_02/` and `Hand Painted Grass Texture/` are
  third-party assets. Check their original licences before you redistribute them.
