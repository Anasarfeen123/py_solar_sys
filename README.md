# Solar System Sandbox

A small gravity simulator in Python and Pygame. Add planets, press play and see whether they orbit, drift away or crash into each other.

<p align="center"><img src="assets/demo.png" width="560" alt="Planets tracing their paths around a star"></p>

## Run it

You need Python 3.9 or newer.

```bash
git clone https://github.com/Anasarfeen123/py_solar_sys.git
cd py_solar_sys
pip install -r requirements.txt
python main.py
```

It opens fullscreen and **paused**, with a star and two planets. Press <kbd>Space</kbd> to start.

## Controls

| Input | Action |
|---|---|
| <kbd>Space</kbd> | Pause or resume |
| Click | Add a planet |
| <kbd>Shift</kbd> + click | Add a planet in a circular orbit around the star |
| Scroll | Zoom |
| Right or middle drag | Move the view |
| <kbd>K</kbd> / <kbd>L</kbd> | Speed time up / slow it down |
| <kbd>F</kbd> | Switch fullscreen on or off |
| <kbd>Q</kbd> | Quit |

## How it works

Every body pulls on every other one with Newtonian gravity. When two collide they merge into a bigger one, and their momentum is conserved. Sizes, masses and distances are chosen to be fun to watch and aren't to scale.

The physics is in `planetarybody.py`; the window and controls are in `main.py`.

## Ideas for later

- Drag to throw a planet
- Black holes and supernovas
- Bouncing instead of merging
- Saving and loading your own systems
