import { useEffect, useState, useCallback, useRef } from 'react';
import {
  ShieldAlert, ShieldCheck, ShieldOff, Search, RefreshCw,
  CheckCircle, XCircle, ScanLine, AlertTriangle, Info, ExternalLink,
} from 'lucide-react';
import api from '../services/api';

// ─── Constantes ──────────────────────────────────────────────────────────────

const LEVEL_CONFIG = {
  CLEAN: {
    label: 'Conforme',
    badgeBg: 'bg-emerald-500/10',
    badgeText: 'text-emerald-400',
    badgeBorder: 'border-emerald-500/20',
    barColor: 'bg-emerald-500',
    icon: ShieldCheck,
  },
  SUSPICIOUS: {
    label: 'Suspect',
    badgeBg: 'bg-orange-500/10',
    badgeText: 'text-orange-400',
    badgeBorder: 'border-orange-500/20',
    barColor: 'bg-orange-400',
    icon: ShieldAlert,
  },
  FLAGGED: {
    label: 'Signalé',
    badgeBg: 'bg-red-500/10',
    badgeText: 'text-red-400',
    badgeBorder: 'border-red-500/20',
    barColor: 'bg-red-500',
    icon: ShieldOff,
  },
  NOT_ANALYZED: {
    label: 'Non analysé',
    badgeBg: 'bg-gray-500/10',
    badgeText: 'text-gray-400',
    badgeBorder: 'border-gray-500/20',
    barColor: 'bg-gray-500',
    icon: Info,
  },
};

const REVIEW_STATUS_CONFIG = {
  PENDING:  { label: 'En attente',  bg: 'bg-yellow-500/10', text: 'text-yellow-400', border: 'border-yellow-500/20' },
  APPROVED: { label: 'Approuvé',    bg: 'bg-emerald-500/10', text: 'text-emerald-400', border: 'border-emerald-500/20' },
  REJECTED: { label: 'Rejeté',      bg: 'bg-red-500/10',    text: 'text-red-400',    border: 'border-red-500/20' },
};

const FILTERS = [
  { key: 'all',          label: 'Tous' },
  { key: 'CLEAN',        label: 'Conformes' },
  { key: 'SUSPICIOUS',   label: 'Suspects' },
  { key: 'FLAGGED',      label: 'Signalés' },
  { key: 'NOT_ANALYZED', label: 'Non analysés' },
  { key: 'PENDING',      label: 'En attente de review' },
];

// ─── Sous-composants ─────────────────────────────────────────────────────────

function RiskBadge({ level }) {
  const cfg = LEVEL_CONFIG[level] || LEVEL_CONFIG.NOT_ANALYZED;
  const Icon = cfg.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${cfg.badgeBg} ${cfg.badgeText} ${cfg.badgeBorder}`}>
      <Icon size={11} />
      {cfg.label}
    </span>
  );
}

function ScoreBar({ score, level }) {
  const cfg = LEVEL_CONFIG[level] || LEVEL_CONFIG.NOT_ANALYZED;
  const pct = score ?? 0;
  return (
    <div className="flex items-center gap-2 min-w-[120px]">
      <div className="flex-1 bg-white/5 rounded-full h-1.5 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${cfg.barColor}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-xs text-gray-400 w-8 text-right tabular-nums">
        {score !== null ? score : '—'}
      </span>
    </div>
  );
}

function ReasonsTooltip({ reasons }) {
  if (!reasons || reasons.length === 0) {
    return <span className="text-gray-500 text-xs">Aucun signal</span>;
  }
  return (
    <ul className="space-y-1">
      {reasons.map((r, i) => (
        <li key={i} className="flex items-start gap-1.5 text-xs text-orange-300">
          <AlertTriangle size={11} className="mt-0.5 shrink-0" />
          <span>{r}</span>
        </li>
      ))}
    </ul>
  );
}

function ConfirmModal({ driver, action, onConfirm, onClose, loading }) {
  const [note, setNote] = useState('');
  const isReject = action === 'reject';
  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <div className="bg-gray-900 border border-white/10 rounded-2xl p-6 w-full max-w-md shadow-2xl">
        <h3 className="text-white font-bold text-base mb-1">
          {isReject ? 'Rejeter le permis' : 'Approuver le permis'}
        </h3>
        <p className="text-gray-400 text-sm mb-4">
          {isReject
            ? `Confirmer le rejet du permis de ${driver?.driverName} ?`
            : `Confirmer l'approbation du permis de ${driver?.driverName} ?`
          }
        </p>

        {isReject && (
          <textarea
            value={note}
            onChange={e => setNote(e.target.value)}
            placeholder="Motif du rejet (optionnel)..."
            className="w-full bg-gray-800 border border-white/10 rounded-xl px-4 py-3 text-white text-sm h-24 resize-none focus:border-[#E8593C]/50 focus:outline-none mb-4 placeholder-gray-600"
          />
        )}

        <div className="flex gap-3">
          <button
            onClick={onClose}
            disabled={loading}
            className="flex-1 px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-gray-300 text-sm hover:bg-white/10 transition-colors disabled:opacity-50"
          >
            Annuler
          </button>
          <button
            onClick={() => onConfirm(note)}
            disabled={loading}
            className={`flex-1 px-4 py-2.5 rounded-xl text-white text-sm font-semibold transition-colors disabled:opacity-50 ${
              isReject
                ? 'bg-red-600 hover:bg-red-500'
                : 'bg-[#E8593C] hover:bg-[#d44d32]'
            }`}
          >
            {loading ? 'Envoi…' : isReject ? 'Confirmer le rejet' : 'Confirmer'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Page principale ─────────────────────────────────────────────────────────

export default function LicenseVerification() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [analyzingId, setAnalyzingId] = useState(null);
  const [modal, setModal] = useState(null); // { driver, action }
  const [reviewLoading, setReviewLoading] = useState(false);
  const intervalRef = useRef(null);

  // ── Chargement du rapport ─────────────────────────────────────────────────
  const fetchReport = useCallback(async () => {
    try {
      const res = await api.get('/admin/license-detection/report');
      if (res.success) {
        setRecords(res.data);
        setError(null);
      }
    } catch (err) {
      setError(err?.message || 'Erreur lors du chargement du rapport');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReport();
    // Rafraîchissement automatique toutes les 30s
    intervalRef.current = setInterval(fetchReport, 30_000);
    return () => clearInterval(intervalRef.current);
  }, [fetchReport]);

  // ── Lancer l'analyse d'un chauffeur ──────────────────────────────────────
  const handleAnalyze = async (driverId) => {
    setAnalyzingId(driverId);
    try {
      const res = await api.post(`/admin/license-detection/analyze/${driverId}`);
      if (res.success) {
        setRecords(prev =>
          prev.map(r => r.driverId === driverId ? { ...r, ...res.data } : r)
        );
      }
    } catch (err) {
      console.error('Erreur analyse:', err);
    } finally {
      setAnalyzingId(null);
    }
  };

  // ── Approbation / Rejet ───────────────────────────────────────────────────
  const handleReview = async (note = '') => {
    if (!modal) return;
    setReviewLoading(true);
    try {
      await api.patch(`/admin/license-detection/${modal.driver.driverId}/review`, {
        action: modal.action,
        note,
      });
      setRecords(prev =>
        prev.map(r =>
          r.driverId === modal.driver.driverId
            ? { ...r, reviewStatus: modal.action === 'approve' ? 'APPROVED' : 'REJECTED', docStatus: modal.action === 'approve' ? 'APPROVED' : 'REJECTED' }
            : r
        )
      );
      setModal(null);
    } catch (err) {
      console.error('Erreur review:', err);
    } finally {
      setReviewLoading(false);
    }
  };

  // ── Filtrage + recherche ──────────────────────────────────────────────────
  const filtered = records.filter(r => {
    const matchSearch = !search ||
      r.driverName?.toLowerCase().includes(search.toLowerCase()) ||
      r.driverPhone?.includes(search);

    if (!matchSearch) return false;
    if (filter === 'all') return true;
    if (filter === 'PENDING') return r.reviewStatus === 'PENDING';
    return r.level === filter;
  });

  // ── Statistiques ──────────────────────────────────────────────────────────
  const stats = {
    total:       records.length,
    clean:       records.filter(r => r.level === 'CLEAN').length,
    suspicious:  records.filter(r => r.level === 'SUSPICIOUS').length,
    flagged:     records.filter(r => r.level === 'FLAGGED').length,
    notAnalyzed: records.filter(r => r.level === 'NOT_ANALYZED').length,
  };

  // ─── Rendu ────────────────────────────────────────────────────────────────
  return (
    <div className="p-6 min-h-full bg-gray-950 text-white">

      {/* En-tête */}
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2 text-white">
            <ShieldAlert size={22} className="text-[#E8593C]" />
            Vérification des permis de conduire
          </h2>
          <p className="text-gray-400 text-sm mt-0.5">
            Détection automatique de faux permis — analyse par score de risque (0–100)
          </p>
        </div>
        <button
          onClick={() => { setLoading(true); fetchReport(); }}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2.5 bg-gray-800 border border-white/10 rounded-xl text-gray-300 text-sm hover:bg-gray-700 transition-colors disabled:opacity-50"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          Actualiser
        </button>
      </div>

      {/* Statistiques */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        {[
          { label: 'Total permis',  value: stats.total,       color: 'text-gray-300' },
          { label: 'Conformes',     value: stats.clean,       color: 'text-emerald-400' },
          { label: 'Suspects',      value: stats.suspicious,  color: 'text-orange-400' },
          { label: 'Signalés',      value: stats.flagged,     color: 'text-red-400' },
        ].map(s => (
          <div key={s.label} className="bg-gray-900 border border-white/[0.07] rounded-xl p-4">
            <p className="text-gray-500 text-xs mb-1">{s.label}</p>
            <p className={`text-2xl font-bold tabular-nums ${s.color}`}>{s.value}</p>
          </div>
        ))}
      </div>

      {/* Filtres + recherche */}
      <div className="flex flex-wrap gap-3 mb-5">
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Rechercher un chauffeur…"
            className="w-full bg-gray-900 border border-white/10 rounded-xl pl-9 pr-4 py-2.5 text-sm text-white placeholder-gray-600 focus:border-[#E8593C]/50 focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {FILTERS.map(f => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors ${
                filter === f.key
                  ? 'bg-[#E8593C] text-white'
                  : 'bg-gray-900 border border-white/10 text-gray-400 hover:bg-gray-800'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Erreur */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3 text-red-400 text-sm mb-5">
          {error}
        </div>
      )}

      {/* Contenu */}
      {loading && records.length === 0 ? (
        <div className="flex items-center justify-center h-48">
          <div className="w-8 h-8 border-2 border-[#E8593C] border-t-transparent rounded-full animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20">
          <ShieldAlert size={40} className="text-gray-700 mx-auto mb-3" />
          <p className="text-gray-500 text-sm">Aucun permis trouvé pour ce filtre</p>
        </div>
      ) : (
        <div className="bg-gray-900 border border-white/[0.07] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[900px]">
              <thead>
                <tr className="border-b border-white/[0.07]">
                  {['Chauffeur', 'Score / Niveau', 'Signaux détectés', 'Review', 'Actions'].map(h => (
                    <th key={h} className="text-left px-5 py-3.5 text-gray-500 font-medium text-xs uppercase tracking-wider">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map(r => {
                  const reviewCfg = REVIEW_STATUS_CONFIG[r.reviewStatus] || REVIEW_STATUS_CONFIG.PENDING;
                  const isAnalyzing = analyzingId === r.driverId;
                  const alreadyReviewed = r.reviewStatus !== 'PENDING';

                  return (
                    <tr
                      key={r.driverId}
                      className="border-b border-white/[0.04] hover:bg-white/[0.02] transition-colors"
                    >
                      {/* Chauffeur */}
                      <td className="px-5 py-4">
                        <p className="text-white font-semibold">{r.driverName}</p>
                        <p className="text-gray-500 text-xs mt-0.5">{r.driverPhone}</p>
                        {r.fileUrl && (
                          <a
                            href={r.fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#E8593C] text-xs mt-1 hover:underline"
                          >
                            <ExternalLink size={10} /> Voir le document
                          </a>
                        )}
                      </td>

                      {/* Score / Niveau */}
                      <td className="px-5 py-4">
                        <div className="space-y-2">
                          <RiskBadge level={r.level} />
                          <ScoreBar score={r.score} level={r.level} />
                          {r.analyzedAt && (
                            <p className="text-gray-600 text-xs">
                              Analysé {new Date(r.analyzedAt).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}
                            </p>
                          )}
                        </div>
                      </td>

                      {/* Signaux */}
                      <td className="px-5 py-4 max-w-[280px]">
                        {r.level === 'NOT_ANALYZED' ? (
                          <span className="text-gray-600 text-xs italic">Lancer l'analyse pour voir les signaux</span>
                        ) : (
                          <ReasonsTooltip reasons={r.reasons} />
                        )}
                      </td>

                      {/* Review */}
                      <td className="px-5 py-4">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ${reviewCfg.bg} ${reviewCfg.text} ${reviewCfg.border}`}>
                          {reviewCfg.label}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="px-5 py-4">
                        <div className="flex flex-col gap-2">
                          {/* Bouton Analyser */}
                          {r.level === 'NOT_ANALYZED' && (
                            <button
                              onClick={() => handleAnalyze(r.driverId)}
                              disabled={isAnalyzing}
                              className="flex items-center gap-1.5 px-3 py-1.5 bg-[#E8593C]/10 text-[#E8593C] border border-[#E8593C]/20 rounded-lg text-xs font-medium hover:bg-[#E8593C]/20 transition-colors disabled:opacity-50"
                            >
                              {isAnalyzing
                                ? <div className="w-3 h-3 border border-[#E8593C] border-t-transparent rounded-full animate-spin" />
                                : <ScanLine size={12} />
                              }
                              {isAnalyzing ? 'Analyse…' : 'Analyser'}
                            </button>
                          )}

                          {/* Re-analyser si déjà analysé */}
                          {r.level !== 'NOT_ANALYZED' && (
                            <button
                              onClick={() => handleAnalyze(r.driverId)}
                              disabled={isAnalyzing}
                              className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-800 border border-white/10 rounded-lg text-gray-400 text-xs hover:bg-gray-700 transition-colors disabled:opacity-50"
                            >
                              {isAnalyzing
                                ? <div className="w-3 h-3 border border-gray-400 border-t-transparent rounded-full animate-spin" />
                                : <RefreshCw size={11} />
                              }
                              {isAnalyzing ? 'Analyse…' : 'Ré-analyser'}
                            </button>
                          )}

                          {/* Approuver / Rejeter (seulement si en attente et analysé) */}
                          {!alreadyReviewed && r.level !== 'NOT_ANALYZED' && (
                            <div className="flex gap-1.5">
                              <button
                                onClick={() => setModal({ driver: r, action: 'approve' })}
                                className="flex items-center gap-1 px-2.5 py-1.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-lg text-xs font-medium hover:bg-emerald-500/20 transition-colors"
                              >
                                <CheckCircle size={11} /> Approuver
                              </button>
                              <button
                                onClick={() => setModal({ driver: r, action: 'reject' })}
                                className="flex items-center gap-1 px-2.5 py-1.5 bg-red-500/10 text-red-400 border border-red-500/20 rounded-lg text-xs font-medium hover:bg-red-500/20 transition-colors"
                              >
                                <XCircle size={11} /> Rejeter
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Légende */}
      <div className="mt-5 flex flex-wrap gap-4 text-xs text-gray-500">
        <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" /> CLEAN : 0–25 pts</span>
        <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-orange-400 inline-block" /> SUSPICIOUS : 26–60 pts</span>
        <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-red-500 inline-block" /> FLAGGED : 61–100 pts</span>
        <span className="text-gray-600">— Rafraîchissement automatique toutes les 30s</span>
      </div>

      {/* Modal de confirmation */}
      {modal && (
        <ConfirmModal
          driver={modal.driver}
          action={modal.action}
          onConfirm={handleReview}
          onClose={() => setModal(null)}
          loading={reviewLoading}
        />
      )}
    </div>
  );
}
