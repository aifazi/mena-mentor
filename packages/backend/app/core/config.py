import re
from pydantic_settings import BaseSettings
from typing import List


class Settings(BaseSettings):
    # Application
    APP_NAME: str = "MENA MENTOR"
    ENVIRONMENT: str = "development"
    DEBUG: bool = False
    DB_ECHO: bool = False
    
    # CORS
    CORS_ORIGINS: List[str] = ["http://localhost:3000", "http://localhost:3001", "http://localhost:8000"]
    CORS_ORIGIN_REGEX: str = r"https?://[^/]+(:\d+)?$"
    
    # Database
    DATABASE_URL: str = "postgresql+asyncpg://postgres:postgres@localhost:5433/mena_mentor"
    
    # Redis
    REDIS_URL: str = "redis://localhost:6379/0"
    
    # JWT
    SECRET_KEY: str = "your-secret-key-min-32-characters-long"
    JWT_ALGORITHM: str = "HS256"
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    SUPER_ADMIN_ACCESS_TOKEN_EXPIRE_MINUTES: int = 5

    GOOGLE_CLIENT_ID: str = ""
    GOOGLE_CLIENT_SECRET: str = ""
    MICROSOFT_CLIENT_ID: str = ""
    MICROSOFT_CLIENT_SECRET: str = ""
    OAUTH_REDIRECT_BASE_URL: str = "http://localhost:8001"
    JWT_REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    
    # Storage (S3)
    S3_BUCKET: str = "mena-mentor-documents"
    S3_REGION: str = "us-east-1"
    S3_ENDPOINT: str = "http://minio:9000"
    AWS_ACCESS_KEY_ID: str = "minioadmin"
    AWS_SECRET_ACCESS_KEY: str = "minioadmin"
    S3_PATH_STYLE: bool = True
    
    # Email (SMTP)
    SMTP_HOST: str = "mailpit"
    SMTP_PORT: int = 1025
    SMTP_USERNAME: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM: str = "noreply@menamentor.com"
    SMTP_USE_TLS: bool = False
    
    # SMS (Textbelt for dev, configurable for prod)
    TEXTBELT_API_KEY: str = ""
    SMS_PROVIDER: str = "textbelt"
    
    # Search
    TYPESENSE_HOST: str = "localhost"
    TYPESENSE_PORT: int = 8108
    TYPESENSE_API_KEY: str = ""
    
    # Cookies
    COOKIE_DOMAIN: str = ""
    COOKIE_SECURE: bool = False  # set to True in production via .env
    COOKIE_SAMESITE: str = "lax"
    ACCESS_TOKEN_COOKIE_NAME: str = "access_token"
    REFRESH_TOKEN_COOKIE_NAME: str = "refresh_token"
    CSRF_COOKIE_NAME: str = "csrf_token"
    
    # Jitsi Meeting
    JITSI_APP_SECRET: str = "your-secret-key-min-32-characters-long"
    JITSI_URL: str = "https://localhost:8443"
    JITSI_APP_ID: str = "mena_mentor"

    # Cloudflare / DNS
    CLOUDFLARE_API_TOKEN: str = ""
    CLOUDFLARE_ZONE_ID: str = ""
    ROOT_DOMAIN: str = "saas.aifazi.net"

    # Frontend
    FRONTEND_URL: str = "http://localhost:3001"

    # Sentry
    SENTRY_DSN: str = ""
    
    class Config:
        env_file = ".env"
        case_sensitive = True


settings = Settings()
