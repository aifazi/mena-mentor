from app.modules import ModuleManifest, Permission, NavEntry

MODULE = ModuleManifest(
    key="tasks",
    name="Tasks",
    version="1.0.0",
    category="operations",
    icon="check-square",
    depends_on=[],
    permissions=[
        Permission(key="tasks:view", label="View tasks"),
        Permission(key="tasks:manage", label="Create / complete tasks"),
    ],
    nav_entries=[],
)
