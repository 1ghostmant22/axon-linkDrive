import { AlertCircle, RefreshCw } from 'lucide-react';

export default function ErrorState({ message, onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 animate-fade-in">
      <div className="w-14 h-14 rounded-2xl bg-danger/10 flex items-center justify-center mb-4">
        <AlertCircle size={24} className="text-danger" />
      </div>
      <p className="text-fg font-semibold text-[15px] mb-1">Erreur de chargement</p>
      <p className="text-fg-muted text-[13px] mb-5 text-center max-w-xs">
        {message || 'Impossible de charger les données. Vérifiez votre connexion.'}
      </p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-accent text-white text-[13px] font-medium hover:bg-accent-dark transition-colors"
        >
          <RefreshCw size={14} />
          Réessayer
        </button>
      )}
    </div>
  );
}
