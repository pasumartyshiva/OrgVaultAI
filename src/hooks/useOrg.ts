import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useOrgStore } from '../store/org.store'
import { useUiStore } from '../store/ui.store'
import type { SalesforceOrg } from '../types/org.types'

interface OrgListResult {
  success: boolean
  orgs?: SalesforceOrg[]
}

interface OrgActionResult {
  success: boolean
  org?: SalesforceOrg
  error?: string
}

export function useOrgs() {
  const { setOrgs, setLoading, setError } = useOrgStore()

  return useQuery<OrgListResult>({
    queryKey: ['orgs'],
    queryFn: async () => {
      if (!window.orgvault) return { success: true, orgs: [] }
      const result = await window.orgvault.org.list() as OrgListResult
      if (result.success && result.orgs) {
        setOrgs(result.orgs)
      }
      return result
    },
  })
}

export function useConnectOrg() {
  const queryClient = useQueryClient()
  const { addOrg, selectOrg } = useOrgStore()
  const { addToast } = useUiStore()

  return useMutation({
    mutationFn: async (params: {
      mode: 'oauth' | 'jwt'
      instanceUrl?: string
      consumerKey?: string
      privateKey?: string
      username?: string
    }) => {
      if (!window.orgvault) throw new Error('Not running in Electron')
      if (params.mode === 'oauth') {
        return window.orgvault.org.connectOAuth({ instanceUrl: params.instanceUrl }) as Promise<OrgActionResult>
      } else {
        return window.orgvault.org.connectJwt({
          instanceUrl: params.instanceUrl!,
          consumerKey: params.consumerKey!,
          privateKey: params.privateKey!,
          username: params.username!,
        }) as Promise<OrgActionResult>
      }
    },
    onSuccess: (result) => {
      if (result.success && result.org) {
        addOrg(result.org)
        selectOrg(result.org.id)
        queryClient.invalidateQueries({ queryKey: ['orgs'] })
        addToast({ type: 'success', title: 'Org connected', message: result.org.name ?? '' })
      } else {
        addToast({ type: 'error', title: 'Connection failed', message: result.error })
      }
    },
  })
}

export function useDisconnectOrg() {
  const queryClient = useQueryClient()
  const { removeOrg } = useOrgStore()
  const { addToast } = useUiStore()

  return useMutation({
    mutationFn: async (orgId: string) => {
      if (!window.orgvault) throw new Error('Not running in Electron')
      return window.orgvault.org.disconnect(orgId) as Promise<{ success: boolean; error?: string }>
    },
    onSuccess: (_result, orgId) => {
      removeOrg(orgId)
      queryClient.invalidateQueries({ queryKey: ['orgs'] })
      addToast({ type: 'success', title: 'Org disconnected' })
    },
  })
}
