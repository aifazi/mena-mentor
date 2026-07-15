from app.modules import ModuleManifest, Permission, NavEntry

MODULE = ModuleManifest(
    key="customers",
    name="Customers",
    version="1.0.0",
    category="sales",
    icon="users",
    depends_on=[],
    permissions=[
        Permission(key="customers:view", label="View customers"),
        Permission(key="customers:manage", label="Create / edit customers"),
    ],
    nav_entries=[],
)
