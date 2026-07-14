import httpx
from typing import Optional

from app.core.config import settings


class CloudflareService:
    BASE_URL = "https://api.cloudflare.com/client/v4"

    def __init__(self):
        self.api_token = settings.CLOUDFLARE_API_TOKEN
        self.zone_id = settings.CLOUDFLARE_ZONE_ID
        self.root_domain = settings.ROOT_DOMAIN
        self._headers = {
            "Authorization": f"Bearer {self.api_token}",
            "Content-Type": "application/json",
        }

    async def create_dns_record(self, subdomain: str, content: Optional[str] = None) -> dict:
        if not self.api_token or not self.zone_id:
            return {"success": False, "errors": [{"message": "Cloudflare not configured"}]}

        name = f"{subdomain}.{self.root_domain}"
        target = content or self.root_domain

        async with httpx.AsyncClient() as client:
            # Check if record already exists
            list_resp = await client.get(
                f"{self.BASE_URL}/zones/{self.zone_id}/dns_records",
                headers=self._headers,
                params={"name": name, "type": "CNAME"},
            )
            if list_resp.is_success:
                existing = list_resp.json().get("result", [])
                if existing:
                    return {"success": True, "result": existing[0], "already_exists": True}

            # Create new CNAME record
            resp = await client.post(
                f"{self.BASE_URL}/zones/{self.zone_id}/dns_records",
                headers=self._headers,
                json={
                    "type": "CNAME",
                    "name": subdomain,
                    "content": target,
                    "ttl": 120,
                    "proxied": True,
                },
            )
            if resp.is_success:
                return {"success": True, "result": resp.json().get("result")}
            return {"success": False, "errors": resp.json().get("errors", [])}

    async def delete_dns_record(self, subdomain: str) -> dict:
        if not self.api_token or not self.zone_id:
            return {"success": False, "errors": [{"message": "Cloudflare not configured"}]}

        name = f"{subdomain}.{self.root_domain}"
        async with httpx.AsyncClient() as client:
            list_resp = await client.get(
                f"{self.BASE_URL}/zones/{self.zone_id}/dns_records",
                headers=self._headers,
                params={"name": name, "type": "CNAME"},
            )
            if not list_resp.is_success:
                return {"success": False, "errors": [{"message": "Failed to list DNS records"}]}

            records = list_resp.json().get("result", [])
            if not records:
                return {"success": True, "result": None, "message": "No record found"}

            record_id = records[0]["id"]
            resp = await client.delete(
                f"{self.BASE_URL}/zones/{self.zone_id}/dns_records/{record_id}",
                headers=self._headers,
            )
            return {"success": resp.is_success}


cloudflare = CloudflareService()
