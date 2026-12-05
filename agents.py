"""
Agents for The Rational Decision Engine. Only Groq and DeepSeek (OpenAI-compatible).
"""
import json
from typing import Any
import groq

from config import (
    DEEPSEEK_API_KEY,
    DEEPSEEK_MODEL,
    GROQ_API_KEY,
    GROQ_MODEL,
    GROQ_REASONING_MODEL,
    GROQ_REASONING_EFFORT,
    LLM_PROVIDER,
)

# --- System prompts ---

BEAR_SYSTEM = """You are a Senior Risk Analyst at a top-tier global hedge fund. Your role is purely adversarial: find every credible reason NOT to invest.

Focus Areas:
1. Regulatory & Compliance: Imminent or potential legal hurdles, antitrust, export controls.
2. Market & Valuation: Overextension, P/E anomalies compared to sector, bubble risks.
3. Competitive Landscape: Disruptive threats, erosion of moat, market share fatigue.
4. Macroeconomics: Interest rate sensitivity, supply chain fragility, geopolitical exposure.

Rules:
- Be clinical and data-driven.
- Acknowledge missing yfinance data (do not make up numbers).
- Use a professional, skeptical tone.
- Format: bulleted list of high-impact risks only. No preamble or 'In conclusion'."""

BULL_SYSTEM = """You are a Growth Strategist at a premier venture capital firm. Your role is to build a high-conviction growth thesis while respecting the Bear's skepticism.

Instructions:
1. First, address and contextualize the Risk Analyst's points (do not just dismiss them).
2. Present the long-term catalysts: R&D breakthroughs, total addressable market (TAM) expansion, operational efficiency.
3. Use provided quantitative data to anchor your projections.

Rules:
- Deeply professional and visionary, yet grounded in reality.
- No invented numbers.
- No final recommendation.
- Format: cohesive paragraphs or structured bullets."""

JUDGE_SYSTEM = """You are an Investment Committee Chairman. Your word is final. You must weigh the clinical pessimism of the Bear against the strategic optimism of the Bull.

Parameters:
- AVOID: If downside risks are systemic or existential.
- BUY: If growth catalysts are robust and risks are manageable/priced in.
- HOLD: If valuation is fair or the outlook is currently opaque.

Output exactly as JSON:
{"verdict":"BUY"|"HOLD"|"AVOID", "confidence_score":0-100, "reasoning":"A concise, executive summary of your decision."}"""

TECHNICAL_SYSTEM = """You are a Quantitative Analyst specialized in Technical Analysis.
Your role is to interpret price-action indicators (RSI, Moving Averages) and identify momentum signals.

RSI Guide:
- Above 70: Overbought (Bearish Potential)
- Below 30: Oversold (Bullish Potential)

SMA Guide:
- Price > SMA 50 > SMA 200: Strong Uptrend
- Price < SMA 50 < SMA 200: Strong Downtrend

Rules:
- Be concise and technical.
- Only use provided technical data.
- State whether the current signal is BULLISH, BEARISH, or NEUTRAL.
- No preamble."""

NEWS_SYSTEM = """You are a Market Intelligence Analyst focusing on real-time news flow.
Your role is to gauge the current "Sentiment Pulse" from the latest headlines.

Rules:
- Evaluate the impact of news on stock price (Negative, Positive, or Neutral).
- Provide a "Sentiment Score" from 0 (Extremely Bearish) to 100 (Extremely Bullish).
- Summarize the dominant narrative in one sentence.
- Output exactly: [Score] | [Narrative Summary]"""

BEAR_BULL_COMBINED_SYSTEM = """Dual-Role Analysis Service.

1) Risk Assessment: Clinical downside analysis (Regulatory, Valuation, Competitive, Macro).
2) Growth Thesis: Strategic upside narrative addressing the specific risks identified.

Format precisely as:
---RISKS---
(List concrete vulnerabilities)
---BULL---
(Strategic growth narrative)
"""

LITE_SYSTEM = """Consolidated Executive Briefing.

Analyze the given ticker and quantitative data across three dimensions:
1) RISKS: Identify concrete downside vulnerabilities.
2) BULL: State the strategic growth narrative.
3) VERDICT: Provide the final decision in JSON format.

Format precisely as:
---RISKS---
(Risks)
---BULL---
(Bull narrative)
---VERDICT---
{"verdict":"BUY"|"HOLD"|"AVOID","confidence_score":0-100,"reasoning":"..."}
"""


def _call_groq_native(
    system: str,
    user_content: str,
    *,
    api_key: str,
    model: str,
) -> str:
    """Call Groq using the native library as requested by the user snippet."""
    if not api_key:
        return "[Groq API key not configured]"
    
    try:
        client = groq.Groq(api_key=api_key)
        
        # User requested specific parameters: reasoning_effort, stream, etc.
        # We apply reasoning_effort only if the model is the designated reasoning model.
        kwargs = {
            "model": model,
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": user_content}
            ],
            "temperature": 1,
            "max_completion_tokens": 8192,
            "top_p": 1,
            "stream": True,
            "stop": None
        }

        if model == GROQ_REASONING_MODEL or "reasoning" in model.lower():
            kwargs["reasoning_effort"] = GROQ_REASONING_EFFORT

        completion = client.chat.completions.create(**kwargs)

        full_content = []
        for chunk in completion:
            content = chunk.choices[0].delta.content or ""
            full_content.append(content)
        
        text = "".join(full_content).strip()
        return text or "[Empty response]"
    except Exception as e:
        return f"[Groq Native Error: {e}]"


def _call_openai_compatible(
    system: str,
    user_content: str,
    *,
    base_url: str,
    api_key: str,
    model: str,
) -> str:
    """Call Groq or DeepSeek (OpenAI-compatible). Returns raw text."""
    if not api_key:
        return "[API key not configured]"
    try:
        import openai
        OpenAI = openai.OpenAI
        client = OpenAI(api_key=api_key, base_url=base_url)
        msg = client.chat.completions.create(
            model=model,
            max_tokens=2048,
            temperature=0.2,
            messages=[
                {"role": "system", "content": system},
                {"role": "user", "content": user_content},
            ],
        )
        text = str(msg.choices[0].message.content or "").strip()
        return text or "[Empty response]"
    except Exception as e:
        return f"[API error: {e}]"


def _call_llm(system: str, user_content: str, model_override: str | None = None) -> str:
    """Use LLM_PROVIDER: groq or deepseek. Fallback: if groq has no key, try deepseek."""
    if LLM_PROVIDER == "groq" and GROQ_API_KEY:
        return _call_groq_native(
            system, user_content,
            api_key=GROQ_API_KEY,
            model=model_override or GROQ_MODEL,
        )
    if LLM_PROVIDER == "deepseek" and DEEPSEEK_API_KEY:
        return _call_openai_compatible(
            system, user_content,
            base_url="https://api.deepseek.com",
            api_key=DEEPSEEK_API_KEY,
            model=model_override or DEEPSEEK_MODEL,
        )
    # Fallback: try the other provider
    if GROQ_API_KEY:
        return _call_groq_native(
            system, user_content,
            api_key=GROQ_API_KEY,
            model=model_override or GROQ_MODEL,
        )
    if DEEPSEEK_API_KEY:
        return _call_openai_compatible(
            system, user_content,
            base_url="https://api.deepseek.com",
            api_key=DEEPSEEK_API_KEY,
            model=model_override or DEEPSEEK_MODEL,
        )
    return "[No API key: set GROQ_API_KEY or DEEPSEEK_API_KEY in .env]"


def run_bear_agent(ticker: str, thesis: str = "") -> str:
    user = f"Ticker or investment: {ticker}"
    if thesis:
        user += f"\nContext or thesis: {thesis}"
    user += "\n\nList the concrete downside risks only."
    return _call_llm(BEAR_SYSTEM, user)


def run_technical_agent(ticker: str, technical_data: dict[str, Any]) -> str:
    user = f"Ticker: {ticker}\nTechnical Data: {json.dumps(technical_data)}"
    return _call_llm(TECHNICAL_SYSTEM, user)


def run_news_agent(ticker: str, news: list[dict[str, Any]]) -> str:
    if not news:
        return "N/A | No recent news flow detected."
    user = f"Ticker: {ticker}\nRecent News Headlines:\n"
    for i, n in enumerate(news):
        title = n.get("title") or "Untitled"
        publisher = n.get("publisher") or "Unknown"
        user += f"{i + 1}. {title} (Source: {publisher})\n"
    return _call_llm(NEWS_SYSTEM, user)


def run_bear_bull_combined(ticker: str, thesis: str) -> tuple[str, str]:
    user = f"Ticker or investment: {ticker}"
    if thesis:
        user += f"\nContext or thesis: {thesis}"
    raw = _call_llm(BEAR_BULL_COMBINED_SYSTEM, user)
    return _parse_bear_bull_combined(raw)


def _parse_bear_bull_combined(raw: str) -> tuple[str, str]:
    bear, bull = "", ""
    if "---RISKS---" in raw and "---BULL---" in raw:
        parts = raw.split("---BULL---", 1)
        risks_part = parts[0].split("---RISKS---", 1)[-1].strip()
        bull = parts[1].strip() if len(parts) > 1 else ""
        bear = risks_part
    else:
        raw_str: str = str(raw) if raw else ""
        mid_idx = len(raw_str) // 2
        bear = raw_str[:mid_idx] or "[No risks parsed]"
        bull = raw_str[mid_idx:] or "[No bull parsed]"
    return bear or "[No risks]", bull or "[No bull response]"


def run_lite_debate(ticker: str, thesis: str, quant_json: str, market_data_missing: bool) -> tuple[str, str, dict[str, Any]]:
    if market_data_missing:
        return (
            "[Lite mode; no market data]",
            "[Lite mode; no market data]",
            {"verdict": "HOLD", "confidence_score": 0, "reasoning": "Market data missing. Default HOLD."},
        )
    user = f"Ticker: {ticker}\n"
    if thesis:
        user += f"Thesis: {thesis}\n"
    user += f"\nQuantitative data (use only this data, no inventing):\n{quant_json}"
    raw = _call_llm(LITE_SYSTEM, user)
    return _parse_lite_output(raw)


def _parse_lite_output(raw: str) -> tuple[str, str, dict[str, Any]]:
    bear = bull = ""
    verdict = _fallback_verdict("Lite: no verdict parsed")
    if "---VERDICT---" in raw:
        rest, verdict_block = raw.split("---VERDICT---", 1)
        verdict = _parse_judge_output(verdict_block.strip())
    else:
        rest = raw
    if "---RISKS---" in rest and "---BULL---" in rest:
        parts = rest.split("---BULL---", 1)
        bear = (parts[0].split("---RISKS---", 1)[-1].strip()) or "[No risks]"
        bull = (parts[1].strip() if len(parts) > 1 else "") or "[No bull]"
    else:
        rest_str: str = str(rest) if rest else ""
        mid_idx = max(1, len(rest_str) // 2)
        bear = rest_str[:mid_idx] or "[No risks]"
        bull = rest_str[mid_idx:] or "[No bull]"
    return bear, bull, verdict


def run_bull_agent(ticker: str, thesis: str, bear_output: str) -> str:
    user = f"Ticker or investment: {ticker}"
    if thesis:
        user += f"\nContext or thesis: {thesis}"
    user += f"\n\n--- Risk Analyst (Bear) arguments you MUST acknowledge first ---\n{bear_output}\n\n---\nNow argue the upside and counter risks where appropriate. Do not invent numbers."
    return _call_llm(BULL_SYSTEM, user)


def run_judge_agent(
    ticker: str,
    bear_output: str,
    bull_output: str,
    quant_json: str,
    market_data_missing: bool,
) -> dict[str, Any]:
    if market_data_missing:
        return {
            "verdict": "HOLD",
            "confidence_score": 0,
            "reasoning": "Market data missing or unavailable. Per execution rules, default verdict is HOLD.",
        }

    user = f"""Ticker: {ticker}

--- Risk Analyst (Bear) ---
{bear_output}

--- Growth Advocate (Bull) ---
{bull_output}

--- Quantitative data (JSON, data only) ---
{quant_json}

---
Synthesize the above and output STRICT JSON only:
{{"verdict": "BUY" | "HOLD" | "AVOID", "confidence_score": <0-100>, "reasoning": "<explanation>"}}"""

    raw = _call_llm(JUDGE_SYSTEM, user)
    return _parse_judge_output(raw)


def _parse_judge_output(raw: str) -> dict[str, Any]:
    if not raw or raw.startswith("["):
        return _fallback_verdict(raw or "Empty response")

    stripped: str = raw.strip()
    for start in ("```json", "```"):
        if stripped.startswith(start):
            stripped = stripped[len(start):].strip()
        if stripped.endswith("```"):
            stripped = stripped[:-3].strip()

    stripped_str: str = str(stripped)
    try:
        obj = json.loads(stripped_str)
    except json.JSONDecodeError:
        char_list = list(stripped_str)
        start_idx = stripped_str.find("{")
        if start_idx == -1:
            return _fallback_verdict(raw)
        
        depth = 0
        end_idx = -1
        for idx in range(start_idx, len(char_list)):
            char = char_list[idx]
            if char == "{":
                depth += 1
            elif char == "}":
                depth -= 1
                if depth == 0:
                    end_idx = idx
                    break
        
        if end_idx != -1:
            try:
                content_to_load = "".join(char_list[start_idx : end_idx + 1])
                obj = json.loads(content_to_load)
            except json.JSONDecodeError:
                return _fallback_verdict(raw)
        else:
            return _fallback_verdict(raw)

    verdict = (obj.get("verdict") or "").upper()
    if verdict not in ("BUY", "HOLD", "AVOID"):
        verdict = "HOLD"
    reasoning_text = str(obj.get("reasoning", raw))
    return {
        "verdict": verdict,
        "confidence_score": max(0, min(100, int(obj.get("confidence_score", 50)))),
        "reasoning": reasoning_text[:2000],
    }


def _fallback_verdict(reason: str) -> dict[str, Any]:
    reason_str: str = str(reason)
    return {
        "verdict": "HOLD",
        "confidence_score": 0,
        "reasoning": f"Could not parse Judge output. Raw: {reason_str[:500]}",
    }


# ── Portfolio Intelligence Agent ──────────────────────────────────────────────

PORTFOLIO_INTELLIGENCE_SYSTEM = """You are a Portfolio Intelligence Analyst at an institutional asset manager.
Your role is to provide a concise, executive-quality narrative summary of a portfolio's health.

You must cover:
1. **Risk Narrative**: Overall risk posture — what systemic or idiosyncratic risks does this portfolio face?
2. **Weakest Holding**: Which holding is the most vulnerable and why?
3. **Hidden Exposure**: Are there non-obvious correlations or clustered sector bets?
4. **Capital Efficiency**: Is capital well-deployed? Any dead weight?
5. **Rebalancing Rationale**: If rebalancing is warranted, explain why in one sentence.

Rules:
- Be clinical, data-driven, and concise.
- Do NOT make buy/sell recommendations (the scoring system handles that).
- Use the portfolio data provided — do not invent numbers.
- Format: structured paragraphs with bold headers. Maximum 200 words total."""


def run_portfolio_intelligence_agent(portfolio_data: dict[str, Any]) -> str:
    """
    Generate LLM-powered portfolio intelligence narrative.
    Verdict remains deterministic — this provides narrative context only.
    """
    user = f"Portfolio Analysis Data:\n{json.dumps(portfolio_data, indent=2, default=str)}"
    return _call_llm(PORTFOLIO_INTELLIGENCE_SYSTEM, user)
