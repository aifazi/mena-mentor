"""Permission catalog and default role definitions.

Permissions are coarse-grained, area-scoped strings of the form
`<area>:<action>` (e.g. `users:manage`, `leads:view`). They are stored on
`Role.permissions` and aggregated on the user. The frontend mirrors
`PERMISSION_GROUPS` for the role-editor checkboxes.
"""

# Groups shown in the role editor UI, in display order.
PERMISSION_GROUPS: dict[str, dict[str, str]] = {
    "dashboard": {"dashboard:view": "View dashboard"},
    "organization": {
        "organization:view": "View organization settings",
        "organization:manage": "Manage organization settings",
        "organization:modules": "Enable / disable modules",
    },
    "members": {
        "members:view": "View organization members",
        "members:invite": "Invite members to organization",
        "members:manage": "Manage member roles and remove members",
    },
    "users": {
        "users:view": "View users",
        "users:manage": "Create / edit / deactivate users",
        "roles:manage": "Create / edit / delete roles",
    },
    "employees": {
        "employees:view": "View employees",
        "employees:manage": "Create / edit / deactivate employees",
    },
    "teams": {
        "teams:view": "View teams and members",
        "teams:manage": "Create / edit / delete teams",
        "teams:assign": "Assign leads / tasks to teams",
    },
    "leads": {
        "leads:view": "View leads",
        "leads:manage": "Assign and progress leads",
    },
    "reports": {"reports:view": "View reports"},
    "newsletter": {"newsletter:manage": "Compose and send newsletters"},
    "mail": {"mail:view": "View mail portal"},
    "appointments": {
        "appointments:view": "View appointments",
        "appointments:manage": "Book / reschedule / cancel appointments",
    },
    "documents": {
        "documents:view": "View documents",
        "documents:manage": "Upload / review / approve documents",
    },
    "applications": {
        "applications:view": "View applications",
        "applications:manage": "Create / progress applications",
    },
    "customers": {
        "customers:view": "View customers",
        "customers:manage": "Create / edit customers",
    },
    "invoices": {
        "invoices:view": "View invoices",
        "invoices:manage": "Issue / record invoice payments",
    },
    "tickets": {
        "tickets:view": "View tickets",
        "tickets:manage": "Create / respond / resolve tickets",
        "tickets:assign": "Assign tickets to staff",
    },
    "tasks": {
        "tasks:view": "View tasks",
        "tasks:manage": "Create / complete tasks",
    },
    "leave": {
        "leave:view": "View leave requests and balances",
        "leave:manage": "Submit / approve / reject leave requests",
        "leave:configure": "Configure leave types and policies",
    },
    "requests": {
        "requests:view": "View company requests",
        "requests:manage": "Submit / approve / reject requests",
        "requests:configure": "Configure request types and workflows",
    },
    "forms": {
        "forms:view": "View and submit forms",
        "forms:manage": "Create / edit / publish form definitions",
    },
}

ALL_PERMISSIONS: list[str] = [
    perm for group in PERMISSION_GROUPS.values() for perm in group.keys()
]

# Default roles seeded into every environment.
DEFAULT_ROLES: dict[str, dict] = {
    "super_admin": {
        "display_name": "Super Admin",
        "description": "Full, unrestricted access to the platform.",
        "permissions": ALL_PERMISSIONS,
        "is_system": True,
    },
    "admin": {
        "display_name": "Admin",
        "description": "Operational administration of users, leads and services.",
        "permissions": [
            "dashboard:view",
            "organization:view",
            "organization:manage",
            "members:view",
            "members:manage",
            "users:view",
            "users:manage",
            "roles:manage",
            "employees:view",
            "employees:manage",
            "teams:view",
            "teams:manage",
            "teams:assign",
            "leads:view",
            "leads:manage",
            "reports:view",
            "newsletter:manage",
            "mail:view",
            "appointments:view",
            "appointments:manage",
            "documents:view",
            "documents:manage",
            "applications:view",
            "applications:manage",
            "customers:view",
            "customers:manage",
            "invoices:view",
            "invoices:manage",
            "tickets:view",
            "tickets:manage",
            "tickets:assign",
            "tasks:view",
            "tasks:manage",
            "leave:view",
            "leave:manage",
            "leave:configure",
            "requests:view",
            "requests:manage",
            "requests:configure",
            "forms:view",
            "forms:manage",
        ],
        "is_system": True,
    },
    "org_admin": {
        "display_name": "Organization Admin",
        "description": "Manages organization settings, members, and employees.",
        "permissions": [
            "dashboard:view",
            "organization:view",
            "organization:manage",
            "organization:modules",
            "members:view",
            "members:invite",
            "members:manage",
            "employees:view",
            "employees:manage",
            "teams:view",
            "teams:manage",
            "tickets:view",
            "tickets:manage",
            "leave:view",
            "leave:manage",
            "leave:configure",
            "requests:view",
            "requests:manage",
            "requests:configure",
            "forms:view",
            "forms:manage",
        ],
        "is_system": True,
    },
    "senior_consultant": {
        "display_name": "Senior Consultant",
        "description": "Leads and manages consultant work.",
        "permissions": [
            "dashboard:view",
            "employees:view",
            "teams:view",
            "teams:assign",
            "leads:view",
            "leads:manage",
            "reports:view",
            "appointments:view",
            "appointments:manage",
            "documents:view",
            "applications:view",
            "applications:manage",
            "customers:view",
            "tickets:view",
            "tickets:manage",
            "tasks:view",
            "tasks:manage",
        ],
        "is_system": True,
    },
    "consultant": {
        "display_name": "Consultant",
        "description": "Handles assigned leads, appointments and tasks.",
        "permissions": [
            "dashboard:view",
            "employees:view",
            "teams:view",
            "leads:view",
            "appointments:view",
            "documents:view",
            "applications:view",
            "customers:view",
            "tasks:view",
        ],
        "is_system": True,
    },
    "employee": {
        "display_name": "Employee",
        "description": "Organization employee with leave and request access.",
        "permissions": [
            "dashboard:view",
            "leave:view",
            "leave:manage",
            "requests:view",
            "requests:manage",
            "documents:view",
            "tickets:view",
        ],
        "is_system": True,
    },
    "customer": {
        "display_name": "Customer",
        "description": "Owns applications, documents and appointments.",
        "permissions": [
            "dashboard:view",
            "documents:view",
            "applications:view",
            "appointments:view",
        ],
        "is_system": True,
    },
}
