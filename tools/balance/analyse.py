#!/usr/bin/env python3
"""Which dial shifts what? Reads games.csv (collect.mjs) and fits one model per result.

    python3 -I tools/balance/analyse.py tools/balance/games.csv

win is fitted with a logistic regression and shown as the change of the win chance (points) when a dial goes from the lowest to
the highest value that was tried; the other results with a linear one. Every game had its own random setting of all dials, so the
effects can be read side by side. "+-" is the 95 % range: an effect smaller than that may be luck.
Plain Python on purpose, nothing to install."""
import csv, math, sys

DIALS = dict(pay=(.75, 1.25), rent=(.7, 1.3), polish=(.5, 1.6), crate=(.6, 1.5), dealer=(.6, 1.5), wage=(.5, 1.8), safe=(.5, 1.6),
             gamble=(.5, 1.5), window=(.4, 1.1), odds=(-.12, .15), weak=(0, .12), keke=(0, .2), kekep=(0, .3), mo=(0, .5),
             gap=(300, 700), popcorn=(0, 40), rival=(-15, 15))
SKILL = (.3, 1)


def solve(A, B):
    """Inverse of A times B, and the inverse itself (Gauss-Jordan)."""
    n = len(A)
    M = [A[i][:] + [1.0 if i == j else 0.0 for j in range(n)] for i in range(n)]
    for c in range(n):
        p = max(range(c, n), key=lambda r: abs(M[r][c]))
        M[c], M[p] = M[p], M[c]
        d = M[c][c]
        M[c] = [x / d for x in M[c]]
        for r in range(n):
            if r != c and M[r][c]:
                f = M[r][c]
                M[r] = [x - f * y for x, y in zip(M[r], M[c])]
    inv = [row[n:] for row in M]
    return [sum(inv[i][j] * B[j] for j in range(n)) for i in range(n)], inv


def features(g):
    """Dials and skill scaled to 0..1, so a coefficient is 'lowest to highest'; style and crew as yes/no."""
    x = [1.0]
    for k, (lo, hi) in DIALS.items():
        x.append((float(g[k]) - lo) / (hi - lo))
    x.append((float(g['skill']) - SKILL[0]) / (SKILL[1] - SKILL[0]))
    for s in ('haendler', 'zocker', 'perfekt', 'sparer'):
        x.append(1.0 if g['style'] == s else 0.0)
    for c in ('moKeke', 'parts', 'show'):
        x.append(1.0 if g['crew'] == c else 0.0)
    return x


NAMES = ['base', *DIALS, 'skill', 'trader', 'gambler', 'perfectionist', 'saver', 'crew:Mo+Keke', 'crew:parts', 'crew:show']


def linear(X, y):
    n = len(X[0])
    A = [[sum(r[i] * r[j] for r in X) + (1e-6 if i == j else 0) for j in range(n)] for i in range(n)]
    b, inv = solve(A, [sum(r[i] * v for r, v in zip(X, y)) for i in range(n)])
    res = sum((v - sum(a * c for a, c in zip(r, b))) ** 2 for r, v in zip(X, y)) / max(1, len(X) - n)
    return b, [1.96 * math.sqrt(max(0, res * inv[i][i])) for i in range(n)]


def logistic(X, y):
    n, b = len(X[0]), [0.0] * len(X[0])
    for _ in range(30):
        P = [1 / (1 + math.exp(-max(-30, min(30, sum(a * c for a, c in zip(r, b)))))) for r in X]
        A = [[sum(p * (1 - p) * r[i] * r[j] for r, p in zip(X, P)) + (1e-3 if i == j else 0) for j in range(n)] for i in range(n)]
        step, inv = solve(A, [sum(r[i] * (v - p) for r, v, p in zip(X, y, P)) - 1e-3 * b[i] for i in range(n)])
        b = [x + s for x, s in zip(b, step)]
        if max(map(abs, step)) < 1e-6:
            break
    slope = sum(p * (1 - p) for p in P) / len(P)  # average steepness: turns log-odds into points of win chance
    return b, [1.96 * math.sqrt(inv[i][i]) for i in range(n)], slope


def main():
    G = [g for g in csv.DictReader(open(sys.argv[1])) if not g['error'] and g['end']]
    X = [features(g) for g in G]
    win = [float(g['win']) for g in G]
    print(f'{len(G)} games, {100 * sum(win) / len(win):.0f} % won')
    b, e, s = logistic(X, win)
    print('\nWIN CHANCE, dial from lowest to highest value (points)')
    for i in sorted(range(1, len(b)), key=lambda i: -abs(b[i])):
        rng = DIALS.get(NAMES[i])
        sure = '*' if abs(b[i]) > e[i] else ' '
        print(f'{sure} {NAMES[i]:15}{100 * b[i] * s:+6.0f} +-{100 * e[i] * s:3.0f}   {f"{rng[0]} .. {rng[1]}" if rng else ""}')
    for key, title in (('fri1', 'CASH ON THE FIRST FRIDAY ($)'), ('avgprice', 'LIMIT OF A CUSTOMER WHO BUYS ($)'), ('talk', 'LIMIT AFTER THE TALK (% of the start)'), ('away', 'CUSTOMERS SENT AWAY')):
        rows = [(x, float(g[key])) for x, g in zip(X, G) if g[key] != '']
        b, e = linear([r[0] for r in rows], [r[1] * (100 if key == 'talk' else 1) for r in rows])
        print(f'\n{title}, only effects that are no luck')
        for i in sorted(range(1, len(b)), key=lambda i: -abs(b[i])):
            if abs(b[i]) > e[i]:
                print(f'  {NAMES[i]:15}{b[i]:+8.1f} +-{e[i]:.1f}')
    print('\nHOW GAMES END by skill')
    for lo, hi in ((.3, .5), (.5, .7), (.7, .85), (.85, 1.01)):
        L = [g['end'] for g in G if lo <= float(g['skill']) < hi]
        print(f'  {lo:.2f}-{min(hi, 1):.2f}  n {len(L):4}  ' + '  '.join(f'{k} {100 * L.count(k) / max(1, len(L)):.0f} %' for k in ('house', 'race', 'cup', 'broke')))


main()
