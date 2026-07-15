from app.modules import ModuleManifest, Permission, NavEntry

MODULE = ModuleManifest(
    key="documents",
    name="Documents",
    version="1.0.0",
    category="operations",
    icon="file",
    depends_on=[],
    permissions=[
        Permission(key="documents:view", label="View documents"),
        Permission(key="documents:manage", label="Upload / review / approve documents"),
    ],
    nav_entries=[NavEntry(label="Documents", icon="file", route="/portal/documents", permission="documents:view", group="BUSINESS")],
)
