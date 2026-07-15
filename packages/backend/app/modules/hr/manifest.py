from app.modules import ModuleManifest, Permission, NavEntry

MODULE = ModuleManifest(
    key="hr",
    name="HR & Employees",
    version="1.0.0",
    category="people",
    icon="users",
    depends_on=[],
    permissions=[
        Permission(key="employees:view", label="View employees"),
        Permission(key="employees:manage", label="Create / edit / deactivate employees"),
        Permission(key="teams:view", label="View teams and members"),
        Permission(key="teams:manage", label="Create / edit / delete teams"),
        Permission(key="teams:assign", label="Assign leads / tasks to teams"),
    ],
    nav_entries=[
        NavEntry(label="Employees", icon="users", route="/admin-portal/employees", permission="employees:view", group="PEOPLE"),
        NavEntry(label="Teams", icon="users", route="/admin-portal/teams", permission="teams:view", group="PEOPLE"),
    ],
)
