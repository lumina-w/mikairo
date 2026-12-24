"""Public links of the product (guide and legal pages) the PWA shows in its layout."""

from django.conf import settings

# Paths of the landing's legal pages (page/src/pages) and the guide's locale roots
# (docs/src/pages/[lang]), per supported locale.
_SITE_PATHS = {
    "es": {"terms": "/terminos", "privacy": "/privacidad", "data_protection": "/habeas-data"},
    "en": {
        "terms": "/en/terms",
        "privacy": "/en/privacy",
        "data_protection": "/en/data-protection",
    },
}


def product_links() -> dict[str, dict[str, str]]:
    """The guide, terms, privacy and data protection URLs of each locale."""
    site = settings.PRODUCT_SITE_URL.rstrip("/")
    docs = settings.CATALOG_DOCS_URL.rstrip("/")
    return {
        locale: {"guide": f"{docs}/{locale}/", **{k: f"{site}{p}" for k, p in paths.items()}}
        for locale, paths in _SITE_PATHS.items()
    }
