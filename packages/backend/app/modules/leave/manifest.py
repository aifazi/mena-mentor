from app.modules import ModuleManifest, Permission, NavEntry

MODULE = ModuleManifest(
    key="leave",
    name="Leave Management",
    version="1.0.0",
    category="people",
    icon="calendar",
    depends_on=["hr"],
    permissions=[
        Permission(key="leave:view", label="View leave requests and balances"),
        Permission(key="leave:manage", label="Submit / approve / reject leave requests"),
        Permission(key="leave:configure", label="Configure leave types and policies"),
    ],
    nav_entries=[
        NavEntry(label="Leave Management", icon="calendar", route="/admin-portal/leaves", permission="leave:view", group="PEOPLE"),
        NavEntry(label="Leave Types", icon="calendar", route="/admin-portal/leave-types", permission="leave:manage", group="PEOPLE"),
    ],
)
