from app.modules import ModuleManifest, NavEntry, Permission

MODULE = ModuleManifest(
    key="dashboard",
    name="Dashboard",
    version="1.0.0",
    category="core",
    icon="layout-dashboard",
    depends_on=[],
    permissions=[Permission(key="dashboard:view", label="View dashboard")],
    nav_entries=[NavEntry(label="Dashboard", icon="layout-dashboard", route="/admin-portal", permission="dashboard:view", group="OVERVIEW")],
)
