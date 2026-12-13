# Splitflap — Departures Board

A working amber split-flap departures board with mechanical letter flips, a clock, delay controls and a dispatch desk.

## Screenshots

### Homepage
![Homepage](./assets/screenshots/homepage.png)

### Mobile view
![Mobile view](./assets/screenshots/mobile.png)

## Live Demo
https://ayo-2010.github.io/splitflap/

## Features
- Real split-flap animation for every cell (time, destination, flight, gate, status)
- Live clock with flipping digits and pulsing colon
- Filter flights: All / On time / Delayed / Boarding / Departed
- Dispatch desk form to post new flights (time, destination, code, gate, status)
- Row actions: delay by 5 minutes, remove flight
- Mechanical sound effects (toggleable)
- Data persists in localStorage
- Responsive down to 390px
- Respects `prefers-reduced-motion`

## Controls
- **Filter buttons** — narrow the board view
- **Sound toggle** — enables mechanical click/thunk on flips
- **Post flight form** — add a new service; validates time, destination, code
- **Row buttons** — +5 min delay, × remove
- **Keyboard** — press `/` to focus the destination input

## Design Notes
- Palette: warm hall `#d7cdb9`, deep ink `#17140e`, amber `#ffb347`, teal `#195d55`, rust `#b54a2c`
- Fonts: Barlow Condensed (display), Share Tech Mono (monospace)
- Flip animation: CSS 3D transform with perspective, staggered per character
- Reduced motion: disables flip animation, shortens transitions

## Local Storage Keys
- `splitflap.flights.v1` — array of flight objects
- `splitflap.sound.v1` — boolean

## Browser Support
Modern browsers with CSS Grid, Custom Properties, Web Audio API.

## License
MIT