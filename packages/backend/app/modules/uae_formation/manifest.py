from app.modules import ModuleManifest, NavEntry, Permission

MODULE = ModuleManifest(
    key="uae_formation",
    name="UAE Company Formation",
    version="1.0.0",
    category="operations",
    icon="briefcase",
    description="Company formation, visa processing, PRO services, and compliance tracking for UAE businesses",
    depends_on=[],
    permissions=[
        Permission(key="formation:view", label="View formation applications & services"),
        Permission(key="formation:manage", label="Create / edit formation applications"),
        Permission(key="formation:process", label="Process formation stages & approvals"),
        Permission(key="visa:view", label="View visa applications"),
        Permission(key="visa:manage", label="Process visa applications"),
        Permission(key="pro:view", label="View PRO service requests"),
        Permission(key="pro:manage", label="Manage PRO service requests"),
        Permission(key="compliance:view", label="View compliance & renewal data"),
        Permission(key="compliance:manage", label="Manage compliance & renewals"),
        Permission(key="freezones:view", label="View free zone directory"),
        Permission(key="freezones:manage", label="Manage free zone directory"),
    ],
    nav_entries=[
        NavEntry(label="Formation Wizard", icon="briefcase", route="/wizard", permission="formation:view", group="OPERATIONS"),
        NavEntry(label="Applications", icon="folder", route="/admin-portal/applications", permission="formation:view", group="OPERATIONS"),
        NavEntry(label="Services", icon="box", route="/services", permission="formation:view", group="OPERATIONS"),
        NavEntry(label="Free Zones", icon="building", route="/admin-portal/free-zones", permission="freezones:view", group="MANAGEMENT"),
        NavEntry(label="Visa Processing", icon="document", route="/admin-portal/visa", permission="visa:view", group="OPERATIONS"),
        NavEntry(label="Compliance", icon="report", route="/admin-portal/compliance", permission="compliance:view", group="OPERATIONS"),
    ],
)
