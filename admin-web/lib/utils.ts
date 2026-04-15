import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: string | null | undefined): string {
  if (!date) return '—';
  return new Date(date).toLocaleString();
}

export function licenseStatus(license: { isRevoked: boolean; expiresAt: string | null }): {
  label: string;
  color: string;
} {
  if (license.isRevoked) return { label: 'Revoked', color: 'text-red-600' };
  if (license.expiresAt && new Date(license.expiresAt) < new Date())
    return { label: 'Expired', color: 'text-yellow-600' };
  return { label: 'Active', color: 'text-green-600' };
}
