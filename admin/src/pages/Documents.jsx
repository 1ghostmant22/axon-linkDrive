import { useEffect, useState } from 'react';
import { FileText, CheckCircle, XCircle, Clock, RefreshCw } from 'lucide-react';
import api from '../services/api';
import ErrorState from '../components/ErrorState';

const DOC_LABELS = { LICENSE: 'Permis', INSURANCE: 'Assurance', VEHICLE_REGISTRATION: 'Carte grise', ID_CARD: 'Pièce d\'identité' };
const STATUS_BADGE = {
  PENDING:  { label: 'En attente', icon: Clock,       bg: 'bg-warning/10',  text: 'text-warning',  border: 'border-warning/20' },
  APPROVED: { label: 'Approuvé',   icon: CheckCircle, bg: 'bg-success/10',  text: 'text-success',  border: 'border-success/20' },
  REJECTED: { label: 'Refusé',     icon: XCircle,     bg: 'bg-danger/10',   text: 'text-danger',   border: 'border-danger/20' },
};

export default function DocumentsPage() {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('PENDING');
  const [pagination, setPagination] = useState({});
  const [rejectModal, setRejectModal] = useState(null);
  const [rejectReason, setRejectReason] = useState('');

  const fetchData = async (page = 1) => {
    setLoading(true); setError(null);
    try {
      const params = filter !== 'all' ? `?status=${filter}&page=${page}` : `?page=${page}`;
      const res = await api.get(`/admin/documents${params}`);
      if (res.data.success) {
        setDocuments(res.data.data.documents);
        setPagination(res.data.data.pagination);
      }
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, [filter]);

  const handleReview = async (id, status) => {
    try {
      await api.patch(`/admin/documents/${id}/review`, { status, rejectReason: status === 'REJECTED' ? rejectReason : undefined });
      setDocuments(prev => prev.map(d => d.id === id ? { ...d, status, reviewedAt: new Date().toISOString() } : d));
      setRejectModal(null); setRejectReason('');
    } catch (err) { console.error(err); }
  };

  const pendingCount = documents.filter(d => d.status === 'PENDING').length;

  if (error) return <ErrorState message={error} onRetry={fetchData} />;

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-fg text-xl font-bold flex items-center gap-2">
            <FileText size={22} className="text-accent" /> Documents chauffeurs
            {filter === 'PENDING' && pendingCount > 0 && (
              <span className="bg-warning text-white text-xs font-bold px-2.5 py-1 rounded-full">{pendingCount}</span>
            )}
          </h2>
          <p className="text-fg-muted text-[13px] mt-0.5">Vérification des documents soumis par les chauffeurs</p>
        </div>
        <button onClick={() => fetchData()} className="flex items-center gap-2 px-4 py-2.5 bg-surface-card border border-line rounded-xl text-fg-muted text-[13px] hover:bg-white/[0.03]">
          <RefreshCw size={14} /> Actualiser
        </button>
      </div>

      <div className="flex gap-2 mb-6">
        {[
          { key: 'PENDING', label: 'En attente' },
          { key: 'APPROVED', label: 'Approuvés' },
          { key: 'REJECTED', label: 'Refusés' },
          { key: 'all', label: 'Tous' },
        ].map(f => (
          <button key={f.key} onClick={() => setFilter(f.key)}
            className={`px-4 py-2 rounded-xl text-[12px] font-medium transition-colors ${
              filter === f.key ? 'bg-accent text-white' : 'bg-surface-card border border-line text-fg-muted hover:bg-white/[0.03]'
            }`}>
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-40"><div className="loader" /></div>
      ) : documents.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-fg-muted text-3xl mb-3">📋</p>
          <p className="text-fg-muted text-[14px]">Aucun document {filter !== 'all' ? STATUS_BADGE[filter]?.label.toLowerCase() : ''}</p>
        </div>
      ) : (
        <div className="bg-surface-card border border-line rounded-2xl overflow-hidden">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="border-b border-line">
                {['Chauffeur', 'Type', 'Date', 'Statut', 'Actions'].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-fg-muted font-medium text-[12px] uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {documents.map(doc => {
                const badge = STATUS_BADGE[doc.status];
                const Icon = badge.icon;
                return (
                  <tr key={doc.id} className="border-b border-line/50 hover:bg-white/[0.02] transition-colors">
                    <td className="px-4 py-3">
                      <p className="text-fg font-medium">{doc.driver?.name || '—'}</p>
                      <p className="text-fg-muted text-[11px]">{doc.driver?.phone}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="bg-accent/10 text-accent border border-accent/20 text-[11px] font-medium px-2.5 py-1 rounded-full">
                        {DOC_LABELS[doc.type] || doc.type}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-fg-muted text-[12px]">
                      {new Date(doc.createdAt).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`${badge.bg} ${badge.text} ${badge.border} border text-[11px] font-medium px-2.5 py-1 rounded-full inline-flex items-center gap-1`}>
                        <Icon size={12} /> {badge.label}
                      </span>
                      {doc.rejectReason && <p className="text-danger text-[11px] mt-1">{doc.rejectReason}</p>}
                    </td>
                    <td className="px-4 py-3">
                      {doc.status === 'PENDING' && (
                        <div className="flex gap-2">
                          <button onClick={() => handleReview(doc.id, 'APPROVED')}
                            className="flex items-center gap-1 px-3 py-1.5 bg-success/10 text-success border border-success/20 rounded-lg text-[11px] font-medium hover:bg-success/20 transition-colors">
                            <CheckCircle size={12} /> Approuver
                          </button>
                          <button onClick={() => setRejectModal(doc.id)}
                            className="flex items-center gap-1 px-3 py-1.5 bg-danger/10 text-danger border border-danger/20 rounded-lg text-[11px] font-medium hover:bg-danger/20 transition-colors">
                            <XCircle size={12} /> Refuser
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal de rejet */}
      {rejectModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
          <div className="bg-surface-card border border-line rounded-2xl p-6 w-[420px]">
            <h3 className="text-fg font-semibold text-[15px] mb-4">Motif du refus</h3>
            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Expliquez pourquoi le document est refusé..."
              className="w-full bg-surface border border-line rounded-xl px-4 py-3 text-fg text-[13px] h-28 resize-none focus:border-accent/50 focus:outline-none"
            />
            <div className="flex gap-3 mt-4">
              <button onClick={() => { setRejectModal(null); setRejectReason(''); }}
                className="flex-1 px-4 py-2.5 bg-surface border border-line rounded-xl text-fg-muted text-[13px] hover:bg-white/[0.03]">
                Annuler
              </button>
              <button onClick={() => handleReview(rejectModal, 'REJECTED')}
                className="flex-1 px-4 py-2.5 bg-danger text-white rounded-xl text-[13px] font-semibold hover:bg-danger/90">
                Confirmer le refus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pagination */}
      {pagination.pages > 1 && (
        <div className="flex justify-center gap-2 mt-6">
          {Array.from({ length: pagination.pages }, (_, i) => (
            <button key={i + 1} onClick={() => fetchData(i + 1)}
              className={`w-9 h-9 rounded-lg text-[12px] font-medium transition-colors ${
                pagination.page === i + 1 ? 'bg-accent text-white' : 'bg-surface-card border border-line text-fg-muted hover:bg-white/[0.03]'
              }`}>
              {i + 1}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
