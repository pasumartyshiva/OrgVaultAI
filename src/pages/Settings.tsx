import { useState, useEffect } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Shield, Key, Cpu, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react'
import { useUiStore } from '../store/ui.store'

interface LicenseStatus {
  success: boolean
  status: string
  tier?: string
  expiresAt?: string
  activatedAt?: string
  bypassMode?: boolean
}

interface HardwareIdResult {
  success: boolean
  hardwareId?: string
}

export default function Settings() {
  const { addToast, setLicenseStatus } = useUiStore()
  const [licenseKey, setLicenseKey] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [showApiKey, setShowApiKey] = useState(false)

  const { data: licenseData, refetch: refetchLicense } = useQuery<LicenseStatus>({
    queryKey: ['license-status'],
    queryFn: async () => {
      if (!window.orgvault) return { success: true, status: 'dev' }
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
        addToast({ type: 'success', title: 'License activated!', message: `Tier: ${r.tier}` })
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

  const statusIcon = licenseData?.status === 'active' ? CheckCircle2 :
    licenseData?.status === 'expired' ? XCircle : AlertTriangle

  const statusColor = licenseData?.status === 'active' ? 'text-green-400' :
    licenseData?.status === 'expired' ? 'text-red-400' : 'text-yellow-400'

  return (
    <div className="space-y-6 max-w-2xl">
      <h2 className="text-lg font-semibold text-foreground">Settings</h2>

      {/* License section */}
      <section className="bg-card border border-border rounded-lg p-5">
        <div className="flex items-center gap-2 mb-4">
          <Shield className="w-5 h-5 text-primary" />
          <h3 className="font-medium text-foreground">License</h3>
        </div>

        {/* Current status */}
        <div className="flex items-center gap-3 p-3 bg-secondary rounded-md mb-4">
          {(() => {
            const Icon = statusIcon
            return <Icon className={`w-5 h-5 ${statusColor} shrink-0`} />
          })()}
          <div>
            <p className="text-sm font-medium text-foreground capitalize">
              {licenseData?.bypassMode ? 'Dev Mode (Bypass)' : licenseData?.status ?? 'Unknown'}
            </p>
            {licenseData?.tier && (
              <p className="text-xs text-muted-foreground">Tier: {licenseData.tier}</p>
            )}
            {licenseData?.expiresAt && (
              <p className="text-xs text-muted-foreground">
                Expires: {new Date(licenseData.expiresAt).toLocaleDateString()}
              </p>
            )}
          </div>
        </div>

        {/* Hardware ID */}
        <div className="mb-4">
          <div className="flex items-center gap-2 mb-1">
            <Cpu className="w-3.5 h-3.5 text-muted-foreground" />
            <label className="text-xs font-medium text-muted-foreground">Hardware ID</label>
          </div>
          <code className="block text-xs bg-secondary px-3 py-2 rounded-md text-muted-foreground font-mono select-text">
            {hwData?.hardwareId ?? 'Loading...'}
          </code>
          <p className="text-xs text-muted-foreground mt-1">
            Share this ID when purchasing a license.
          </p>
        </div>

        {/* Activate form */}
        {licenseData?.status !== 'active' && !licenseData?.bypassMode && (
          <form
            onSubmit={(e) => { e.preventDefault(); activateMutation.mutate(licenseKey) }}
            className="space-y-3"
          >
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                License Key
              </label>
              <input
                value={licenseKey}
                onChange={(e) => setLicenseKey(e.target.value)}
                placeholder="ORGV-XXXX-XXXX-XXXX-XXXX"
                required
                className="w-full px-3 py-2 bg-secondary border border-border rounded-md text-sm font-mono focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <button
              type="submit"
              disabled={activateMutation.isPending || !licenseKey}
              className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors"
            >
              {activateMutation.isPending && (
                <div className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
              )}
              Activate License
            </button>
          </form>
        )}

        {licenseData?.status === 'active' && !licenseData?.bypassMode && (
          <button
            onClick={() => deactivateMutation.mutate()}
            disabled={deactivateMutation.isPending}
            className="text-sm text-destructive hover:underline"
          >
            Deactivate license
          </button>
        )}
      </section>

      {/* Claude API section */}
      <section className="bg-card border border-border rounded-lg p-5">
        <div className="flex items-center gap-2 mb-4">
          <Key className="w-5 h-5 text-primary" />
          <h3 className="font-medium text-foreground">Claude AI API Key</h3>
        </div>
        <p className="text-sm text-muted-foreground mb-3">
          Required for AI-powered analysis and recommendations. Set this in your <code className="text-primary">.env</code> file as{' '}
          <code className="text-primary">VITE_CLAUDE_API_KEY</code>.
        </p>
        <div className="p-3 bg-secondary rounded-md text-xs text-muted-foreground font-mono">
          VITE_CLAUDE_API_KEY=sk-ant-...
        </div>
      </section>

      {/* App info */}
      <section className="bg-card border border-border rounded-lg p-5">
        <h3 className="font-medium text-foreground mb-3">About</h3>
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Version</dt>
            <dd className="text-foreground font-mono">1.0.0</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Build</dt>
            <dd className="text-foreground font-mono">Phase 1</dd>
          </div>
        </dl>
      </section>
    </div>
  )
}
