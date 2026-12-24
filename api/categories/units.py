"""Default minimum and target per unit and polarity (life-area-tree.md, "Suggested values").

Values are in the unit's base unit. A missing pair (energy, money, and the
quit side of steps, distance, pages and words) means the user enters them.
"""

from typing import NamedTuple

from core.enums import MeasureUnit, Polarity


class Suggestion(NamedTuple):
    minimum: int
    target: int
    serving: int | None = None


U = MeasureUnit
DEFAULT_SUGGESTIONS: dict[tuple[str, str], Suggestion] = {
    (U.YES_NO, Polarity.BUILD): Suggestion(1, 1),
    (U.YES_NO, Polarity.QUIT): Suggestion(1, 0),
    (U.TIMES, Polarity.BUILD): Suggestion(1, 3),
    (U.TIMES, Polarity.QUIT): Suggestion(3, 0),
    (U.MINUTES, Polarity.BUILD): Suggestion(15, 30),
    (U.MINUTES, Polarity.QUIT): Suggestion(120, 60),
    (U.MILLILITERS, Polarity.BUILD): Suggestion(1500, 2000),
    (U.MILLILITERS, Polarity.QUIT): Suggestion(500, 0),
    (U.GRAMS, Polarity.BUILD): Suggestion(100, 150),
    (U.GRAMS, Polarity.QUIT): Suggestion(50, 25),
    (U.STEPS, Polarity.BUILD): Suggestion(6000, 8000),
    (U.METERS, Polarity.BUILD): Suggestion(2000, 3000),
    (U.PAGES, Polarity.BUILD): Suggestion(10, 20),
    (U.WORDS, Polarity.BUILD): Suggestion(300, 500),
}


def default_suggestion(unit: str, polarity: str) -> Suggestion | None:
    return DEFAULT_SUGGESTIONS.get((unit, polarity))
