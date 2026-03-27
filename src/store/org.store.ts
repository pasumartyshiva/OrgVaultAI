import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { SalesforceOrg, OrgConnectionStatus } from '../types/org.types'

interface OrgState {
  orgs: SalesforceOrg[]
  selectedOrgId: string | null
  connectionStatuses: Record<string, OrgConnectionStatus>
  isLoadingOrgs: boolean
  error: string | null

  // Actions
  setOrgs: (orgs: SalesforceOrg[]) => void
  addOrg: (org: SalesforceOrg) => void
  removeOrg: (orgId: string) => void
  selectOrg: (orgId: string | null) => void
  setConnectionStatus: (orgId: string, status: OrgConnectionStatus) => void
  setLoading: (loading: boolean) => void
  setError: (error: string | null) => void

  // Computed
  selectedOrg: () => SalesforceOrg | null
}

export const useOrgStore = create<OrgState>()(
  persist(
    (set, get) => ({
      orgs: [],
      selectedOrgId: null,
      connectionStatuses: {},
      isLoadingOrgs: false,
      error: null,

      setOrgs: (orgs) => set({ orgs }),

      addOrg: (org) =>
        set((state) => ({
          orgs: [...state.orgs.filter((o) => o.id !== org.id), org],
        })),

      removeOrg: (orgId) =>
        set((state) => ({
          orgs: state.orgs.filter((o) => o.id !== orgId),
          selectedOrgId: state.selectedOrgId === orgId ? null : state.selectedOrgId,
        })),

      selectOrg: (orgId) => set({ selectedOrgId: orgId }),

      setConnectionStatus: (orgId, status) =>
        set((state) => ({
          connectionStatuses: { ...state.connectionStatuses, [orgId]: status },
        })),

      setLoading: (isLoadingOrgs) => set({ isLoadingOrgs }),

      setError: (error) => set({ error }),

      selectedOrg: () => {
        const { orgs, selectedOrgId } = get()
        return orgs.find((o) => o.id === selectedOrgId) ?? null
      },
    }),
    {
      name: 'orgvault-orgs',
      partialize: (state) => ({
        selectedOrgId: state.selectedOrgId,
      }),
    }
  )
)
