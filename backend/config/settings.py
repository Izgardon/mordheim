import os
from datetime import timedelta
from pathlib import Path
from typing import Any

import dj_database_url
from corsheaders.defaults import default_headers
from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv

from config.proxies import num_proxies

# Load environment variables from .env file
load_dotenv()


def _env_bool(name: str, default: bool) -> bool:
    raw_value = os.environ.get(name)
    if raw_value is None:
        return default
    return raw_value.strip().lower() in {"1", "true", "yes", "on"}


BASE_DIR = Path(__file__).resolve().parent.parent

DEBUG = _env_bool("DJANGO_DEBUG", False)

# SECRET_KEY also signs JWTs and password-reset tokens, so production must never
# fall back to a known value, nor use a short one (SEC-01; Django's check --deploy
# asks for 50 characters). Local dev (DEBUG on) gets a fixed throwaway key.
_DEV_SECRET_KEY = "dev-only-insecure-secret-key-do-not-use-in-production"
SECRET_KEY_MIN_LENGTH = 50
SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", "")
if not SECRET_KEY or SECRET_KEY in {"dev-secret-key", _DEV_SECRET_KEY}:
    if not DEBUG:
        raise ImproperlyConfigured("DJANGO_SECRET_KEY must be set to a unique value when DJANGO_DEBUG is off.")
    SECRET_KEY = _DEV_SECRET_KEY
elif not DEBUG and len(SECRET_KEY) < SECRET_KEY_MIN_LENGTH:
    raise ImproperlyConfigured(
        f"DJANGO_SECRET_KEY must be at least {SECRET_KEY_MIN_LENGTH} characters when DJANGO_DEBUG is off."
    )

allowed_hosts = os.environ.get("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1,0.0.0.0,backend")
ALLOWED_HOSTS = [host for host in allowed_hosts.split(",") if host]

# A bearer-token API: no sessions, messages or CSRF cookie (INFRA-CQ-03). staticfiles serves the browsable API's CSS
# and JS locally.
INSTALLED_APPS = [
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.staticfiles",
    "corsheaders",
    "rest_framework",
    "rest_framework_simplejwt",
    "apps.core.apps.CoreConfig",
    "apps.campaigns.apps.CampaignsConfig",
    "apps.restrictions.apps.RestrictionsConfig",
    "apps.items.apps.ItemsConfig",
    "apps.races.apps.RacesConfig",
    "apps.skills.apps.SkillsConfig",
    "apps.spells.apps.SpellsConfig",
    "apps.special.apps.SpecialConfig",
    "apps.logs.apps.LogsConfig",
    "apps.users.apps.UsersConfig",
    "apps.warbands.apps.WarbandsConfig",
    "apps.trades.apps.TradesConfig",
    "apps.realtime.apps.RealtimeConfig",
    "apps.battles.apps.BattlesConfig",
    "apps.bestiary.apps.BestiaryConfig",
    "apps.hirelings.apps.HirelingsConfig",
    "apps.notifications.apps.NotificationsConfig",
    "apps.bounties.apps.BountiesConfig",
    "apps.warband_templates.apps.WarbandTemplatesConfig",
    "apps.exploration.apps.ExplorationConfig",
    "apps.plots.apps.PlotsConfig",
    "apps.scenarios.apps.ScenariosConfig",
    "apps.campaign_presets.apps.CampaignPresetsConfig",
    "apps.workshop.apps.WorkshopConfig",
    "apps.push.apps.PushConfig",
    "apps.accolades.apps.AccoladesConfig",
]

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    # Content ETags + 304s for unchanged GET responses (see apps.core.middleware).
    "django.middleware.http.ConditionalGetMiddleware",
    "apps.core.middleware.ApiRevalidateMiddleware",
    "django.middleware.common.CommonMiddleware",
    # No session, CSRF, authentication or message middleware: DRF authenticates each request from its bearer token,
    # and every view is a DRF view, which is exempt from CSRF (INFRA-CQ-03)
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
            ],
        },
    }
]

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

# Keep connections open between requests: production reaches Neon (London) from
# Render (Frankfurt), and a fresh TLS + auth handshake costs several round trips.
# Health checks drop connections that died while idle (e.g. Neon autosuspend).
DB_CONN_MAX_AGE = int(os.environ.get("DB_CONN_MAX_AGE", "600"))

# Database configuration for Neon
if os.environ.get("DATABASE_URL"):
    DATABASES = {
        "default": dj_database_url.config(
            default=os.environ.get("DATABASE_URL"),
            conn_max_age=DB_CONN_MAX_AGE,
            conn_health_checks=True,
        )
    }
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.postgresql",
            "NAME": os.environ.get("POSTGRES_DB", "mordheim"),
            "USER": os.environ.get("POSTGRES_USER", "postgres"),
            "PASSWORD": os.environ.get("POSTGRES_PASSWORD", "postgres"),
            "HOST": os.environ.get("POSTGRES_HOST", "db"),
            "PORT": os.environ.get("POSTGRES_PORT", "5432"),
            "CONN_MAX_AGE": DB_CONN_MAX_AGE,
            "CONN_HEALTH_CHECKS": True,
        }
    }

# Neon's "-pooler" endpoint is PgBouncer in transaction mode: a session-level
# server-side cursor (.iterator()) or prepared statement can land on a different
# server connection mid-use, so both are disabled there.
_default_db = DATABASES["default"]
if "-pooler" in str(_default_db.get("HOST", "")):
    _default_db["DISABLE_SERVER_SIDE_CURSORS"] = True
    _default_db["OPTIONS"] = {**(_default_db.get("OPTIONS") or {}), "prepare_threshold": None}

REST_FRAMEWORK: dict[str, Any] = {
    # SimpleJWT's bearer tokens, refused once their session key is no longer the user's (SEC-05)
    "DEFAULT_AUTHENTICATION_CLASSES": ("apps.users.services.tokens.SessionKeyJWTAuthentication",),
    "DEFAULT_PERMISSION_CLASSES": ("rest_framework.permissions.IsAuthenticated",),
    # The auth limits are loose per address, since a table of players shares one, and tight per email (BUG-55)
    "DEFAULT_THROTTLE_RATES": {
        "auth_login_minute": "30/min",
        "auth_login_email_minute": "10/min",
        "auth_login_email_hour": "30/hour",
        "auth_register_hour": "20/hour",
        "auth_register_day": "50/day",
        "auth_password_reset_hour": "20/hour",
        "auth_password_reset_email_hour": "3/hour",
        "auth_password_reset_confirm_hour": "20/hour",
        "auth_refresh_minute": "60/min",
        "auth_sso_start_minute": "20/min",
        "auth_sso_callback_minute": "20/min",
        "auth_account_user": "5/min",
        "feedback_report_user": "3/min",
        "feedback_report_ip": "10/min",
        "campaign_chat_user": "12/min",
        "campaign_chat_ip": "60/min",
        "battle_write_user": "60/min",
        "battle_write_ip": "240/min",
        "trade_write_user": "20/min",
        "trade_write_ip": "60/min",
        "push_write_user": "30/min",
        "public_share_ip": "120/min",
    },
}

# Production answers JSON only: the browsable API stays a local convenience (INFRA-CQ-03)
if not DEBUG:
    REST_FRAMEWORK["DEFAULT_RENDERER_CLASSES"] = ("rest_framework.renderers.JSONRenderer",)

# The throttles' client address: RATE_LIMIT_NUM_PROXIES, else 1 (Render's proxy) with DEBUG off (config/proxies.py)
rate_limit_num_proxies = num_proxies(os.environ, DEBUG)
if rate_limit_num_proxies is not None:
    REST_FRAMEWORK["NUM_PROXIES"] = rate_limit_num_proxies

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(days=1),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=30),
    # Each refresh answers a new 30-day refresh token, so a session lasts while it's used (AUTH-TWEAK-03). No
    # blacklist: the session key ends sessions instead (apps.users.services.tokens)
    "ROTATE_REFRESH_TOKENS": True,
}

# Sign-in loads the user's account (its session key) in the user query
AUTHENTICATION_BACKENDS = ["apps.users.backends.AccountBackend"]

AUTH_PASSWORD_VALIDATORS = [
    {
        # The username is the email, so comparing both would only name the username (AUTH-CQ-04 b)
        "NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator",
        "OPTIONS": {"user_attributes": ("email", "first_name")},
    },
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.CommonPasswordValidator",
    },
    {
        "NAME": "django.contrib.auth.password_validation.NumericPasswordValidator",
    },
]

LANGUAGE_CODE = "en-us"
TIME_ZONE = "UTC"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"

RATE_LIMIT_ENABLED = _env_bool("RATE_LIMIT_ENABLED", True)

# The throttles' counters, per gunicorn worker (so a limit is at most doubled with 2 workers); room for many
# addresses and emails before culling starts evicting real histories (SEC-04)
CACHES: dict[str, dict[str, Any]] = {
    "default": {
        "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
        "LOCATION": "rate-limit",
        "OPTIONS": {"MAX_ENTRIES": 10_000},
    },
    # Catalogue list bodies (PERF-13, apps/core/catalogue/cache.py): keyed on catalogue versions read from the
    # database, so a per-worker cache serves nothing stale. Its own alias, so culling never drops rate-limit counts.
    "catalogue": {
        "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
        "LOCATION": "catalogue-lists",
        "TIMEOUT": 60 * 60,
        "OPTIONS": {"MAX_ENTRIES": 300},
    },
}

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

cors_origins = os.environ.get("CORS_ALLOWED_ORIGINS", "http://localhost:5173")
CORS_ALLOWED_ORIGINS = [origin for origin in cors_origins.split(",") if origin]
# Trade writes name the sender's Pusher socket, so its own events skip it (ECON-PERF-02); gold-moving writes carry a
# request key, so a retry after a lost answer is answered again (services/request_keys.py)
CORS_ALLOW_HEADERS = (*default_headers, "x-pusher-socket-id", "idempotency-key")

# Render terminates TLS at its proxy and forwards the original scheme.
if not DEBUG:
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SECURE_HSTS_SECONDS = int(os.environ.get("SECURE_HSTS_SECONDS", str(60 * 60 * 24 * 30)))
    # No cookie is set today; these stay so a later one (an httpOnly refresh cookie, say) starts secure
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True

# Not applicable behind Render: onrender.com is a shared domain (no HSTS
# subdomains/preload) and Render's proxy already redirects HTTP to HTTPS.
# W003 (no CsrfViewMiddleware): nothing authenticates by cookie, and every view is a DRF view, exempt from CSRF.
SILENCED_SYSTEM_CHECKS = ["security.W003", "security.W005", "security.W008", "security.W021"]

_DEV_FRONTEND_URL = "http://localhost:5173"
FRONTEND_URL = os.environ.get("FRONTEND_URL", _DEV_FRONTEND_URL)

# Social sign-in (SSO). A provider with either value blank is left out of the sign-in page entirely
# (apps.users.sso.registry), so a half-configured deploy shows no dead button. Secrets come from the environment
# only, and are never sent to a browser: the code-for-token exchange happens on this server.
GOOGLE_OAUTH_CLIENT_ID = os.environ.get("GOOGLE_OAUTH_CLIENT_ID", "")
GOOGLE_OAUTH_CLIENT_SECRET = os.environ.get("GOOGLE_OAUTH_CLIENT_SECRET", "")
DISCORD_OAUTH_CLIENT_ID = os.environ.get("DISCORD_OAUTH_CLIENT_ID", "")
DISCORD_OAUTH_CLIENT_SECRET = os.environ.get("DISCORD_OAUTH_CLIENT_SECRET", "")

# Whether this deploy offers social sign-in at all, by the same rule the registry applies to each provider
# (apps.users.sso.registry.is_configured), which settings cannot import because it reads settings.
SSO_CONFIGURED = bool(
    (GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET) or (DISCORD_OAUTH_CLIENT_ID and DISCORD_OAUTH_CLIENT_SECRET)
)

DEFAULT_FROM_EMAIL = os.environ.get("DEFAULT_FROM_EMAIL", "no-reply@example.com")
RESEND_API_KEY = os.environ.get("RESEND_API_KEY", "")
PASSWORD_RESET_EMAIL_SUBJECT = os.environ.get("PASSWORD_RESET_EMAIL_SUBJECT", "Reset your password")
FEEDBACK_REPORT_TO_EMAIL = os.environ.get("FEEDBACK_REPORT_TO_EMAIL", "")
PASSWORD_RESET_TIMEOUT = int(os.environ.get("PASSWORD_RESET_TIMEOUT", "3600"))

# FRONTEND_URL addresses the password-reset links and the social sign-in redirect URI the providers are given
# (apps.users.services.sso), so it must be the real site once either is on: a deploy left on the local default
# would mail players localhost links and send them there after they signed in. With email and SSO both off no code
# reads it, so a deploy that has configured neither is not stopped over a value nothing uses.
if not DEBUG and (RESEND_API_KEY or SSO_CONFIGURED):
    if FRONTEND_URL == _DEV_FRONTEND_URL or not FRONTEND_URL.startswith("https://"):
        raise ImproperlyConfigured(
            "FRONTEND_URL must be the site's https:// address when email or social sign-in is configured."
        )

# Once email is on, the sender must be real too, not the local fallback (BUG-56). Resend's shared resend.dev
# sender is refused as well: it delivers only to the Resend account's own address, so no player would get a link.
if not DEBUG and RESEND_API_KEY:
    sender_domain = DEFAULT_FROM_EMAIL.strip().rstrip(">").rpartition("@")[2].strip().lower()
    if "@" not in DEFAULT_FROM_EMAIL or sender_domain.endswith(("example.com", "resend.dev")):
        raise ImproperlyConfigured(
            "DEFAULT_FROM_EMAIL must be an address on Resend's verified domain when RESEND_API_KEY is set."
        )

PUSHER_APP_ID = os.environ.get("PUSHER_APP_ID", "")
PUSHER_KEY = os.environ.get("PUSHER_KEY", "")
PUSHER_SECRET = os.environ.get("PUSHER_SECRET", "")
PUSHER_CLUSTER = os.environ.get("PUSHER_CLUSTER", "")
PUSHER_TIMEOUT_SECONDS = int(os.environ.get("PUSHER_TIMEOUT_SECONDS", "3"))
# Set only for a self-hosted Pusher-compatible server (local dev uses soketi via docker-compose).
PUSHER_HOST = os.environ.get("PUSHER_HOST", "")
PUSHER_PORT = int(os.environ.get("PUSHER_PORT", "443"))
PUSHER_USE_TLS = _env_bool("PUSHER_USE_TLS", True)

# Phone notifications (Web Push, apps.push): off unless all three are set, and then offered in Account. The key pair
# comes from `manage.py vapid_keys` (both base64url: the public key is the browser's applicationServerKey, the
# private key never leaves this server); the subject is the mailto: address push services may write to about it.
VAPID_PUBLIC_KEY = os.environ.get("VAPID_PUBLIC_KEY", "").strip()
VAPID_PRIVATE_KEY = os.environ.get("VAPID_PRIVATE_KEY", "").strip()
VAPID_SUBJECT = os.environ.get("VAPID_SUBJECT", "").strip()
PUSH_TIMEOUT_SECONDS = int(os.environ.get("PUSH_TIMEOUT_SECONDS", "5"))

# Half a push configuration would offer nothing and look like a working deploy, so production refuses it: a key
# without the other, or keys without a mailto: subject (which push services require).
if not DEBUG and (VAPID_PUBLIC_KEY or VAPID_PRIVATE_KEY or VAPID_SUBJECT):
    if not (VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY and VAPID_SUBJECT.startswith("mailto:")):
        raise ImproperlyConfigured(
            "VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT (a mailto: address) must be set together."
        )

# Error reporting (config/telemetry.py): off unless POSTHOG_API_KEY is set; then crashes go to PostHog's EU servers.
POSTHOG_API_KEY = os.environ.get("POSTHOG_API_KEY", "").strip()
POSTHOG_HOST = os.environ.get("POSTHOG_HOST", "https://eu.i.posthog.com").strip()
if POSTHOG_API_KEY:
    from config.telemetry import posthog_client, strip_personal

    POSTHOG_MW_CLIENT = posthog_client(POSTHOG_API_KEY, POSTHOG_HOST)
    POSTHOG_MW_PROPERTIES_MAP = strip_personal
    POSTHOG_MW_CAPTURE_TRACING_HEADERS = False
    MIDDLEWARE.append("posthog.integrations.django.PosthogContextMiddleware")
    REST_FRAMEWORK["EXCEPTION_HANDLER"] = "posthog.integrations.drf.exception_handler"

# Pusher/Resend calls run on a background thread after commit (apps.core.dispatch).
# The test runner turns this on so dispatched calls run inline and deterministically.
EXTERNAL_DISPATCH_SYNC = False

# Warnings and errors go to stdout, which Render's log collects: with DEBUG off, a 500's traceback used to reach no
# handler at all (INFRA-CQ-01). django.request logs a 4xx at WARNING and a 5xx, with its traceback, at ERROR.
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {"plain": {"format": "%(levelname)s %(name)s: %(message)s"}},
    "handlers": {
        "stdout": {
            "class": "logging.StreamHandler",
            "stream": "ext://sys.stdout",
            "formatter": "plain",
            "level": "WARNING",
        }
    },
    "root": {"handlers": ["stdout"], "level": "WARNING"},
    "loggers": {"django.request": {"handlers": ["stdout"], "level": "WARNING", "propagate": False}},
}

MIGRATION_MODULES = {
    "realtime": None,
}

# Blanks Resend/Pusher credentials and blocks outbound network calls during tests.
TEST_RUNNER = "config.test_runner.NoNetworkTestRunner"
