import { useState, useEffect } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import {
  Shield, Key, Cpu, CheckCircle2, XCircle, AlertTriangle,
  Check, X, Sparkles, Building2, Users, Infinity,
} from 'lucide-react'
import { useUiStore } from '../store/ui.store'

interface LicenseStatus {
  success: boolean
  status: string
  tier?: string
  seats?: number
  expiresAt?: string
  activatedAt?: string
  bypassMode?: boolean
}

interface HardwareIdResult {
  success: boolean
  hardwareId?: string
}

const TIER_FEATURES: Record<string, {
  icon: React.ElementType
  label: string
  orgs: string
  features: { name: string; included: boolean }[]
  badge?: string
}> = {
  solo: {
    icon: Building2,
    label: 'Solo',
    orgs: '1 org',
    features: [
      { name: 'Full security scan (all analyzers)', included: true },
      { name: 'Sharing & permissions analysis', included: true },
      { name: 'Apex & Flow code analysis', included: true },
      { name: 'Risk scoring', included: true },
      { name: 'AI-powered recommendations', included: false },
      { name: 'PDF report export', included: false },
      { name: 'Multi-org management', included: false },
      { name: 'White-label reports', included: false },
    ],
  },
  team: {
    icon: Users,
    label: 'Team',
    orgs: 'Up to 5 orgs',
    badge: 'Popular',
    features: [
      { name: 'Full security scan (all analyzers)', included: true },
      { name: 'Sharing & permissions analysis', included: true },
      { name: 'Apex & Flow code analysis', included: true },
      { name: 'Risk scoring', included: true },
      { name: 'AI-powered recommendations', included: true },
      { name: 'PDF report export', included: true },
      { name: 'Multi-org management', included: true },
      { name: 'White-label reports', included: false },
    ],
  },
  enterprise: {
    icon: Infinity,
    label: 'Enterprise',
    orgs: 'Unlimited orgs',
    features: [
      { name: 'Full security scan (all analyzers)', included: true },
      { name: 'Sharing & permissions analysis', included: true },
      { name: 'Apex & Flow code analysis', included: true },
      { name: 'Risk scoring', included: true },
      { name: 'AI-powered recommendations', included: true },
      { name: 'PDF report export', included: true },
      { name: 'Multi-org management', included: true },
      { name: 'White-label reports', included: true },
    ],
  },
}

export default function Settings() {
  const { addToast, setLicenseStatus } = useUiStore()
  const [licenseKey, setLicenseKey] = useState('')

  const { data: licenseData, refetch: refetchLicense } = useQuery<LicenseStatus>({
    queryKey: ['license-status'],
    queryFn: async () => {
      if (!window.orgvault) return { success: true, status: 'dev', bypassMode: true }
      return window.orgvault.license.getStatus() as Promise<LicenseStatus>
    },
  })

  const { data: hwData } = useQuery<HardwareIdResult>({
    queryKey: ['hardware-id'],
    queryFn: async () => {
      if (!window.orgvault) return { success: true, hardwareId: 'DEV-MODE' }
      return window.orgvault.license.getHardwareId() as Promise<HardwareIdResult>
    },
  })

  useEffect(() => {
    if (licenseData?.status) {
      setLicenseStatus(licenseData.status as 'active' | 'inactive' | 'expired' | 'trial')
    }
  }, [licenseData, setLicenseStatus])

  const activateMutation = useMutation({
    mutationFn: async (key: string) => {
      if (!window.orgvault) throw new Error('Not running in Electron')
      return window.orgvault.license.activate(key) as Promise<{ success: boolean; error?: string; tier?: string }>
    },
    onSuccess: (result) => {
      const r = result as { success: boolean; error?: string; tier?: string }
      if (r.success) {
        addToast({ type: 'success', title: 'License activated!', message: `Tier: ${r.tier ?? 'unknown'}` })
        setLicenseKey('')
        refetchLicense()
      } else {
        addToast({ type: 'error', title: 'Activation failed', message: r.error })
      }
    },
    onError: (err: Error) => addToast({ type: 'error', title: 'Error', message: err.message }),
  })

  const deactivateMutation = useMutation({
    mutationFn: async () => {
      if (!window.orgvault) throw new Error('Not running in Electron')
      return window.orgvault.license.deactivate()
    },
    onSuccess: () => {
      addToast({ type: 'success', title: 'License deactivated' })
      refetchLicense()
    },
  })

  const isActive = licenseData?.status === 'active' || licenseData?.bypassMode
  const currentTier = licenseData?.tier ?? (licenseData?.bypassMode ? 'enterprise' : null)

  const statusIcon = isActive ? CheckCircle2 : licenseData?.status === 'expired' ? XCircle : AlertTriangle
  const statusColor = isActive ? 'text-green-400' : licenseData?.status === 'expired' ? 'text-red-400' : 'text-yellow-400'
  const StatusIcon = statusIcon

  return (
    <div className="space-y-6 max-w-3xl">
      <h2 className="text-lg font-semibold text-foreground">Settings</h2>

      {/* ─── LICENSE SECTION ─── */}
      <section className="bg-card border border-border rounded-lg p-5">
        <div className="flex items-center gap-2 mb-4">
          <Shield className="w-5 h-5 text-primary" />
          <h3 className="font-semibold text-foreground">License</h3>
        </div>

        {/* Current status bar */}
        <div className="flex items-center gap-3 p-3 bg-secondary rounded-md mb-5">
          <StatusIcon className={`w-5 h-5 ${statusColor} shrink-0`} />
          <div className="flex-1">
            <p className="text-sm font-semibold text-foreground capitalize">
              {licenseData?.bypassMode ? 'Developer Mode (All features unlocked)' : licenseData?.status ?? 'Unknown'}
              {currentTier && !licenseData?.bypassMode && ` — ${currentTier.charAt(0).toUpperCase() + currentTier.slice(1)} tier`}
            </p>
            <div className="flex gap-4 mt-0.5">
              {licenseData?.expiresAt && (
                <p className="text-xs text-muted-foreground">
                  Expires {new Date(licenseData.expiresAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
                </p>
              )}
              {licenseData?.seats && (
                <p className="text-xs text-muted-foreground">{licenseData.seats} seat{licenseData.seats !== 1 ? 's' : ''}</p>
              )}
            </div>
          </div>
          {isActive && !licenseData?.bypassMode && (
            <button
              onClick={() => deactivateMutation.mutate()}
              disabled={deactivateMutation.isPending}
              className="text-xs text-destructive hover:underline"
            >
              Deactivate
            </button>
          )}
        </div>

        {/* Hardware ID */}
        <div className="mb-5">
          <div className="flex items-center gap-2 mb-1.5">
            <Cpu className="w-3.5 h-3.5 text-muted-foreground" />
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Hardware ID</label>
          </div>
          <div className="flex items-center gap-2">
            <code className="flex-1 text-xs bg-secondary px-3 py-2 rounded-md text-muted-foreground font-mono select-all border border-border">
              {hwData?.hardwareId ?? 'Loading...'}
            </code>
          </div>
          <p className="text-xs text-muted-foreground mt-1.5">
            Provide this ID when purchasing a license. Each license is tied to one machine.
          </p>
        </div>

        {/* Activate form */}
        {!isActive && (
          <form
            onSubmit={(e) => { e.preventDefault(); if (licenseKey.trim()) activateMutation.mutate(licenseKey.trim()) }}
            className="space-y-3"
          >
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">Activate License Key</label>
              <input
                value={licenseKey}
                onChange={(e) => setLicenseKey(e.target.value)}
                placeholder="ORGVLT-XXXX-XXXX-XXXX-XXXX"
                required
                className="w-full px-3 py-2 bg-secondary border border-border rounded-md text-sm font-mono focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <button
              type="submit"
              disabled={activateMutation.isPending || !licenseKey.trim()}
              className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors"
            >
              {activateMutation.isPending && (
                <div className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
              )}
              Activate License
            </button>
          </form>
        )}
      </section>

      {/* ─── TIER COMPARISON ─── */}
      <section className="bg-card border border-border rounded-lg p-5">
        <div className="flex items-center gap-2 mb-4">
          <Sparkles className="w-5 h-5 text-primary" />
          <h3 className="font-semibold text-foreground">Plan Features</h3>
        </div>

        <div className="grid grid-cols-3 gap-4">
          {Object.entries(TIER_FEATURES).map(([key, tier]) => {
            const TierIcon = tier.icon
            const isCurrent = currentTier?.toLowerCase() === key
            return (
              <div
                key={key}
                className={`rounded-lg border p-4 ${
                  isCurrent
                    ? 'border-primary/60 bg-primary/5'
                    : 'border-border bg-secondary/30'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    <TierIcon className="w-4 h-4 text-muted-foreground" />
                    <span className="font-semibold text-foreground text-sm">{tier.label}</span>
                  </div>
                  {tier.badge && (
                    <span className="text-xs px-1.5 py-0.5 bg-primary/15 text-primary rounded font-medium">{tier.badge}</span>
                  )}
                  {isCurrent && (
                    <span className="text-xs px-1.5 py-0.5 bg-green-500/15 text-green-400 rounded font-medium">Current</span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground mb-3">{tier.orgs}</p>
                <ul className="space-y-1.5">
                  {tier.features.map((f) => (
                    <li key={f.name} className="flex items-start gap-1.5">
                      {f.included
                        ? <Check className="w-3.5 h-3.5 text-green-400 shrink-0 mt-0.5" />
                        : <X className="w-3.5 h-3.5 text-muted-foreground/40 shrink-0 mt-0.5" />
                      }
                      <span className={`text-xs ${f.included ? 'text-foreground' : 'text-muted-foreground/60'}`}>
                        {f.name}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })}
        </div>
      </section>

      {/* ─── CLAUDE AI API KEY ─── */}
      <section className="bg-card border border-border rounded-lg p-5">
        <div className="flex items-center gap-2 mb-4">
          <Key className="w-5 h-5 text-primary" />
          <h3 className="font-semibold text-foreground">Claude AI Configuration</h3>
        </div>
        <p className="text-sm text-muted-foreground mb-3">
          Required for AI-powered analysis, recommendations, and executive summary generation.
          Available on Team and Enterprise plans.
        </p>
        <div className="bg-secondary border border-border rounded-md p-3 mb-3">
          <p className="text-xs text-muted-foreground font-medium mb-2">Configure in your <code className="text-primary font-mono">.env</code> file:</p>
          <code className="text-xs text-foreground font-mono">ANTHROPIC_API_KEY=sk-ant-api03-...</code>
        </div>
        <p className="text-xs text-muted-foreground">
          The key is read at startup from the environment. Restart the app after updating.{' '}
          <span className="text-primary">Get an API key at console.anthropic.com</span>
        </p>
      </section>

      {/* ─── APP INFO ─── */}
      <section className="bg-card border border-border rounded-lg p-5">
        <h3 className="font-semibold text-foreground mb-3">About OrgVault AI</h3>
        <dl className="space-y-2.5 text-sm">
          <div className="flex justify-between items-center">
            <dt className="text-muted-foreground">Version</dt>
            <dd className="text-foreground font-mono">1.0.0</dd>
          </div>
          <div className="flex justify-between items-center">
            <dt className="text-muted-foreground">Build</dt>
            <dd className="text-foreground font-mono">Phases 1–14</dd>
          </div>
          <div className="flex justify-between items-center">
            <dt className="text-muted-foreground">Platform</dt>
            <dd className="text-foreground">macOS (Electron)</dd>
          </div>
          <div className="flex justify-between items-center">
            <dt className="text-muted-foreground">License</dt>
            <dd className="text-foreground">Proprietary — All rights reserved</dd>
          </div>
        </dl>
      </section>
    </div>
  )
}
