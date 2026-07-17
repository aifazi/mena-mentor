from app.modules import ModuleManifest, NavEntry, Permission

MODULE = ModuleManifest(
    key="forms",
    name="Dynamic Forms",
    version="1.0.0",
    category="operations",
    icon="file-text",
    depends_on=[],
    permissions=[
        Permission(key="forms:view", label="View and submit forms"),
        Permission(key="forms:manage", label="Create / edit / publish form definitions"),
    ],
    nav_entries=[NavEntry(label="Forms", icon="file-text", route="/admin-portal/forms", permission="forms:view", group="OPERATIONS")],
)
