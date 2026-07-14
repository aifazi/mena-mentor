import smtplib
import logging
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from typing import Optional
import httpx
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.email_log import EmailLog

logger = logging.getLogger(__name__)

_httpx_client: Optional[httpx.AsyncClient] = None

def _get_http() -> httpx.AsyncClient:
    global _httpx_client
    if _httpx_client is None or _httpx_client.is_closed:
        _httpx_client = httpx.AsyncClient(timeout=10)
    return _httpx_client


async def send_email(
    to: str,
    subject: str,
    body: str,
    html: Optional[str] = None,
    category: str = "transactional",
    db: Optional[AsyncSession] = None,
) -> bool:
    """Send email via SMTP (works with Mailpit in dev, real SMTP in prod)."""
    try:
        msg = MIMEMultipart("alternative")
        msg["From"] = settings.SMTP_FROM
        msg["To"] = to
        msg["Subject"] = subject

        msg.attach(MIMEText(body, "plain"))
        if html:
            msg.attach(MIMEText(html, "html"))

        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT) as server:
            if settings.SMTP_USE_TLS:
                server.starttls()
            if settings.SMTP_USERNAME:
                server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
            server.sendmail(settings.SMTP_FROM, to, msg.as_string())

        logger.info("Email sent to %s: %s", to, subject)

        if db:
            email_log = EmailLog(
                to_email=to,
                from_email=settings.SMTP_FROM,
                subject=subject,
                body_text=body,
                status="sent",
                category=category,
            )
            db.add(email_log)
            await db.flush()

        return True
    except Exception as e:
        logger.error("Failed to send email to %s: %s", to, e)

        if db:
            email_log = EmailLog(
                to_email=to,
                from_email=settings.SMTP_FROM,
                subject=subject,
                body_text=body,
                status="failed",
                category=category,
                error_message=str(e),
            )
            db.add(email_log)
            await db.flush()

        return False


async def send_sms(to: str, message: str) -> bool:
    """Send SMS via Textbelt API."""
    if not settings.TEXTBELT_API_KEY:
        logger.warning("TEXTBELT_API_KEY not configured, SMS not sent to %s", to)
        return False

    try:
        client = _get_http()
        resp = await client.post(
            "https://textbelt.com/text",
            data={
                "phone": to,
                "message": message,
                "key": settings.TEXTBELT_API_KEY,
            },
        )
        result = resp.json()
        if result.get("success"):
            logger.info("SMS sent to %s", to)
            return True
        else:
            logger.error("Textbelt error: %s", result.get("error"))
            return False
    except Exception as e:
        logger.error("Failed to send SMS to %s: %s", to, e)
        return False
