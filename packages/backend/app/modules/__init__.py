from typing import Optional
from pydantic import BaseModel


class Permission(BaseModel):
    key: str
    label: str


class NavEntry(BaseModel):
    label: str
    icon: str
    route: str
    permission: Optional[str] = None
    group: str = "MAIN"


class ModuleManifest(BaseModel):
    key: str
    name: str
    version: str = "1.0.0"
    category: str = "operations"
    description: str = ""
    icon: str = "box"
    depends_on: list[str] = []
    permissions: list[Permission] = []
    nav_entries: list[NavEntry] = []
    seed_fn: Optional[str] = None
