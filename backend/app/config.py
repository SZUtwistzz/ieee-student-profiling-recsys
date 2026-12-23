import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    db_host: str = os.getenv("DB_HOST", "127.0.0.1")
    db_port: int = int(os.getenv("DB_PORT", "3306"))
    db_user: str = os.getenv("DB_USER", "ieee_app")
    db_password: str = os.getenv("DB_PASSWORD", "ieee_app_2026")
    db_name: str = os.getenv("DB_NAME", "ieee_profiling_recsys")
    jwt_secret: str = os.getenv("JWT_SECRET", "ieee-honors-db-lab04-secret-2026")
    jwt_algorithm: str = "HS256"
    jwt_expire_hours: int = 24


settings = Settings()
