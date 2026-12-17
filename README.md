# Felgen-Trader

A German comic browser game: build rims from five parts, pimp your customers' lowriders,
haggle over the price, win the Pimp-Cup at the Saturday Bounce-Off, and buy the house
before the developer Sterling Lux does.

Plain JavaScript and CSS, built with [Vite](https://vite.dev). No framework, no backend;
the save game lives in the browser (localStorage).

## Run it

```bash
npm install
npm run dev        # http://127.0.0.1:8731
npm run build      # writes dist/
npm run preview    # serves dist/ on http://127.0.0.1:8733
```

Add `?slot=name` to the address for a separate save slot.

## Layout

- `index.html`: the page skeleton
- `src/main.js`: the whole game (state, scenes, shop, workbench, haggling, Bounce-Off, sound)
- `src/style.css`: all styles
- `public/art`, `public/audio`, `public/fonts`: pictures, music, sounds and the font, copied as they are

## Deploy

`.github/workflows/deploy.yml` builds and publishes to GitHub Pages on every push to `main`
(once, on GitHub: Settings → Pages → Source: GitHub Actions).

## Credits

Every sound, track, font and art source is listed with its author, link and license in
[CREDITS.md](CREDITS.md) and in the game under **Credits**.
