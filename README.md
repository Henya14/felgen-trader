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

**Mechanics lab:** open the game with `?lab` (or press **🧪 Minispiele** in the top bar) to play every minigame on its own:
a whole customer, the hydraulics beat, the Sprüche-Battle, haggling, a crate, the workbench, the evening, the full Bounce-Off,
or only its hop or switch round. Pick the week, set quality and batteries. It runs the game's own code and never touches your save.

## Layout

- `index.html`: the page skeleton
- `src/main.js`: the whole game (state, scenes, shop, workbench, haggling, Bounce-Off, sound)
- `src/style.css`: all styles
- `public/art`, `public/audio`, `public/fonts`: pictures, music, sounds and the font, copied as they are

## Deploy

`.github/workflows/deploy.yml` builds and publishes to GitHub Pages on every push to `main`
(once, on GitHub: Settings → Pages → Source: GitHub Actions).

## Credits

Every file that isn't our own code says where it comes from, in three places:
a README in its folder, [CREDITS.md](CREDITS.md) (the full list with links and license checks), and the in-game **Credits** screen.

| Folder | What | From | License |
|---|---|---|---|
| [`public/art/`](public/art/README.md) | All character pictures (customers, VIPs, crew, Pops, Lil' Spin, Sterling Lux) | Made with **Gemini** (Google) from our prompts | Our own |
| [`public/audio/`](public/audio/README.md) | Music | Kevin MacLeod (incompetech.com), Of Far Different Nature, jkfite01 (all CC-BY); MintoDog, omfgdude, Joth (CC0); Colt_Fingaz, HarmonixHub (Pixabay) | CC-BY 3.0/4.0, CC0, Pixabay Content License |
| [`public/audio/`](public/audio/README.md) | Sound effects and horns | Freesound authors: sevenbsb, nick121087, clubmydia+, Krizin, csnmedia, simkiott, sdroliasnick, magnuswaker, sramse, kirbydx, Breviceps, AmishRob, bone666138 (CC-BY), Mastersoundboy2005, inplay, mcpable, pfranzen, florianreichelt, MoldyMelodies, TheFlakesMaster, exotonestudio, mokasza (CC-BY), zar.265, tonsil5, Snapper4298 | CC0, two CC-BY 4.0 |
| [`public/fonts/`](public/fonts/README.md) | Font "Luckiest Guy" | Astigmatic | Apache 2.0 |
| `src/` | Code, cars, rims, comic words, street stage, synthesized sounds | Written with **Claude** (Anthropic) | Our own |

Each track and sound, with its exact credit line and link, is in [`public/audio/README.md`](public/audio/README.md).

## License

The code is under the [MIT License](LICENSE). The media in `public/` are not: each file keeps its own license, listed in the README of its folder and in CREDITS.md.

**Media licenses are separate from the code.** The two Pixabay tracks (`m_shop_lowrider`, `m_shop_gfunk`) are under the [Pixabay Content License](https://pixabay.com/service/license-summary/): they ship here as part of the game and may not be redistributed on their own. Every other asset keeps the license listed for it.
