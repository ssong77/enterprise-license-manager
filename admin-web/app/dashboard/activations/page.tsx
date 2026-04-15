'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Activation } from '@/types';
import { formatDate } from '@/lib/utils';

export default function ActivationsPage() {
  const [activations, setActivations] = useState<Activation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getActivations()
      .then(setActivations)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Activations</h1>
      {loading ? (
        <p className="text-gray-500">Loading...</p>
      ) : (
        <div className="bg-white rounded-xl shadow overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-100 text-gray-600 uppercase text-xs">
              <tr>
                <th className="px-4 py-3 text-left">HWID</th>
                <th className="px-4 py-3 text-left">Serial Key</th>
                <th className="px-4 py-3 text-left">IP Address</th>
                <th className="px-4 py-3 text-left">Last Heartbeat</th>
                <th className="px-4 py-3 text-left">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {activations.map((act) => (
                <tr key={act.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-mono text-xs text-gray-600 truncate max-w-[200px]">
                    {act.hwid}
                  </td>
                  <td className="px-4 py-3 font-mono font-medium">
                    {act.license?.serialKey ?? act.licenseId}
                  </td>
                  <td className="px-4 py-3 text-gray-600">{act.ipAddress ?? '—'}</td>
                  <td className="px-4 py-3 text-gray-600">{formatDate(act.lastHeartbeatAt)}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${
                        act.isActive
                          ? 'bg-green-100 text-green-700'
                          : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      {act.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                </tr>
              ))}
              {activations.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-gray-400">
                    No activations found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
