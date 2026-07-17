from app.modules import ModuleManifest, NavEntry, Permission

MODULE = ModuleManifest(
    key="organization",
    name="Organization",
    version="1.0.0",
    category="core",
    icon="building",
    depends_on=[],
    permissions=[
        Permission(key="organization:view", label="View organization settings"),
        Permission(key="organization:manage", label="Manage organization settings"),
        Permission(key="organization:modules", label="Enable / disable modules"),
        Permission(key="members:view", label="View organization members"),
        Permission(key="members:invite", label="Invite members to organization"),
        Permission(key="members:manage", label="Manage member roles and remove members"),
    ],
    nav_entries=[NavEntry(label="Organisation", icon="building", route="/admin-portal/organisation", permission="organization:view", group="MANAGEMENT")],
)
