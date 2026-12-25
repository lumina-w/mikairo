"""Local development: DEBUG on, mail to Mailpit, plain HTTP cookies.

Hosts and origins are the registry ones of the environment standard
(engineering-standards rules/environments.json), never bare localhost.
"""

from config.settings.base import *

DEBUG = env.bool("DEBUG", default=True)
ALLOWED_HOSTS = env.list(
    "ALLOWED_HOSTS", default=["api.mikairo.localhost", "app.mikairo.localhost"]
)
SESSION_COOKIE_SECURE = False
CSRF_COOKIE_SECURE = False
CORS_ALLOWED_ORIGINS = env.list(
    "CORS_ALLOWED_ORIGINS", default=["http://app.mikairo.localhost:5174"]
)
CSRF_TRUSTED_ORIGINS = env.list(
    "CSRF_TRUSTED_ORIGINS", default=["http://app.mikairo.localhost:5174"]
)
EMAIL_BACKEND = env("EMAIL_BACKEND", default="django.core.mail.backends.smtp.EmailBackend")
# Mailpit of compose.yml (web UI at http://mail.mikairo.localhost:55402).
EMAIL_HOST = env("EMAIL_HOST", default="mailpit")
EMAIL_PORT = env.int("EMAIL_PORT", default=1025)
