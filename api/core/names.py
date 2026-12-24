"""Name keys of user-created names (R24): labels, "Otro" subcategories and habit titles."""

import re
import unicodedata

_SPACES = re.compile(r"\s+")


class InvalidNameError(ValueError):
    """The name has a digit or a character that is neither a letter nor a space."""


def clean_display_name(text: str) -> str:
    """The name as shown: the user's casing, trimmed, inner spaces collapsed to one."""
    return _SPACES.sub(" ", text).strip()


def _strip_marks(char: str) -> str:
    if char == "ñ":
        return char
    return "".join(c for c in unicodedata.normalize("NFD", char) if unicodedata.category(c) != "Mn")


def name_key(text: str) -> str:
    """Lowercase, accents and diaeresis stripped (ñ kept), single spaces.

    Raises InvalidNameError on digits or special characters instead of
    dropping them, so the user sees why the name was refused.
    """
    cleaned = clean_display_name(unicodedata.normalize("NFC", text)).lower()
    if any(not (char.isalpha() or char == " ") for char in cleaned):
        raise InvalidNameError(text)
    return "".join(_strip_marks(char) for char in cleaned)
