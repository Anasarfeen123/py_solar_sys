<div align="center">

# Marble Universe

A solar system you can mess with. It starts with the planets where they are today. Then you throw in marbles, stars and black holes, and gravity does the rest.

[![Try it in your browser](https://img.shields.io/badge/Try%20it%20in%20your%20browser-a84b00?style=for-the-badge)](https://anasarfeen123.github.io/py_solar_sys/)

[![Licence: MIT](https://img.shields.io/badge/licence-MIT-59636e)](LICENSE)

![Glass marbles circling the Sun on a teal rubber sheet, with a dotted line showing where a new one will go](docs/screenshot.png)

</div>

## What you can do

- **Tap** an empty spot to add a marble in orbit, or **drag and let go** to throw one. Dots show where it will go.
- **Tap a marble** to see its orbit in days and kilometres, change its weight, follow it or remove it.
- **Try a ready-made system:** Jupiter as a star, a passing star, two suns, or three stars chasing each other in a figure of eight.
- **Choose what crashes do:** marbles join up or bounce off.
- **Copy a link** that opens your system exactly as it is.

| Key | Action |
|---|---|
| <kbd>Space</kbd> | Pause or play |
| <kbd>K</kbd> / <kbd>L</kbd> | Faster / slower |
| <kbd>+</kbd> / <kbd>-</kbd>, arrows | Zoom, move |
| <kbd>Delete</kbd> | Remove the chosen marble |

## What's real and what isn't

**Real:** every marble pulls on every other with Newton's gravity. The planets start from [JPL's approximate orbits](https://ssd.jpl.nasa.gov/planets/approx_pos.html), with real masses, distances and speeds. The tests check that:

- Earth lines up with Mars, Jupiter, Saturn and Neptune on the days it really did, to within 1°
- each planet's year is within 1.5% of the real one
- after running for 10 years, Mercury to Saturn are within 2° of where JPL's orbits put them

**Not real:** the marbles are hugely oversized, so crashes happen far too easily. Everything is flat, there are no moons, and nothing follows Einstein. The dents in the sheet are only a picture of gravity.

## How it works

Plain JavaScript with no dependencies.

| File | What it does |
|---|---|
| `site/physics.js` | Gravity, orbits and crashes. It takes smaller steps when marbles pass close together. |
| `site/scenes.js` | Planet data, ready-made systems and share links |
| `site/draw.js` | The sheet, marbles and trails |
| `site/app.js` | Mouse, touch, keys and buttons |

```bash
git clone https://github.com/Anasarfeen123/py_solar_sys.git
cd py_solar_sys
python3 -m http.server -d site     # then open http://localhost:8000
npm test
```

## The Python original

This began as a small Pygame sandbox, which is still in [`desktop/`](desktop).

```bash
cd desktop
pip install -r requirements.txt
python main.py
```

It opens fullscreen and paused. <kbd>Space</kbd> starts it, a click adds a planet, <kbd>Shift</kbd> + click adds one in orbit, and <kbd>Q</kbd> quits.

## Credits

Made by Anas Arfeen. [MIT licensed](LICENSE). The font is Baloo 2, under the SIL Open Font License.
