from datetime import date, datetime
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.security import require_role
from app.models.accounting import (
    Bill,
    BillLineItem,
    ChartOfAccount,
    Currency,
    FiscalPeriod,
    JournalEntry,
    Vendor,
    VendorPayment,
)
from app.models.user import User
from app.services.ledger import LedgerError, LedgerService

router = APIRouter()


# ── Chart of Accounts ────────────────────────────────


class CoaOut(BaseModel):
    id: str
    organization_id: str
    parent_id: str | None = None
    code: str
    name: str
    type: str
    is_system: bool = False
    is_active: bool = True
    description: str | None = None
    children: list["CoaOut"] = []

    class Config:
        from_attributes = True


class CoaCreate(BaseModel):
    parent_id: str | None = None
    code: str
    name: str
    type: str
    description: str | None = None


class CoaUpdate(BaseModel):
    name: str | None = None
    parent_id: str | None = None
    is_active: bool | None = None
    description: str | None = None


ACCOUNT_TYPES = {"asset", "liability", "equity", "revenue", "expense"}


def _coa_tree(accounts: list[ChartOfAccount], parent_id: UUID | None = None) -> list:
    result = []
    for a in accounts:
        if (a.parent_id is None and parent_id is None) or (a.parent_id == parent_id):
            children = _coa_tree(accounts, a.id)
            result.append({
                "id": str(a.id),
                "organization_id": str(a.organization_id),
                "parent_id": str(a.parent_id) if a.parent_id else None,
                "code": a.code,
                "name": a.name,
                "type": a.type,
                "is_system": a.is_system,
                "is_active": a.is_active,
                "description": a.description,
                "children": children,
            })
    return result


@router.get("/chart-of-accounts")
async def list_coa(
    type_filter: str | None = None,
    flat: bool = False,
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    query = (
        select(ChartOfAccount)
        .where(ChartOfAccount.organization_id == current_user.organization_id)
        .order_by(ChartOfAccount.code)
    )
    if type_filter:
        query = query.where(ChartOfAccount.type == type_filter)
    result = await db.execute(query)
    accounts = result.scalars().all()

    if flat:
        return [_coa_out(a) for a in accounts]
    return _coa_tree(accounts)


def _coa_out(a: ChartOfAccount) -> dict:
    return {
        "id": str(a.id),
        "organization_id": str(a.organization_id),
        "parent_id": str(a.parent_id) if a.parent_id else None,
        "code": a.code,
        "name": a.name,
        "type": a.type,
        "is_system": a.is_system,
        "is_active": a.is_active,
        "description": a.description,
    }


@router.post("/chart-of-accounts", status_code=201)
async def create_coa(
    data: CoaCreate,
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    if data.type not in ACCOUNT_TYPES:
        raise HTTPException(400, detail=f"Invalid type. Must be one of: {', '.join(sorted(ACCOUNT_TYPES))}")

    oid = current_user.organization_id
    if not oid:
        raise HTTPException(400, detail="Organization required.")

    existing = await db.execute(
        select(ChartOfAccount).where(
            ChartOfAccount.organization_id == oid,
            ChartOfAccount.code == data.code,
        )
    )
    if existing.scalar_one_or_none():
        raise HTTPException(409, detail="Account with this code already exists.")

    parent_id = UUID(data.parent_id) if data.parent_id else None
    if parent_id:
        pr = await db.execute(
            select(ChartOfAccount).where(
                ChartOfAccount.id == parent_id,
                ChartOfAccount.organization_id == oid,
            )
        )
        if not pr.scalar_one_or_none():
            raise HTTPException(400, detail="Parent account not found.")

    account = ChartOfAccount(
        organization_id=oid,
        parent_id=parent_id,
        code=data.code,
        name=data.name,
        type=data.type,
        description=data.description,
    )
    db.add(account)
    await db.commit()
    await db.refresh(account)
    return _coa_out(account)


@router.get("/chart-of-accounts/{account_id}")
async def get_coa(
    account_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    base_where = (
        select(ChartOfAccount).where(
            ChartOfAccount.id == account_id,
            ChartOfAccount.organization_id == current_user.organization_id,
        )
    )
    result = await db.execute(base_where)
    a = result.scalar_one_or_none()
    if not a:
        raise HTTPException(404, detail="Account not found.")
    return _coa_out(a)


@router.put("/chart-of-accounts/{account_id}")
async def update_coa(
    account_id: UUID,
    data: CoaUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    base_where = (
        select(ChartOfAccount).where(
            ChartOfAccount.id == account_id,
            ChartOfAccount.organization_id == current_user.organization_id,
        )
    )
    result = await db.execute(base_where)
    a = result.scalar_one_or_none()
    if not a:
        raise HTTPException(404, detail="Account not found.")
    if data.name is not None:
        a.name = data.name
    if data.is_active is not None:
        a.is_active = data.is_active
    if data.description is not None:
        a.description = data.description
    if data.parent_id is not None:
        a.parent_id = UUID(data.parent_id) if data.parent_id else None
    await db.commit()
    await db.refresh(a)
    return _coa_out(a)


@router.delete("/chart-of-accounts/{account_id}")
async def delete_coa(
    account_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    base_where = (
        select(ChartOfAccount).where(
            ChartOfAccount.id == account_id,
            ChartOfAccount.organization_id == current_user.organization_id,
        )
    )
    result = await db.execute(base_where)
    a = result.scalar_one_or_none()
    if not a:
        raise HTTPException(404, detail="Account not found.")
    if a.is_system:
        raise HTTPException(400, detail="System accounts cannot be deleted.")
    children = await db.execute(select(ChartOfAccount).where(ChartOfAccount.parent_id == account_id))
    if children.scalar_one_or_none():
        raise HTTPException(400, detail="Account has sub-accounts. Delete or reassign them first.")
    await db.delete(a)
    await db.commit()
    return {"message": "Account deleted."}


# ── Journal Entries ──────────────────────────────────


class JournalLineIn(BaseModel):
    account_id: str
    debit: float = 0
    credit: float = 0
    memo: str | None = None
    dimension_department_id: str | None = None
    dimension_project_id: str | None = None
    dimension_customer_id: str | None = None
    dimension_vendor_id: str | None = None


class JournalEntryCreate(BaseModel):
    entry_date: date
    reference: str | None = None
    source_type: str | None = None
    memo: str | None = None
    lines: list[JournalLineIn]


@router.get("/journal-entries")
async def list_journal_entries(
    skip: int = 0,
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    query = select(JournalEntry).where(
        JournalEntry.organization_id == current_user.organization_id
    ).order_by(JournalEntry.entry_date.desc(), JournalEntry.created_at.desc())
    count_q = select(func.count(JournalEntry.id)).where(
        JournalEntry.organization_id == current_user.organization_id
    )
    total = (await db.execute(count_q)).scalar() or 0
    result = await db.execute(query.offset(skip).limit(limit).options(selectinload(JournalEntry.lines)))
    entries = result.scalars().all()
    return {
        "total": total,
        "entries": [_journal_out(e) for e in entries],
    }


def _journal_out(e: JournalEntry) -> dict:
    return {
        "id": str(e.id),
        "organization_id": str(e.organization_id),
        "entry_date": e.entry_date.isoformat() if e.entry_date else None,
        "reference": e.reference,
        "source_type": e.source_type,
        "source_id": str(e.source_id) if e.source_id else None,
        "memo": e.memo,
        "is_posted": e.is_posted,
        "posted_at": e.posted_at.isoformat() if e.posted_at else None,
        "created_at": e.created_at.isoformat() if e.created_at else None,
        "lines": [
            {
                "id": str(line.id),
                "account_id": str(line.account_id),
                "debit": float(line.debit),
                "credit": float(line.credit),
                "memo": line.memo,
            }
            for line in (e.lines or [])
        ],
    }


@router.post("/journal-entries", status_code=201)
async def create_journal_entry(
    data: JournalEntryCreate,
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    oid = current_user.organization_id
    if not oid:
        raise HTTPException(400, detail="Organization required.")

    lines_data = [
        {
            "account_id": UUID(line.account_id),
            "debit": line.debit,
            "credit": line.credit,
            "memo": line.memo,
            "dimension_department_id": UUID(line.dimension_department_id) if line.dimension_department_id else None,
            "dimension_project_id": UUID(line.dimension_project_id) if line.dimension_project_id else None,
            "dimension_customer_id": UUID(line.dimension_customer_id) if line.dimension_customer_id else None,
            "dimension_vendor_id": UUID(line.dimension_vendor_id) if line.dimension_vendor_id else None,
        }
        for line in data.lines
    ]

    try:
        entry = await LedgerService.post_entry(
            db=db,
            organization_id=oid,
            lines=lines_data,
            entry_date=data.entry_date,
            source_type=data.source_type,
            memo=data.memo,
            reference=data.reference,
        )
    except LedgerError as e:
        raise HTTPException(400, detail=str(e))

    await db.commit()
    await db.refresh(entry)
    result = await db.execute(
        select(JournalEntry).where(JournalEntry.id == entry.id).options(selectinload(JournalEntry.lines))
    )
    entry = result.scalar_one()
    return _journal_out(entry)


@router.get("/journal-entries/{entry_id}")
async def get_journal_entry(
    entry_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    result = await db.execute(
        select(JournalEntry).where(
            JournalEntry.id == entry_id,
            JournalEntry.organization_id == current_user.organization_id,
        ).options(selectinload(JournalEntry.lines))
    )
    e = result.scalar_one_or_none()
    if not e:
        raise HTTPException(404, detail="Journal entry not found.")
    return _journal_out(e)


# ── Fiscal Periods ───────────────────────────────────


class FiscalPeriodCreate(BaseModel):
    name: str
    start_date: date
    end_date: date


@router.get("/fiscal-periods")
async def list_fiscal_periods(
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    result = await db.execute(
        select(FiscalPeriod).where(FiscalPeriod.organization_id == current_user.organization_id)
        .order_by(FiscalPeriod.start_date.desc())
    )
    return [
        {
            "id": str(fp.id),
            "name": fp.name,
            "start_date": fp.start_date.isoformat(),
            "end_date": fp.end_date.isoformat(),
            "is_closed": fp.is_closed,
        }
        for fp in result.scalars().all()
    ]


@router.post("/fiscal-periods", status_code=201)
async def create_fiscal_period(
    data: FiscalPeriodCreate,
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    oid = current_user.organization_id
    if not oid:
        raise HTTPException(400, detail="Organization required.")
    fp = FiscalPeriod(
        organization_id=oid,
        name=data.name,
        start_date=data.start_date,
        end_date=data.end_date,
    )
    db.add(fp)
    await db.commit()
    await db.refresh(fp)
    return {
        "id": str(fp.id),
        "name": fp.name,
        "start_date": fp.start_date.isoformat(),
        "end_date": fp.end_date.isoformat(),
        "is_closed": fp.is_closed,
    }


@router.post("/fiscal-periods/{period_id}/close")
async def close_fiscal_period(
    period_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    result = await db.execute(
        select(FiscalPeriod).where(
            FiscalPeriod.id == period_id,
            FiscalPeriod.organization_id == current_user.organization_id,
        )
    )
    fp = result.scalar_one_or_none()
    if not fp:
        raise HTTPException(404, detail="Fiscal period not found.")
    fp.is_closed = True
    await db.commit()
    return {"message": "Period closed.", "id": str(fp.id)}


# ── Currencies ───────────────────────────────────────


@router.get("/currencies")
async def list_currencies(
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    result = await db.execute(select(Currency).order_by(Currency.code))
    return [
        {
            "id": str(c.id),
            "code": c.code,
            "name": c.name,
            "symbol": c.symbol,
            "is_base": c.is_base,
        }
        for c in result.scalars().all()
    ]


# ── Reports ──────────────────────────────────────────


@router.get("/reports/trial-balance")
async def trial_balance_report(
    as_of: date | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    oid = current_user.organization_id
    if not oid:
        raise HTTPException(400, detail="Organization required.")
    balances = await LedgerService.trial_balance(db, oid, as_of)
    return {"as_of": as_of.isoformat() if as_of else None, "accounts": balances}


@router.get("/reports/income-statement")
async def income_statement_report(
    from_date: date,
    to_date: date,
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    oid = current_user.organization_id
    if not oid:
        raise HTTPException(400, detail="Organization required.")
    report = await LedgerService.income_statement(db, oid, from_date, to_date)
    return {"from_date": from_date.isoformat(), "to_date": to_date.isoformat(), **report}


@router.get("/reports/balance-sheet")
async def balance_sheet_report(
    as_of: date,
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    oid = current_user.organization_id
    if not oid:
        raise HTTPException(400, detail="Organization required.")
    sheet = await LedgerService.balance_sheet(db, oid, as_of)
    return {"as_of": as_of.isoformat(), **sheet}


# ── Vendors ──────────────────────────────────────────


class VendorCreate(BaseModel):
    name: str
    contact_person: str | None = None
    email: str | None = None
    phone: str | None = None
    address: str | None = None
    tax_id: str | None = None
    payment_terms: str | None = None


class VendorUpdate(BaseModel):
    name: str | None = None
    contact_person: str | None = None
    email: str | None = None
    phone: str | None = None
    address: str | None = None
    tax_id: str | None = None
    payment_terms: str | None = None
    is_active: bool | None = None


def _vendor_out(v: Vendor) -> dict:
    return {
        "id": str(v.id),
        "organization_id": str(v.organization_id),
        "name": v.name,
        "contact_person": v.contact_person,
        "email": v.email,
        "phone": v.phone,
        "address": v.address,
        "tax_id": v.tax_id,
        "payment_terms": v.payment_terms,
        "is_active": v.is_active,
    }


@router.get("/vendors")
async def list_vendors(
    search: str | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    query = select(Vendor).where(Vendor.organization_id == current_user.organization_id).order_by(Vendor.name)
    if search:
        query = query.where(Vendor.name.ilike(f"%{search}%"))
    result = await db.execute(query)
    return [_vendor_out(v) for v in result.scalars().all()]


@router.post("/vendors", status_code=201)
async def create_vendor(
    data: VendorCreate,
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    oid = current_user.organization_id
    if not oid:
        raise HTTPException(400, detail="Organization required.")
    vendor = Vendor(organization_id=oid, **data.model_dump())
    db.add(vendor)
    await db.commit()
    await db.refresh(vendor)
    return _vendor_out(vendor)


@router.get("/vendors/{vendor_id}")
async def get_vendor(
    vendor_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    result = await db.execute(
        select(Vendor).where(Vendor.id == vendor_id, Vendor.organization_id == current_user.organization_id)
    )
    v = result.scalar_one_or_none()
    if not v:
        raise HTTPException(404, detail="Vendor not found.")
    return _vendor_out(v)


@router.put("/vendors/{vendor_id}")
async def update_vendor(
    vendor_id: UUID,
    data: VendorUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    result = await db.execute(
        select(Vendor).where(Vendor.id == vendor_id, Vendor.organization_id == current_user.organization_id)
    )
    v = result.scalar_one_or_none()
    if not v:
        raise HTTPException(404, detail="Vendor not found.")
    for key, val in data.model_dump(exclude_none=True).items():
        setattr(v, key, val)
    await db.commit()
    await db.refresh(v)
    return _vendor_out(v)


@router.delete("/vendors/{vendor_id}")
async def delete_vendor(
    vendor_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    result = await db.execute(
        select(Vendor).where(Vendor.id == vendor_id, Vendor.organization_id == current_user.organization_id)
    )
    v = result.scalar_one_or_none()
    if not v:
        raise HTTPException(404, detail="Vendor not found.")
    await db.delete(v)
    await db.commit()
    return {"message": "Vendor deleted."}


# ── Bills (AP) ───────────────────────────────────────


class BillLineIn(BaseModel):
    description: str
    quantity: float = 1
    unit_price: float
    amount: float
    account_id: str | None = None


class BillCreate(BaseModel):
    vendor_id: str
    bill_number: str
    bill_date: date
    due_date: date
    subtotal: float
    tax_amount: float = 0
    total: float
    memo: str | None = None
    lines: list[BillLineIn]


class BillUpdate(BaseModel):
    status: str | None = None
    memo: str | None = None


def _bill_out(b: Bill) -> dict:
    return {
        "id": str(b.id),
        "vendor_id": str(b.vendor_id),
        "vendor_name": b.vendor.name if b.vendor else None,
        "bill_number": b.bill_number,
        "bill_date": b.bill_date.isoformat() if b.bill_date else None,
        "due_date": b.due_date.isoformat() if b.due_date else None,
        "subtotal": float(b.subtotal),
        "tax_amount": float(b.tax_amount),
        "total": float(b.total),
        "status": b.status,
        "memo": b.memo,
        "lines": [
            {
                "id": str(line.id),
                "description": line.description,
                "quantity": float(line.quantity),
                "unit_price": float(line.unit_price),
                "amount": float(line.amount),
                "account_id": str(line.account_id) if line.account_id else None,
            }
            for line in (b.lines or [])
        ],
        "paid_amount": sum(float(p.amount) for p in (b.payments or [])),
        "created_at": b.created_at.isoformat() if b.created_at else None,
    }


@router.get("/bills")
async def list_bills(
    status: str | None = None,
    vendor_id: str | None = None,
    skip: int = 0,
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    query = select(Bill).where(Bill.organization_id == current_user.organization_id)
    if status:
        query = query.where(Bill.status == status)
    if vendor_id:
        query = query.where(Bill.vendor_id == vendor_id)
    total = (await db.execute(
        select(func.count(Bill.id)).where(Bill.organization_id == current_user.organization_id)
    )).scalar() or 0
    result = await db.execute(
        query.order_by(Bill.created_at.desc()).offset(skip).limit(limit)
        .options(selectinload(Bill.lines), selectinload(Bill.payments), selectinload(Bill.vendor))
    )
    return {"total": total, "bills": [_bill_out(b) for b in result.scalars().all()]}


@router.post("/bills", status_code=201)
async def create_bill(
    data: BillCreate,
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    oid = current_user.organization_id
    if not oid:
        raise HTTPException(400, detail="Organization required.")

    vendor_r = await db.execute(select(Vendor).where(Vendor.id == data.vendor_id, Vendor.organization_id == oid))
    if not vendor_r.scalar_one_or_none():
        raise HTTPException(400, detail="Vendor not found.")

    bill = Bill(
        organization_id=oid,
        vendor_id=data.vendor_id,
        bill_number=data.bill_number,
        bill_date=data.bill_date,
        due_date=data.due_date,
        subtotal=data.subtotal,
        tax_amount=data.tax_amount,
        total=data.total,
        memo=data.memo,
        status="open",
    )
    db.add(bill)
    await db.flush()

    for line in data.lines:
        db.add(BillLineItem(
            bill_id=bill.id,
            description=line.description,
            quantity=line.quantity,
            unit_price=line.unit_price,
            amount=line.amount,
            account_id=UUID(line.account_id) if line.account_id else None,
        ))

    # Post to ledger
    expense_acct = None
    payable_acct = None
    accounts = await db.execute(
        select(ChartOfAccount).where(
            ChartOfAccount.organization_id == oid,
            ChartOfAccount.is_system,
        )
    )
    for a in accounts.scalars().all():
        if a.type == "expense" and not expense_acct:
            expense_acct = a.id
        if a.type == "liability" and not payable_acct:
            payable_acct = a.id

    if expense_acct and payable_acct:
        try:
            await LedgerService.post_entry(
                db=db,
                organization_id=oid,
                lines=[
                    {"account_id": expense_acct, "debit": data.total, "credit": 0},
                    {"account_id": payable_acct, "debit": 0, "credit": data.total},
                ],
                entry_date=data.bill_date,
                source_type="bill",
                source_id=bill.id,
                reference=data.bill_number,
                memo=f"Bill {data.bill_number} from vendor",
            )
        except LedgerError:
            pass

    await db.commit()
    await db.refresh(bill)
    result = await db.execute(
        select(Bill).where(Bill.id == bill.id)
        .options(selectinload(Bill.lines), selectinload(Bill.payments), selectinload(Bill.vendor))
    )
    return _bill_out(result.scalar_one())


@router.get("/bills/{bill_id}")
async def get_bill(
    bill_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    result = await db.execute(
        select(Bill).where(Bill.id == bill_id, Bill.organization_id == current_user.organization_id)
        .options(selectinload(Bill.lines), selectinload(Bill.payments), selectinload(Bill.vendor))
    )
    b = result.scalar_one_or_none()
    if not b:
        raise HTTPException(404, detail="Bill not found.")
    return _bill_out(b)


@router.put("/bills/{bill_id}")
async def update_bill(
    bill_id: UUID,
    data: BillUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    result = await db.execute(
        select(Bill).where(Bill.id == bill_id, Bill.organization_id == current_user.organization_id)
    )
    b = result.scalar_one_or_none()
    if not b:
        raise HTTPException(404, detail="Bill not found.")
    if data.status is not None:
        if data.status not in ("draft", "open", "paid", "overdue", "cancelled"):
            raise HTTPException(400, detail="Invalid status.")
        b.status = data.status
    if data.memo is not None:
        b.memo = data.memo
    await db.commit()
    return {"message": "Bill updated."}


class BillPayRequest(BaseModel):
    amount: float
    payment_method: str | None = None
    reference: str | None = None


@router.post("/bills/{bill_id}/pay")
async def pay_bill(
    bill_id: UUID,
    data: BillPayRequest,
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    oid = current_user.organization_id
    if not oid:
        raise HTTPException(400, detail="Organization required.")

    result = await db.execute(
        select(Bill).where(Bill.id == bill_id, Bill.organization_id == oid)
    )
    b = result.scalar_one_or_none()
    if not b:
        raise HTTPException(404, detail="Bill not found.")
    if b.status == "paid":
        raise HTTPException(400, detail="Bill is already paid.")

    payment = VendorPayment(
        organization_id=oid,
        bill_id=bill_id,
        amount=data.amount,
        payment_method=data.payment_method,
        reference=data.reference,
        paid_at=datetime.utcnow(),
    )
    db.add(payment)

    # Update bill status
    total_paid = sum(float(p.amount) for p in b.payments) + data.amount
    if total_paid >= float(b.total) - 0.01:
        b.status = "paid"

    # Post to ledger: debit accounts_payable, credit cash/bank
    payable_acct = None
    cash_acct = None
    accounts = await db.execute(
        select(ChartOfAccount).where(
            ChartOfAccount.organization_id == oid,
            ChartOfAccount.is_system,
        )
    )
    for a in accounts.scalars().all():
        if a.type == "liability" and not payable_acct:
            payable_acct = a.id
        if a.type == "asset" and not cash_acct:
            cash_acct = a.id

    if payable_acct and cash_acct:
        try:
            await LedgerService.post_entry(
                db=db,
                organization_id=oid,
                lines=[
                    {"account_id": payable_acct, "debit": data.amount, "credit": 0},
                    {"account_id": cash_acct, "debit": 0, "credit": data.amount},
                ],
                entry_date=date.today(),
                source_type="vendor_payment",
                source_id=payment.id,
                reference=data.reference or b.bill_number,
                memo=f"Payment for bill {b.bill_number}",
            )
        except LedgerError:
            pass

    await db.commit()
    return {"message": "Payment recorded.", "bill_status": b.status}
