'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useI18n } from '@/i18n';
import { DynamicFields } from '@/components/DynamicFields';

interface CustomerDetail {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  user_status: string | null;
  preferred_contact_method: string | null;
  preferred_contact_time: string | null;
  account_manager_id: string | null;
  account_manager_name: string | null;
  organization_name: string | null;
  organization_id: string | null;
  nationality: string | null;
  country_of_residence: string | null;
  residency_status: string | null;
  intended_business_activity: string | null;
  preferred_emirate: string | null;
  setup_type: string | null;
  budget_range: string | null;
  target_timeline: string | null;
  number_of_shareholders: number | null;
  number_of_employees_planned: number | null;
  visa_required: boolean | null;
  office_requirement: string | null;
  application_count: number;
  ticket_count: number;
  document_count: number;
  created_at: string | null;
}

export default function CustomerDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { t } = useI18n();
  const tc = t.adminPortal.customers;
  const id = params.id as string;
  const [customer, setCustomer] = useState<CustomerDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get(`/admin/customers/${id}`)
      .then((res) => setCustomer(res.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <div className="text-center text-muted-foreground py-12">{t.common?.loading || 'Loading...'}</div>
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <button onClick={() => router.back()} className="text-xs text-primary hover:underline mb-4">
          &larr; {tc.back}
        </button>
        <div className="text-center py-12">
          <h2 className="text-xl font-bold mb-2">{tc.notFound}</h2>
          <p className="text-muted-foreground">{tc.notFoundDesc}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <button onClick={() => router.push('/admin-portal/customers')} className="text-xs text-primary hover:underline mb-4 inline-block">
        &larr; {tc.back}
      </button>

      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">{customer.full_name}</h1>
          <p className="text-sm text-muted-foreground">{customer.email}</p>
        </div>
        <span
          className={`text-xs px-3 py-1 rounded-full ${
            customer.user_status === 'active'
              ? 'bg-green-500/10 text-green-600'
              : 'bg-red-500/10 text-red-600'
          }`}
        >
          {customer.user_status === 'active' ? tc.active : tc.inactive}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-2xl font-bold">{customer.application_count}</div>
          <div className="text-xs text-muted-foreground">{tc.applicationsCount}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-2xl font-bold">{customer.ticket_count}</div>
          <div className="text-xs text-muted-foreground">{tc.ticketsCount}</div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-2xl font-bold">{customer.document_count}</div>
          <div className="text-xs text-muted-foreground">{tc.documentsCount}</div>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div className="rounded-xl border border-border bg-card p-5">
          <h2 className="font-semibold mb-4">{tc.accountInfo}</h2>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">{tc.fullName}</dt>
              <dd>{customer.full_name}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">{tc.email}</dt>
              <dd>{customer.email}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">{tc.phone}</dt>
              <dd>{customer.phone || '-'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">{tc.preferredContact}</dt>
              <dd className="capitalize">{customer.preferred_contact_method || '-'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">{tc.contactTime}</dt>
              <dd>{customer.preferred_contact_time || '-'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">{tc.organisation}</dt>
              <dd>{customer.organization_name || '-'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">{tc.accountManager}</dt>
              <dd>{customer.account_manager_name || tc.noManager}</dd>
            </div>
          </dl>
        </div>

        <div className="rounded-xl border border-border bg-card p-5">
          <h2 className="font-semibold mb-4">{tc.uaeProfile}</h2>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">{tc.nationality}</dt>
              <dd>{customer.nationality || '-'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">{tc.residency}</dt>
              <dd className="capitalize">{customer.residency_status?.replace('_', ' ') || '-'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">{tc.businessActivity}</dt>
              <dd className="text-right max-w-[200px]">{customer.intended_business_activity || '-'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">{tc.preferredEmirate}</dt>
              <dd className="capitalize">{customer.preferred_emirate?.replace('_', ' ') || '-'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">{tc.setupType}</dt>
              <dd className="capitalize">{customer.setup_type?.replace('_', ' ') || '-'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">{tc.budgetRange}</dt>
              <dd>{customer.budget_range || '-'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">{tc.timeline}</dt>
              <dd>{customer.target_timeline || '-'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">{tc.shareholders}</dt>
              <dd>{customer.number_of_shareholders ?? '-'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">{tc.visaRequired}</dt>
              <dd>{customer.visa_required ? 'Yes' : customer.visa_required === false ? 'No' : '-'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">{tc.officeRequirement}</dt>
              <dd>{customer.office_requirement || '-'}</dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="mt-6">
        <DynamicFields entityType="customer" entityId={customer.id} />
      </div>

      <div className="flex justify-end mt-6">
        <button
          onClick={() => router.push(`/admin-portal/customers/${id}/edit`)}
          className="bg-primary text-primary-foreground px-5 py-2 rounded-full text-sm font-medium hover:bg-primary/90 transition-all"
        >
          {tc.edit}
        </button>
      </div>
    </div>
  );
}
