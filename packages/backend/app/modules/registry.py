import importlib
import pkgutil
import logging
from typing import Optional

from app.modules import ModuleManifest

logger = logging.getLogger(__name__)


class ModuleRegistry:
    _instance: Optional["ModuleRegistry"] = None
    _manifests: dict[str, ModuleManifest] = {}

    def __new__(cls) -> "ModuleRegistry":
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance

    def discover(self) -> dict[str, ModuleManifest]:
        self._manifests = {}
        package = importlib.import_module("app.modules")
        for importer, modname, ispkg in pkgutil.iter_modules(package.__path__):
            if ispkg:
                try:
                    mod = importlib.import_module(f"app.modules.{modname}.manifest")
                    manifest: ModuleManifest = mod.MODULE
                    self._manifests[manifest.key] = manifest
                    logger.info("Discovered module: %s (%s)", manifest.key, manifest.name)
                except (ImportError, AttributeError) as e:
                    logger.debug("Skipping %s: %s", modname, e)
        self._validate()
        return self._manifests

    def _validate(self) -> None:
        for key, manifest in self._manifests.items():
            for dep in manifest.depends_on:
                if dep not in self._manifests:
                    raise ValueError(
                        f"Module '{key}' depends on '{dep}' which is not registered."
                    )

    def get(self, key: str) -> Optional[ModuleManifest]:
        return self._manifests.get(key)

    @property
    def all(self) -> dict[str, ModuleManifest]:
        if not self._manifests:
            self.discover()
        return self._manifests


registry = ModuleRegistry()
