"""Learning from visitors' likes and skips. Switched off, see docs/ML-PLAN.md, section 9.

It changes nothing in nextsong/ and none of its files: a learned version is a small list of orders beside them.
"""

POOL = 6  # songs behind the engine's best one whose order votes may change
CARDS = 2  # cards of a page that take part
MOST_PLACES = 2  # so far a song moves in one step
PARTS = 64  # groups of page loads
FULL = round(1000 / POOL)  # the chance of a drawn card while all songs of the pool are free, in thousandths
FIRST = 20_000  # ratings before the first step
AGAIN = 20_000  # more ratings before each later one
HOURLY, DAILY = 2, 5  # votes that count for one pair of songs
