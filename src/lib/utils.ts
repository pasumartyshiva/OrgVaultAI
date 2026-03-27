import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDate(date: string | Date | null): string {
  if (!date) return '—'
  return new Date(date).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

export function formatDateTime(date: string | Date | null): string {
  if (!date) return '—'
  return new Date(date).toLocaleString()
}

export function truncate(str: string, maxLength: number): string {
  if (str.length <= maxLength) return str
  return str.slice(0, maxLength) + '...'
}

export function capitalize(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1)
}

export function severityToColor(severity: string): string {
  switch (severity) {
    case 'critical': return 'text-red-400'
    case 'medium': return 'text-orange-400'
    case 'minor': return 'text-yellow-400'
    case 'tech_debt': return 'text-gray-400'
    default: return 'text-muted-foreground'
  }
}

export function riskScoreToLevel(score: number): 'Critical' | 'High' | 'Medium' | 'Low' {
  if (score >= 75) return 'Critical'
  if (score >= 50) return 'High'
  if (score >= 25) return 'Medium'
  return 'Low'
}

export function riskScoreToColor(score: number): string {
  if (score >= 75) return 'text-red-400'
  if (score >= 50) return 'text-orange-400'
  if (score >= 25) return 'text-yellow-400'
  return 'text-green-400'
}
