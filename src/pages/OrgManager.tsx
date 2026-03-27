import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Building2, Plus, Trash2, Wifi, WifiOff, KeyRound, Globe } from 'lucide-react'
import { useOrgStore } from '../store/org.store'
import { useUiStore } from '../store/ui.store'
import EmptyState from '../components/common/EmptyState'
import type { SalesforceOrg } from '../types/org.types'
import { cn } from '../lib/utils'

type ConnectMode = 'oauth' | 'jwt'

interface OrgListResult {
  success: boolean
  orgs?: SalesforceOrg[]
}

interface ConnectResult {
  success: boolean
  org?: SalesforceOrg
  error?: string
}

export default function OrgManager() {
  const [showConnectForm, setShowConnectForm] = useState(false)
  const [connectMode, setConnectMode] = useState<ConnectMode>('oauth')
  const queryClient = useQueryClient()
  const { addOrg, removeOrg, selectOrg } = useOrgStore()
  const { addToast } = useUiStore()

  const { data, isLoading } = useQuery<OrgListResult>({
    queryKey: ['orgs'],
    queryFn: async () => {
      if (!window.orgvault) return { success: true, orgs: [] }
      return window.orgvault.org.list() as Promise<OrgListResult>
    },
  })

  const orgs = data?.orgs ?? []

  const connectMutation = useMutation({
    mutationFn: async (params: unknown) => {
      if (!window.orgvault) throw new Error('Not running in Electron')
      if (connectMode === 'oauth') {
        return window.orgvault.org.connectOAuth(params as { instanceUrl?: string }) as Promise<ConnectResult>
      } else {
        return window.orgvault.org.connectJwt(params as {
          instanceUrl: string; consumerKey: string; privateKey: string; username: string
        }) as Promise<ConnectResult>
      }
    },
    onSuccess: (result) => {
      const r = result as ConnectResult
      if (r.success && r.org) {
        addOrg(r.org)
        selectOrg(r.org.id)
        queryClient.invalidateQueries({ queryKey: ['orgs'] })
        addToast({ type: 'success', title: 'Org connected', message: r.org.name })
        setShowConnectForm(false)
      } else {
        addToast({ type: 'error', title: 'Connection failed', message: r.error })
      }
    },
    onError: (err: Error) => {
      addToast({ type: 'error', title: 'Connection failed', message: err.message })
    },
  })

  const disconnectMutation = useMutation({
    mutationFn: async (orgId: string) => {
      if (!window.orgvault) throw new Error('Not running in Electron')
      return window.orgvault.org.disconnect(orgId)
    },
    onSuccess: (_result, orgId) => {
      removeOrg(orgId)
      queryClient.invalidateQueries({ queryKey: ['orgs'] })
      addToast({ type: 'success', title: 'Org disconnected' })
    },
  })

  const testMutation = useMutation({
    mutationFn: async (orgId: string) => {
      if (!window.orgvault) throw new Error('Not running in Electron')
      return window.orgvault.org.testConnection(orgId) as Promise<{ success: boolean; error?: string }>
    },
    onSuccess: (result) => {
      const r = result as { success: boolean; error?: string }
      if (r.success) {
        addToast({ type: 'success', title: 'Connection successful' })
      } else {
        addToast({ type: 'error', title: 'Connection failed', message: r.error })
      }
    },
  })

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Org Manager</h2>
          <p className="text-sm text-muted-foreground">Manage your Salesforce org connections</p>
        </div>
        <button
          onClick={() => setShowConnectForm(!showConnectForm)}
          className="flex items-center gap-2 px-3 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:bg-primary/90 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Connect Org
        </button>
      </div>

      {/* Connect form */}
      {showConnectForm && (
        <ConnectOrgForm
          mode={connectMode}
          onModeChange={setConnectMode}
          onConnect={(params) => connectMutation.mutate(params)}
          onCancel={() => setShowConnectForm(false)}
          isLoading={connectMutation.isPending}
        />
      )}

      {/* Org list */}
      {isLoading ? (
        <div className="flex justify-center py-12">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : orgs.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No orgs connected"
          description="Connect your first Salesforce org to start scanning."
          action={{ label: 'Connect Org', onClick: () => setShowConnectForm(true) }}
        />
      ) : (
        <div className="space-y-3">
          {orgs.map((org) => (
            <OrgCard
              key={org.id}
              org={org}
              onTest={() => testMutation.mutate(org.id)}
              onDisconnect={() => disconnectMutation.mutate(org.id)}
              isTestLoading={testMutation.isPending && testMutation.variables === org.id}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function OrgCard({
  org,
  onTest,
  onDisconnect,
  isTestLoading,
}: {
  org: SalesforceOrg
  onTest: () => void
  onDisconnect: () => void
  isTestLoading: boolean
}) {
  return (
    <div className="bg-card border border-border rounded-lg p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-lg bg-primary/15 flex items-center justify-center shrink-0">
            <Building2 className="w-5 h-5 text-primary" />
          </div>
          <div className="min-w-0">
            <p className="font-medium text-foreground">{org.name}</p>
            <p className="text-sm text-muted-foreground truncate">{org.instanceUrl}</p>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-xs px-1.5 py-0.5 bg-secondary rounded text-muted-foreground capitalize">
                {org.authType === 'jwt' ? 'JWT Bearer' : 'OAuth'}
              </span>
              {org.orgType && (
                <span className="text-xs px-1.5 py-0.5 bg-secondary rounded text-muted-foreground capitalize">
                  {org.orgType}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onTest}
            disabled={isTestLoading}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs bg-secondary hover:bg-accent border border-border rounded-md transition-colors"
          >
            {isTestLoading ? (
              <div className="w-3.5 h-3.5 border border-primary border-t-transparent rounded-full animate-spin" />
            ) : (
              <Wifi className="w-3.5 h-3.5" />
            )}
            Test
          </button>
          <button
            onClick={onDisconnect}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs bg-secondary hover:bg-destructive/20 hover:text-destructive border border-border rounded-md transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Disconnect
          </button>
        </div>
      </div>

      {org.username && (
        <p className="mt-3 text-xs text-muted-foreground border-t border-border pt-3">
          Username: {org.username}
          {org.lastSeenAt && (
            <span className="ml-3">Last seen: {new Date(org.lastSeenAt).toLocaleDateString()}</span>
          )}
        </p>
      )}
    </div>
  )
}

function ConnectOrgForm({
  mode,
  onModeChange,
  onConnect,
  onCancel,
  isLoading,
}: {
  mode: ConnectMode
  onModeChange: (m: ConnectMode) => void
  onConnect: (params: unknown) => void
  onCancel: () => void
  isLoading: boolean
}) {
  const [instanceUrl, setInstanceUrl] = useState('https://login.salesforce.com')
  const [consumerKey, setConsumerKey] = useState('')
  const [username, setUsername] = useState('')
  const [privateKey, setPrivateKey] = useState('')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (mode === 'oauth') {
      onConnect({ instanceUrl })
    } else {
      onConnect({ instanceUrl, consumerKey, username, privateKey })
    }
  }

  return (
    <div className="bg-card border border-border rounded-lg p-5">
      <h3 className="font-medium text-foreground mb-4">Connect New Org</h3>

      {/* Mode tabs */}
      <div className="flex gap-1 mb-4 p-1 bg-secondary rounded-lg w-fit">
        <button
          onClick={() => onModeChange('oauth')}
          className={cn(
            'flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-colors',
            mode === 'oauth' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <Globe className="w-3.5 h-3.5" />
          OAuth Web Flow
        </button>
        <button
          onClick={() => onModeChange('jwt')}
          className={cn(
            'flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-colors',
            mode === 'jwt' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <KeyRound className="w-3.5 h-3.5" />
          JWT Bearer
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="block text-xs font-medium text-muted-foreground mb-1">
            Instance URL
          </label>
          <input
            value={instanceUrl}
            onChange={(e) => setInstanceUrl(e.target.value)}
            placeholder="https://login.salesforce.com"
            className="w-full px-3 py-2 bg-secondary border border-border rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-primary"
          />
          <p className="text-xs text-muted-foreground mt-1">
            Use https://test.salesforce.com for sandboxes
          </p>
        </div>

        {mode === 'jwt' && (
          <>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                Consumer Key (Client ID)
              </label>
              <input
                value={consumerKey}
                onChange={(e) => setConsumerKey(e.target.value)}
                placeholder="3MVG9..."
                required
                className="w-full px-3 py-2 bg-secondary border border-border rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                Username
              </label>
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="user@example.com"
                required
                className="w-full px-3 py-2 bg-secondary border border-border rounded-md text-sm focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                Private Key (PEM format)
              </label>
              <textarea
                value={privateKey}
                onChange={(e) => setPrivateKey(e.target.value)}
                placeholder="-----BEGIN RSA PRIVATE KEY-----&#10;..."
                required
                rows={4}
                className="w-full px-3 py-2 bg-secondary border border-border rounded-md text-sm font-mono focus:outline-none focus:ring-1 focus:ring-primary resize-none"
              />
            </div>
          </>
        )}

        {mode === 'oauth' && (
          <p className="text-sm text-muted-foreground bg-primary/10 border border-primary/20 rounded-md p-3">
            Your browser will open to authorize OrgVault AI. You'll be redirected back automatically.
            Make sure your Connected App callback URL is set to{' '}
            <code className="text-primary">http://localhost:8787/callback</code>.
          </p>
        )}

        <div className="flex gap-2 pt-1">
          <button
            type="submit"
            disabled={isLoading}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {isLoading ? (
              <div className="w-4 h-4 border-2 border-primary-foreground border-t-transparent rounded-full animate-spin" />
            ) : null}
            {mode === 'oauth' ? 'Open Browser to Connect' : 'Connect via JWT'}
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 bg-secondary text-foreground rounded-md text-sm font-medium hover:bg-accent transition-colors"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  )
}
