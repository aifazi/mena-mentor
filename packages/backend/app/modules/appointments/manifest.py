from app.modules import ModuleManifest, Permission, NavEntry

MODULE = ModuleManifest(
    key="appointments",
    name="Appointments",
    version="1.0.0",
    category="support",
    icon="clock",
    depends_on=[],
    permissions=[
        Permission(key="appointments:view", label="View appointments"),
        Permission(key="appointments:manage", label="Book / reschedule / cancel appointments"),
    ],
    nav_entries=[NavEntry(label="Appointments", icon="clock", route="/portal/appointments", permission="appointments:view", group="SUPPORT")],
)
