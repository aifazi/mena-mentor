from app.modules import ModuleManifest, NavEntry, Permission

MODULE = ModuleManifest(
    key="tickets",
    name="Tickets",
    version="1.0.0",
    category="operations",
    icon="ticket",
    depends_on=[],
    permissions=[
        Permission(key="tickets:view", label="View tickets"),
        Permission(key="tickets:manage", label="Create / respond / resolve tickets"),
        Permission(key="tickets:assign", label="Assign tickets to staff"),
    ],
    nav_entries=[NavEntry(label="Tickets", icon="ticket", route="/admin-portal/tickets", permission="tickets:view", group="OPERATIONS")],
)
