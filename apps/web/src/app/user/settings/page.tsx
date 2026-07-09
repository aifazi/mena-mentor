'use client';

import { useState, useEffect, useRef } from 'react';
import { useAuth } from '@/stores/auth-store';
import { api } from '@/lib/api';
import { useI18n } from '@/i18n';
import QRCode from 'qrcode';

type Tab = 'security' | 'sessions';

interface Session {
  id: string;
  created_at: string;
  device_fingerprint: string | null;
}

export default function UserSettingsPage() {
  const user = useAuth((s) => s.user);
  const [tab, setTab] = useState<Tab>('security');
  const { t } = useI18n();
  const ts = t.userPortal.settings;

  return (
    <div className="p-6 lg:p-8 max-w-3xl mx-auto">
      <div className="mb-6">
        <p className="text-[10px] font-mono tracking-[3px] text-muted-foreground uppercase mb-1">
          {t.userPortal.account}
        </p>
        <h1 className="text-2xl font-bold">{ts.title}</h1>
      </div>

      <div className="flex gap-4 mb-8 border-b border-border">
        <button
          onClick={() => setTab('security')}
          className={`pb-3 text-sm font-medium transition-colors border-b-2 ${tab === 'security' ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
        >
          {ts.tabs.security}
        </button>
        <button
          onClick={() => setTab('sessions')}
          className={`pb-3 text-sm font-medium transition-colors border-b-2 ${tab === 'sessions' ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
        >
          {ts.tabs.sessions}
        </button>
      </div>

      {tab === 'security' && <SecurityTab user={user} />}
      {tab === 'sessions' && <SessionsTab />}
    </div>
  );
}

function SecurityTab({ user }: { user: any }) {
  const { t } = useI18n();
  const tss = t.userPortal.settings.security;
  const [secret, setSecret] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [verifyCode, setVerifyCode] = useState('');
  const [msg, setMsg] = useState('');
  const [msgType, setMsgType] = useState<'success' | 'error'>('success');
  const [loading, setLoading] = useState(false);
  const [mfaEnabled, setMfaEnabled] = useState(user?.mfa_enabled || false);
  const [disablePassword, setDisablePassword] = useState('');

  const setupMfa = async () => {
    setLoading(true);
    setMsg('');
    try {
      const { data } = await api.post('/auth/mfa/setup');
      setSecret(data.secret);
      const url = await QRCode.toDataURL(data.provisioning_uri, { width: 256, margin: 2 });
      setQrDataUrl(url);
    } catch (err: any) {
      setMsg(err.response?.data?.detail || tss.setupFailed);
      setMsgType('error');
    } finally {
      setLoading(false);
    }
  };

  const verifyMfa = async () => {
    setLoading(true);
    setMsg('');
    try {
      await api.post('/auth/mfa/verify', { code: verifyCode });
      setMfaEnabled(true);
      setMsg(tss.enabledMsg);
      setMsgType('success');
      setSecret('');
      setQrDataUrl('');
      setVerifyCode('');
    } catch (err: any) {
      setMsg(err.response?.data?.detail || tss.invalidCode);
      setMsgType('error');
    } finally {
      setLoading(false);
    }
  };

  const disableMfa = async () => {
    setLoading(true);
    setMsg('');
    try {
      await api.post('/auth/mfa/disable', { password: disablePassword });
      setMfaEnabled(false);
      setMsg(tss.disabledMsg);
      setMsgType('success');
      setDisablePassword('');
    } catch (err: any) {
      setMsg(err.response?.data?.detail || tss.wrongPassword);
      setMsgType('error');
    } finally {
      setLoading(false);
    }
  };

  const sendVerifyEmail = async () => {
    setLoading(true);
    setMsg('');
    try {
      const { data } = await api.post('/auth/email/verify/send');
      setMsg(data.message || tss.verificationSent);
      setMsgType('success');
    } catch (err: any) {
      setMsg(err.response?.data?.detail || tss.verificationFailed);
      setMsgType('error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      {msg && (
        <div
          className={`text-xs rounded-xl px-4 py-3 border ${msgType === 'success' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-destructive/10 border-destructive/20 text-destructive'}`}
        >
          {msg}
        </div>
      )}

      {/* MFA Section */}
      <div className="rounded-xl border border-border bg-card p-6 space-y-4">
        <h3 className="text-sm font-semibold">{tss.mfaTitle}</h3>
        {!mfaEnabled && !qrDataUrl && (
          <button
            onClick={setupMfa}
            disabled={loading}
            className="bg-primary text-primary-foreground px-6 py-2.5 rounded-full text-sm font-medium hover:bg-primary/90 transition-all disabled:opacity-50"
          >
            {loading ? tss.settingUp : tss.setup}
          </button>
        )}

        {qrDataUrl && (
          <div className="space-y-4">
            <p className="text-xs text-muted-foreground">{tss.scanHint}</p>
            <div className="inline-block p-3 bg-white rounded-xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qrDataUrl} alt="MFA QR Code" className="w-48 h-48" />
            </div>
            <p className="text-2xs text-muted-foreground break-all font-mono">
              {tss.secret}: {secret}
            </p>
            <div className="flex gap-2">
              <input
                value={verifyCode}
                onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                className="w-32 h-11 px-4 rounded-xl bg-background border border-border text-sm text-center tracking-[0.3em] focus:outline-none focus:border-primary/50"
                inputMode="numeric"
              />
              <button
                onClick={verifyMfa}
                disabled={loading || verifyCode.length !== 6}
                className="bg-primary text-primary-foreground px-6 py-2.5 rounded-full text-sm font-medium hover:bg-primary/90 transition-all disabled:opacity-50"
              >
                {tss.verify}
              </button>
            </div>
          </div>
        )}

        {mfaEnabled && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span className="text-xs text-emerald-400">{tss.enabled}</span>
            </div>
            <div className="flex gap-2">
              <input
                type="password"
                value={disablePassword}
                onChange={(e) => setDisablePassword(e.target.value)}
                placeholder={tss.disablePlaceholder}
                className="flex-1 h-11 px-4 rounded-xl bg-background border border-border text-sm focus:outline-none focus:border-primary/50"
              />
              <button
                onClick={disableMfa}
                disabled={loading || !disablePassword}
                className="bg-destructive text-destructive-foreground px-6 py-2.5 rounded-full text-sm font-medium hover:bg-destructive/90 transition-all disabled:opacity-50"
              >
                {tss.disable}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Email Verification Section */}
      <div className="rounded-xl border border-border bg-card p-6 space-y-4">
        <h3 className="text-sm font-semibold">{tss.emailTitle}</h3>
        <div className="flex items-center gap-2">
          <span
            className={`w-2 h-2 rounded-full ${user?.email_verified ? 'bg-emerald-500' : 'bg-amber-500'}`}
          />
          <span className="text-xs text-muted-foreground">
            {user?.email_verified ? tss.emailVerified : tss.emailNotVerified}
          </span>
        </div>
        {!user?.email_verified && (
          <button
            onClick={sendVerifyEmail}
            disabled={loading}
            className="bg-primary text-primary-foreground px-6 py-2.5 rounded-full text-sm font-medium hover:bg-primary/90 transition-all disabled:opacity-50"
          >
            {loading ? tss.sending : tss.sendVerification}
          </button>
        )}
      </div>
    </div>
  );
}

function SessionsTab() {
  const { t } = useI18n();
  const tse = t.userPortal.settings.sessions;
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const fetched = useRef(false);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/auth/sessions');
      setSessions(data);
    } catch {
      setMsg(tse.loadFailed);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!fetched.current) {
      fetched.current = true;
      load();
    }
  }, []);

  const revoke = async (id: string) => {
    try {
      await api.delete(`/auth/sessions/${id}`);
      setSessions((prev) => prev.filter((s) => s.id !== id));
    } catch {
      setMsg(tse.revokeFailed);
    }
  };

  const revokeAll = async () => {
    try {
      await api.post('/auth/sessions/revoke-all');
      setSessions([]);
      setMsg(tse.allRevoked);
    } catch {
      setMsg(tse.revokeFailed);
    }
  };

  return (
    <div className="space-y-4">
      {msg && (
        <div className="text-xs bg-destructive/10 border border-destructive/20 rounded-xl px-4 py-3 text-destructive">
          {msg}
        </div>
      )}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">
          {tse.active} ({sessions.length})
        </h3>
        {sessions.length > 0 && (
          <button
            onClick={revokeAll}
            className="text-xs text-muted-foreground hover:text-destructive transition-colors"
          >
            {tse.revokeAll}
          </button>
        )}
      </div>
      {loading ? (
        <p className="text-xs text-muted-foreground">{tse.loading}</p>
      ) : sessions.length === 0 ? (
        <p className="text-xs text-muted-foreground">{tse.none}</p>
      ) : (
        <div className="space-y-2">
          {sessions.slice(0, 1).map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between p-3 rounded-xl bg-card border border-border"
            >
              <div>
                <p className="text-xs font-medium">{tse.current}</p>
                <p className="text-2xs text-muted-foreground">
                  {new Date(s.created_at).toLocaleString()}
                </p>
              </div>
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
            </div>
          ))}
          {sessions.slice(1).map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between p-3 rounded-xl bg-card border border-border"
            >
              <div>
                <p className="text-xs font-medium">
                  {s.device_fingerprint ? tse.knownDevice : tse.unknownDevice}
                </p>
                <p className="text-2xs text-muted-foreground">
                  {new Date(s.created_at).toLocaleString()}
                </p>
              </div>
              <button
                onClick={() => revoke(s.id)}
                className="text-2xs text-muted-foreground hover:text-destructive transition-colors"
              >
                {tse.revoke}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
