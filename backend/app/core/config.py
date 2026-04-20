from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    project_name: str = "internal-markdown-system"
    admin_username: str = "admin"
    admin_password: str = "change-me"
    secret_key: str = "change-this-secret-key-before-hosting-this-app"
    token_expire_minutes: int = 720
    database_url: str = "sqlite:///./internal_markdown.db"

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
