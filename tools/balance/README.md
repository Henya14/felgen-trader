# Balance dataset

`games.csv`: 611 whole games played by bots (one row each). Every game had its own random setting of all dials (`BAL` in `src/main.js`), its own skill and play style.

- `python3 -I tools/balance/analyse.py tools/balance/games.csv` shows which dial shifts what. Nothing to install.
- `collect.mjs` plays more games (usage in the file). It loads all processor cores; use fewer workers to keep the machine usable.
- Try one setting by hand: `?text&bal=gamble:1.2,odds:.05`. Normal players always get the built-in values.

Rows belong to the game as it was when they were played (2026-12-18). After a bigger rule change, collect a new file instead of adding to this one.
