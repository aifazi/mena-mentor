from app.modules import ModuleManifest, Permission, NavEntry

MODULE = ModuleManifest(
    key="requests",
    name="Company Requests",
    version="1.0.0",
    category="operations",
    icon="clipboard-list",
    depends_on=[],
    permissions=[
        Permission(key="requests:view", label="View company requests"),
        Permission(key="requests:manage", label="Submit / approve / reject requests"),
        Permission(key="requests:configure", label="Configure request types and workflows"),
    ],
    nav_entries=[
        NavEntry(label="Company Requests", icon="clipboard-list", route="/admin-portal/requests", permission="requests:view", group="OPERATIONS"),
        NavEntry(label="Request Types", icon="clipboard-list", route="/admin-portal/request-types", permission="requests:manage", group="OPERATIONS"),
    ],
)
