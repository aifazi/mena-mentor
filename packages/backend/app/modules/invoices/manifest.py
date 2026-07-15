from app.modules import ModuleManifest, Permission, NavEntry

MODULE = ModuleManifest(
    key="invoices",
    name="Invoices",
    version="1.0.0",
    category="finance",
    icon="receipt",
    depends_on=[],
    permissions=[
        Permission(key="invoices:view", label="View invoices"),
        Permission(key="invoices:manage", label="Issue / record invoice payments"),
    ],
    nav_entries=[NavEntry(label="Invoices", icon="receipt", route="/portal/invoices", permission="invoices:view", group="BUSINESS")],
)
