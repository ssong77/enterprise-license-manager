'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { License, User } from '@/types';
import { formatDate, licenseStatus } from '@/lib/utils';
import CreateLicenseModal from '@/components/licenses/CreateLicenseModal';

export default function LicensesPage() {
  const [licenses, setLicenses] = useState<License[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [revoking, setRevoking] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      const [l, u] = await Promise.all([api.getLicenses(), api.getUsers()]);
      setLicenses(l);
      setUsers(u);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function handleRevoke(id: string) {
    if (!confirm('Revoke this license? This cannot be undone.')) return;
    setRevoking(id);
    try {
      await api.revokeLicense(id);
      await load();
    } finally {
      setRevoking(null);
    }
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Licenses</h1>
        <button
          onClick={() => setShowCreate(true)}
          className="bg-gray-900 text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-gray-700 transition"
        >
          Create License
        </button>
      </div>

      {loading ? (
        <p className="text-gray-500">Loading...</p>
      ) : (
        <div className="bg-white rounded-xl shadow overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-100 text-gray-600 uppercase text-xs">
              <tr>
                <th className="px-4 py-3 text-left">Serial Key</th>
                <th className="px-4 py-3 text-left">User</th>
                <th className="px-4 py-3 text-center">Devices</th>
                <th className="px-4 py-3 text-left">Expires</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {licenses.map((lic) => {
                const { label, color } = licenseStatus(lic);
                const activeCount = lic.activations?.filter((a) => a.isActive).length ?? 0;
                return (
                  <tr key={lic.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-mono font-medium">{lic.serialKey}</td>
                    <td className="px-4 py-3 text-gray-600">{lic.user?.email ?? '—'}</td>
                    <td className="px-4 py-3 text-center">
                      {activeCount} / {lic.maxDevices}
                    </td>
                    <td className="px-4 py-3 text-gray-600">{formatDate(lic.expiresAt)}</td>
                    <td className={`px-4 py-3 font-medium ${color}`}>{label}</td>
                    <td className="px-4 py-3 text-center">
                      {!lic.isRevoked && (
                        <button
                          onClick={() => handleRevoke(lic.id)}
                          disabled={revoking === lic.id}
                          className="text-red-600 hover:underline text-xs disabled:opacity-50"
                        >
                          {revoking === lic.id ? 'Revoking...' : 'Revoke'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {licenses.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-gray-400">
                    No licenses found. Create one to get started.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {showCreate && (
        <CreateLicenseModal
          users={users}
          onClose={() => setShowCreate(false)}
          onCreated={() => { setShowCreate(false); load(); }}
        />
      )}
    </div>
  );
}
