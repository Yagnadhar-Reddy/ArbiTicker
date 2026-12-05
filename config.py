"""Configuration for The Rational Decision Engine. Only Groq and DeepSeek."""
import os
from pathlib import Path

try:
    from dotenv import load_dotenv
    load_dotenv(Path(__file__).resolve().parent / ".env")
except ImportError:
    pass

# API Keys (Loaded from .env if present)
GROQ_API_KEY = os.environ.get("GROQ_API_KEY", "")
DEEPSEEK_API_KEY = os.environ.get("DEEPSEEK_API_KEY", "")

# Model Selection
GROQ_MODEL = os.environ.get("GROQ_MODEL", "llama-3.3-70b-versatile")
GROQ_REASONING_MODEL = os.environ.get("GROQ_REASONING_MODEL", "openai/gpt-oss-120b")
GROQ_REASONING_EFFORT = os.environ.get("GROQ_REASONING_EFFORT", "medium")
DEEPSEEK_MODEL = os.environ.get("DEEPSEEK_MODEL", "deepseek-chat")

# Provider Strategy: 'groq' | 'deepseek'
# Defaults to 'groq' if key is set, otherwise attempts 'deepseek'.
LLM_PROVIDER = (os.environ.get("LLM_PROVIDER", "") or "groq").lower().strip()
if LLM_PROVIDER not in ("groq", "deepseek"):
    LLM_PROVIDER = "groq" if GROQ_API_KEY else "deepseek"

# Experimental Modes
COMBINED_DEBATE = os.environ.get("COMBINED_DEBATE", "").lower() in ("1", "true", "yes")
LITE_MODE = os.environ.get("LITE_MODE", "").lower() in ("1", "true", "yes")
