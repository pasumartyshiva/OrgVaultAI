import { create } from 'zustand'
import { persist } from 'zustand/middleware'

type Theme = 'dark' | 'light' | 'system'
type SidebarState = 'expanded' | 'collapsed'

interface Toast {
  id: string
  type: 'success' | 'error' | 'warning' | 'info'
  title: string
  message?: string
  duration?: number
}

interface UiState {
  theme: Theme
  sidebar: SidebarState
  toasts: Toast[]
  isLicenseModalOpen: boolean
  isConnectOrgModalOpen: boolean
  isNewScanModalOpen: boolean
  licenseStatus: 'active' | 'inactive' | 'expired' | 'trial' | null

  // Actions
  setTheme: (theme: Theme) => void
  toggleSidebar: () => void
  setSidebar: (state: SidebarState) => void
  addToast: (toast: Omit<Toast, 'id'>) => void
  removeToast: (id: string) => void
  setLicenseModalOpen: (open: boolean) => void
  setConnectOrgModalOpen: (open: boolean) => void
  setNewScanModalOpen: (open: boolean) => void
  setLicenseStatus: (status: UiState['licenseStatus']) => void
}

let toastCounter = 0

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      theme: 'dark',
      sidebar: 'expanded',
      toasts: [],
      isLicenseModalOpen: false,
      isConnectOrgModalOpen: false,
      isNewScanModalOpen: false,
      licenseStatus: null,

      setTheme: (theme) => set({ theme }),

      toggleSidebar: () =>
        set((state) => ({
          sidebar: state.sidebar === 'expanded' ? 'collapsed' : 'expanded',
        })),

      setSidebar: (sidebar) => set({ sidebar }),

      addToast: (toast) => {
        const id = `toast-${++toastCounter}`
        set((state) => ({ toasts: [...state.toasts, { ...toast, id }] }))
        setTimeout(() => {
          set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }))
        }, toast.duration ?? 4000)
      },

      removeToast: (id) =>
        set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),

      setLicenseModalOpen: (isLicenseModalOpen) => set({ isLicenseModalOpen }),
      setConnectOrgModalOpen: (isConnectOrgModalOpen) => set({ isConnectOrgModalOpen }),
      setNewScanModalOpen: (isNewScanModalOpen) => set({ isNewScanModalOpen }),
      setLicenseStatus: (licenseStatus) => set({ licenseStatus }),
    }),
    {
      name: 'orgvault-ui',
      partialize: (state) => ({
        theme: state.theme,
        sidebar: state.sidebar,
      }),
    }
  )
)
