from typing import Optional, List
from uuid import UUID
from datetime import date, datetime

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func

from app.models.accounting import JournalEntry, JournalEntryLine, ChartOfAccount


class LedgerError(Exception):
    pass


class LedgerService:

    @staticmethod
    async def post_entry(
        db: AsyncSession,
        organization_id: UUID,
        lines: List[dict],
        entry_date: Optional[date] = None,
        source_type: Optional[str] = None,
        source_id: Optional[UUID] = None,
        memo: Optional[str] = None,
        reference: Optional[str] = None,
    ) -> JournalEntry:
        """Create and post a double-entry journal entry.

        Each line dict::
            {"account_id": UUID, "debit": Decimal, "credit": Decimal,
             "memo": Optional[str], "dimension_*": Optional[UUID]}
        """
        if not lines:
            raise LedgerError("Journal entry must have at least one line.")

        total_debit = sum(float(l.get("debit", 0) or 0) for l in lines)
        total_credit = sum(float(l.get("credit", 0) or 0) for l in lines)

        if abs(total_debit - total_credit) > 0.001:
            raise LedgerError(
                f"Debits ({total_debit:.2f}) must equal credits ({total_credit:.2f})."
            )

        # Validate accounts exist and belong to the org
        for line in lines:
            aid = line.get("account_id")
            if not aid:
                raise LedgerError("Each line must have an account_id.")
            r = await db.execute(
                select(ChartOfAccount).where(
                    ChartOfAccount.id == aid,
                    ChartOfAccount.organization_id == organization_id,
                )
            )
            if not r.scalar_one_or_none():
                raise LedgerError(f"Account {aid} not found in this organization.")

        entry = JournalEntry(
            organization_id=organization_id,
            entry_date=entry_date or date.today(),
            reference=reference,
            source_type=source_type,
            source_id=source_id,
            memo=memo,
            is_posted=True,
            posted_at=datetime.utcnow(),
        )
        db.add(entry)
        await db.flush()

        for line in lines:
            db.add(JournalEntryLine(
                journal_entry_id=entry.id,
                account_id=line["account_id"],
                debit=line.get("debit", 0) or 0,
                credit=line.get("credit", 0) or 0,
                memo=line.get("memo"),
                dimension_department_id=line.get("dimension_department_id"),
                dimension_project_id=line.get("dimension_project_id"),
                dimension_customer_id=line.get("dimension_customer_id"),
                dimension_vendor_id=line.get("dimension_vendor_id"),
            ))

        await db.flush()
        return entry

    @staticmethod
    async def get_account_balance(
        db: AsyncSession,
        account_id: UUID,
        organization_id: UUID,
        as_of: Optional[date] = None,
    ) -> float:
        """Return the net balance for a single account (debits - credits)."""
        query = select(
            func.coalesce(func.sum(JournalEntryLine.debit), 0) -
            func.coalesce(func.sum(JournalEntryLine.credit), 0)
        ).select_from(JournalEntryLine).join(
            JournalEntry, JournalEntry.id == JournalEntryLine.journal_entry_id
        ).where(
            JournalEntryLine.account_id == account_id,
            JournalEntry.organization_id == organization_id,
            JournalEntry.is_posted == True,
        )
        if as_of:
            query = query.where(JournalEntry.entry_date <= as_of)
        result = await db.execute(query)
        return float(result.scalar() or 0)

    @staticmethod
    async def trial_balance(
        db: AsyncSession,
        organization_id: UUID,
        as_of: Optional[date] = None,
    ) -> list:
        """Return account balances for trial balance report."""
        query = select(
            JournalEntryLine.account_id,
            func.coalesce(func.sum(JournalEntryLine.debit), 0),
            func.coalesce(func.sum(JournalEntryLine.credit), 0),
        ).join(
            JournalEntry, JournalEntry.id == JournalEntryLine.journal_entry_id
        ).where(
            JournalEntry.organization_id == organization_id,
            JournalEntry.is_posted == True,
        )
        if as_of:
            query = query.where(JournalEntry.entry_date <= as_of)
        query = query.group_by(JournalEntryLine.account_id)
        result = await db.execute(query)

        balances = []
        for row in result.all():
            account = await db.get(ChartOfAccount, row.account_id)
            if account:
                balance = float(row[1] - row[2])
                balances.append({
                    "account_id": str(row.account_id),
                    "account_code": account.code,
                    "account_name": account.name,
                    "account_type": account.type,
                    "debit_total": float(row[1]),
                    "credit_total": float(row[2]),
                    "balance": balance,
                })
        return balances

    @staticmethod
    async def income_statement(
        db: AsyncSession,
        organization_id: UUID,
        from_date: date,
        to_date: date,
    ) -> dict:
        """Return revenue and expense totals for P&L."""
        query = select(
            ChartOfAccount.type,
            func.coalesce(func.sum(JournalEntryLine.debit), 0) -
            func.coalesce(func.sum(JournalEntryLine.credit), 0),
        ).join(
            JournalEntry, JournalEntry.id == JournalEntryLine.journal_entry_id
        ).join(
            ChartOfAccount, ChartOfAccount.id == JournalEntryLine.account_id
        ).where(
            JournalEntry.organization_id == organization_id,
            JournalEntry.is_posted == True,
            JournalEntry.entry_date.between(from_date, to_date),
            ChartOfAccount.type.in_(["revenue", "expense"]),
        ).group_by(ChartOfAccount.type)
        result = await db.execute(query)

        income = {"total_revenue": 0, "total_expenses": 0, "net_income": 0, "accounts": []}
        for row in result.all():
            balance = float(row[1])
            income["accounts"].append({"type": row[0], "balance": balance})
            if row[0] == "revenue":
                income["total_revenue"] += balance
            else:
                income["total_expenses"] += abs(balance)

        income["net_income"] = income["total_revenue"] - income["total_expenses"]
        return income

    @staticmethod
    async def balance_sheet(
        db: AsyncSession,
        organization_id: UUID,
        as_of: date,
    ) -> dict:
        """Return asset/liability/equity totals."""
        balances = await LedgerService.trial_balance(db, organization_id, as_of)

        sheet = {"assets": 0, "liabilities": 0, "equity": 0, "accounts": []}
        for b in balances:
            if b["account_type"] in ("asset",):
                sheet["assets"] += b["balance"]
            elif b["account_type"] in ("liability",):
                sheet["liabilities"] += abs(b["balance"])
            elif b["account_type"] in ("equity",):
                sheet["equity"] += b["balance"]
            sheet["accounts"].append(b)

        return sheet
