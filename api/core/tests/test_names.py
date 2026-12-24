import pytest

from core.names import InvalidNameError, clean_display_name, name_key


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("Hidratación", "hidratacion"),
        ("  Pingüino   azul ", "pinguino azul"),
        ("Año NUEVO", "año nuevo"),
        ("Ñandú", "ñandu"),
        ("Café\tcon  leche", "cafe con leche"),
        ("Cafe\u0301", "cafe"),
    ],
)
def test_name_key(text, expected):
    assert name_key(text) == expected


@pytest.mark.parametrize("text", ["Gym 2", "Leer!", "a-b", "cafe.", "👍"])
def test_name_key_refuses_digits_and_symbols(text):
    with pytest.raises(InvalidNameError):
        name_key(text)


def test_clean_display_name_keeps_casing():
    assert clean_display_name("  Mi   Rutina ") == "Mi Rutina"
