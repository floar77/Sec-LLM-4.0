"""Sec-LLM Agent Platform Configuration."""
import secrets
from typing import Optional

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env")

    # Base
    ENV_MODE: str = "dev"
    # Leave empty in development to generate an ephemeral per-process secret.
    # Production requires an explicitly configured random secret.
    JWT_SECRET_KEY: str = ""
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480
    INITIAL_ADMIN_PASSWORD: Optional[str] = None
    # Comma-separated exact origins; never "*" together with credentials.
    CORS_ALLOW_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000"
    # Login throttling: failures per (client, username) inside the window lock the pair out.
    LOGIN_MAX_FAILURES: int = 5
    LOGIN_FAILURE_WINDOW_SECONDS: int = 300
    LOGIN_IP_MAX_FAILURES: int = 50
    # Minimum local-part length for self-service registration (admin stays at 12).
    USER_PASSWORD_MIN_LENGTH: int = 10
    # Authentication abuse controls. Set TRUSTED_PROXY_IPS when behind a reverse proxy.
    TRUSTED_PROXY_IPS: str = ""
    TRUSTED_PROXY_HOPS: int = 1
    REGISTER_MAX_PER_HOUR: int = 10
    RESEND_MAX_PER_HOUR: int = 10
    RESEND_EMAIL_COOLDOWN_SECONDS: int = 60
    # Per-user application quotas for expensive operations.
    USER_REQUEST_MAX_PER_MINUTE: int = 30
    MAX_JSON_BODY_BYTES: int = 2 * 1024 * 1024
    # Uploads: hard cap before anything is written or parsed.
    MAX_UPLOAD_BYTES: int = 20 * 1024 * 1024
    UPLOAD_ALLOWED_EXTENSIONS: str = "pdf,txt,log,json,csv,md"
    # Chat/query text is user content; keep it out of logs unless explicitly enabled.
    LOG_USER_QUERIES: bool = False

    # LLM core
    LLM_PROVIDER: str = "local"  # local or cloud

    # Cloud DeepSeek
    DEEPSEEK_API_KEY: Optional[str] = None
    DEEPSEEK_BASE_URL: str = "https://api.deepseek.com"
    DEEPSEEK_MODEL_NAME: str = "deepseek-chat"
    ABUSEIPDB_API_KEY: Optional[str] = None
    OTX_API_KEY: Optional[str] = None
    THREAT_INTEL_TIMEOUT_SECONDS: float = 4.0

    # Local Ollama
    OLLAMA_BASE_URL: str = "http://127.0.0.1:11434"
    OLLAMA_MODEL_NAME: str = "llama3:8b"
    RAG_ONLY_MAX_DISTANCE: float = 1.2
    # 安全护栏：话题域识别 + 越权拦截，关闭后 /api/chat 不再做前置检查
    SAFETY_GUARD_ENABLED: bool = True
    # 混合召回：BM25 + 向量 RRF 融合；集合超过 5000 条时自动退化为纯向量
    HYBRID_RECALL_ENABLED: bool = True
    # Optional profile path; empty uses data/rag_optimization/active.json when present.
    RAG_POLICY_PATH: Optional[str] = None

    # Database
    DATABASE_TYPE: str = "mysql"
    MYSQL_USER: str = "root"
    MYSQL_PASSWORD: str = ""
    MYSQL_HOST: str = "localhost"
    MYSQL_PORT: int = 3306
    MYSQL_DB: str = "sec_llm_db"

    # Mail (optional)
    MAIL_USERNAME: Optional[str] = None
    MAIL_PASSWORD: Optional[str] = None
    MAIL_FROM: Optional[str] = None
    MAIL_PORT: int = 587
    MAIL_SERVER: Optional[str] = None
    MAIL_FROM_NAME: str = "Sec-LLM Security Team"
    DOMAIN_URL: str = "http://localhost:3000"

    # OpenClaw Skill API Key (optional)
    SEC_LLM_SKILL_API_KEY: Optional[str] = None

    # Agent platform settings (NEW)
    AGENT_SANDBOX_IMAGE: str = "sec-llm-sandbox:latest"
    AGENT_MAX_STEPS: int = 20
    AGENT_STEP_TIMEOUT_SECONDS: int = 300
    # 规划校验失败时的重试次数（0 表示不重试）
    AGENT_PLAN_RETRIES: int = 1
    # 工具执行失败的重试次数（仅对超时/连接类临时错误生效）
    AGENT_STEP_RETRIES: int = 1
    AGENT_STEP_RETRY_BACKOFF_SECONDS: float = 0.5
    # 连续多少步失败后提前终止（0 表示不熔断）
    AGENT_MAX_CONSECUTIVE_FAILURES: int = 2
    # 熔断阈值按计划长度放大：每 N 步容忍一次连续失败（0 表示只用固定下限）
    AGENT_CIRCUIT_BREAKER_RATIO: float = 3.0
    # 失败后允许的重新规划次数（0 表示不做自我修正）
    AGENT_MAX_REPLANS: int = 1
    # 目标类型与工具不匹配时，执行前拦截（需重规划）
    AGENT_ENFORCE_TARGET_TOOL_MATCH: bool = True
    AGENT_TASK_TIMEOUT_SECONDS: int = 1800
    AGENT_MAX_CONCURRENT: int = 4
    AGENT_ALLOWED_ROLES: str = "admin"
    AGENT_MAX_ACTIVE_PER_USER: int = 2
    AGENT_TASKS_PER_HOUR: int = 20
    AGENT_BROWSER_HEADLESS: bool = True
    AGENT_DEFAULT_SCAN_MODE: str = "standard"  # standard | deep | quick
    AGENT_ALLOWED_TARGETS: str = ""  # comma-separated exact hostnames/IPs; required for production web scans
    # Server-side root that code_audit may read; empty disables filesystem auditing.
    AGENT_CODE_AUDIT_ROOT: str = ""
    AGENT_CODE_AUDIT_MAX_BYTES: int = 2 * 1024 * 1024
    # Optional recon port scan; skipped when Docker is unavailable.
    AGENT_RECON_PORTSCAN: bool = True
    # Browser tools refuse loopback/private/link-local targets unless explicitly allowed
    # (needed only for lab deployments that scan their own network).
    AGENT_ALLOW_PRIVATE_TARGETS: bool = False
    # Politeness: minimum gap between requests to the same origin (seconds).
    AGENT_MIN_REQUEST_INTERVAL_SECONDS: float = 1.0
    # Bounded crawl used for attack-surface discovery.
    AGENT_CRAWL_MAX_PAGES: int = 20
    AGENT_CRAWL_MAX_DEPTH: int = 2
    # Use an installed system browser instead of the bundled Chromium:
    # "msedge" / "chrome" (empty = Playwright's own download).
    AGENT_BROWSER_CHANNEL: str = ""
    # Authenticated scanning: where storage_state blobs live and how long they last.
    AGENT_SESSION_DIR: str = "data/sessions"
    AGENT_SESSION_TTL_SECONDS: int = 1800
    # Reproducible evidence artifacts (request/response + PoC) per session.
    AGENT_EVIDENCE_DIR: str = "artifacts/evidence"
    AGENT_EVIDENCE_RETENTION_DAYS: int = 30
    # Auto-fix PR helper stays disabled and is never exposed to the planner.
    AGENT_AUTOFIX_ENABLED: bool = False
    AGENT_POLICY_PATH: Optional[str] = None  # default: data/agent_optimization/active.json
    EMBEDDING_MODEL_PATH: Optional[str] = None
    RERANKER_MODEL_PATH: Optional[str] = None
    PROMPT_INTENT_SEMANTIC_ENABLED: bool = True
    PROMPT_INTENT_MODEL_PATH: Optional[str] = None
    PROMPT_INTENT_ATTACK_THRESHOLD: float = 0.64
    PROMPT_INTENT_MARGIN: float = 0.04

settings = Settings()

_INSECURE_JWT_SECRETS = frozenset({
    "default-unsafe-secret-key",
    "change-me-to-a-random-64-char-string",
    "your-random-64-char-secret",
    "replace-me",
    "changeme",
})


def is_production_mode(env_mode: Optional[str] = None) -> bool:
    return (env_mode if env_mode is not None else settings.ENV_MODE).strip().lower() in {
        "prod", "production"
    }


def resolve_jwt_secret(value: Optional[str] = None, env_mode: Optional[str] = None) -> str:
    """Return a safe signing secret, or fail closed for unsafe/missing production values."""
    raw = settings.JWT_SECRET_KEY if value is None else value
    secret = (raw or "").strip()
    if secret.lower() in _INSECURE_JWT_SECRETS:
        raise RuntimeError(
            "JWT_SECRET_KEY 不能使用默认值或 .env.example 中的示例占位符；"
            "请使用至少 32 字节的随机密钥。"
        )
    if secret and len(secret.encode("utf-8")) < 32:
        raise RuntimeError("JWT_SECRET_KEY 至少需要 32 字节的随机内容。")
    if not secret:
        if is_production_mode(env_mode):
            raise RuntimeError("生产环境必须显式配置强随机 JWT_SECRET_KEY。")
        return secrets.token_urlsafe(48)
    return secret


def validate_security_settings() -> None:
    """Validate security-sensitive configuration at application startup."""
    resolve_jwt_secret(settings.JWT_SECRET_KEY, settings.ENV_MODE)
    skill_key = (settings.SEC_LLM_SKILL_API_KEY or "").strip()
    if skill_key and len(skill_key.encode("utf-8")) < 32:
        raise RuntimeError("SEC_LLM_SKILL_API_KEY 至少需要 32 字节的随机内容。")
    roles = [item.strip().lower() for item in settings.AGENT_ALLOWED_ROLES.split(",") if item.strip()]
    if not roles:
        raise RuntimeError("AGENT_ALLOWED_ROLES 不能为空。")


def normalize_provider(provider: Optional[str]) -> str:
    p = (provider or "").strip().lower()
    if p not in {"local", "cloud"}:
        if p:
            import logging
            logging.warning(f"Unknown LLM provider '{provider}', falling back to 'local'")
        return "local"
    return p


def get_user_provider(current_user: Optional[dict]) -> str:
    if current_user and current_user.get("llm_provider"):
        return normalize_provider(current_user.get("llm_provider"))
    return normalize_provider(settings.LLM_PROVIDER)
