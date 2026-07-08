import { useState } from 'react';
import { Phone, MapPin, Navigation, DollarSign, Send, CheckCircle } from 'lucide-react';
import api from '../services/api';

export default function Dispatch() {
  const [form, setForm] = useState({
    passengerPhone: '', pickupAddress: '', dropoffAddress: '',
    pickupLat: '13.5137', pickupLng: '2.1098',
    dropoffLat: '13.52',  dropoffLng: '2.12',
    passengerBudget: '', vehicleType: 'SEDAN',
  });
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(null);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.passengerPhone || !form.pickupAddress || !form.dropoffAddress || !form.passengerBudget) {
      setError('Tous les champs sont requis');
      return;
    }
    setLoading(true);
    setError('');
    setSuccess(null);

    try {
      const res = await api.post('/admin/dispatch', {
        passengerPhone: form.passengerPhone,
        pickupAddress:  form.pickupAddress,
        dropoffAddress: form.dropoffAddress,
        pickupLat:      form.pickupLat,
        pickupLng:      form.pickupLng,
        dropoffLat:     form.dropoffLat,
        dropoffLng:     form.dropoffLng,
        budget:         form.passengerBudget,
        vehicleType:    form.vehicleType,
      });

      setSuccess({
        message: res.message || `Course créée pour ${form.passengerPhone}`,
        pickup:  form.pickupAddress,
        dropoff: form.dropoffAddress,
        budget:  form.passengerBudget,
        rideId:  res.data?.id,
      });
      setForm(f => ({ ...f, passengerPhone: '', pickupAddress: '', dropoffAddress: '', passengerBudget: '' }));
    } catch (err) {
      setError(err.message || 'Erreur lors de la création');
    } finally { setLoading(false); }
  };

  const Field = ({ icon: Icon, label, name, placeholder, type = 'text' }) => (
    <div className="mb-4">
      <label className="block text-fg-muted text-xs mb-1.5">{label}</label>
      <div className="relative">
        <Icon size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted" />
        <input
          type={type}
          className="w-full bg-surface border border-line rounded-xl py-2.5 pl-10 pr-4 text-fg text-sm placeholder:text-fg-muted/50 transition-all"
          placeholder={placeholder}
          value={form[name]}
          onChange={(e) => setForm(f => ({ ...f, [name]: e.target.value }))}
        />
      </div>
    </div>
  );

  return (
    <div className="p-6 max-w-[700px] mx-auto animate-fade-in">
      <div className="mb-6">
        <p className="text-fg-muted text-sm">Créer une course manuellement pour un appel téléphonique</p>
      </div>

      {error && (
        <div className="bg-danger/10 border border-danger/20 rounded-xl px-4 py-3 mb-4">
          <p className="text-danger text-sm">{error}</p>
        </div>
      )}

      {success && (
        <div className="bg-success/10 border border-success/20 rounded-xl p-4 mb-6 animate-slide-up">
          <div className="flex items-center gap-2 mb-2">
            <CheckCircle size={18} className="text-success" />
            <p className="text-success font-semibold text-sm">{success.message}</p>
          </div>
          <p className="text-fg-muted text-xs">📍 {success.pickup} → 🏁 {success.dropoff}</p>
          <p className="text-fg-muted text-xs">💰 Budget : {parseInt(success.budget).toLocaleString()} FCFA</p>
          {success.rideId && <p className="text-fg-muted text-xs mt-1 font-mono">ID : {success.rideId}</p>}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="bg-surface-card border border-line rounded-2xl p-6 mb-4">
          <p className="text-fg font-semibold text-base mb-4">Informations passager</p>
          <Field icon={Phone} label="Téléphone du passager" name="passengerPhone" placeholder="+227 XX XX XX XX" type="tel" />
        </div>

        <div className="bg-surface-card border border-line rounded-2xl p-6 mb-4">
          <p className="text-fg font-semibold text-base mb-4">Trajet</p>
          <Field icon={MapPin} label="Adresse de départ" name="pickupAddress" placeholder="Ex: Rond-point Maourey" />
          <Field icon={Navigation} label="Adresse d'arrivée" name="dropoffAddress" placeholder="Ex: Grand Marché" />

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-fg-muted text-xs mb-1">Lat. départ</label>
              <input className="w-full bg-surface border border-line rounded-lg py-2 px-3 text-fg text-xs"
                value={form.pickupLat} onChange={(e) => setForm(f => ({ ...f, pickupLat: e.target.value }))} />
            </div>
            <div>
              <label className="block text-fg-muted text-xs mb-1">Lng. départ</label>
              <input className="w-full bg-surface border border-line rounded-lg py-2 px-3 text-fg text-xs"
                value={form.pickupLng} onChange={(e) => setForm(f => ({ ...f, pickupLng: e.target.value }))} />
            </div>
            <div>
              <label className="block text-fg-muted text-xs mb-1">Lat. arrivée</label>
              <input className="w-full bg-surface border border-line rounded-lg py-2 px-3 text-fg text-xs"
                value={form.dropoffLat} onChange={(e) => setForm(f => ({ ...f, dropoffLat: e.target.value }))} />
            </div>
            <div>
              <label className="block text-fg-muted text-xs mb-1">Lng. arrivée</label>
              <input className="w-full bg-surface border border-line rounded-lg py-2 px-3 text-fg text-xs"
                value={form.dropoffLng} onChange={(e) => setForm(f => ({ ...f, dropoffLng: e.target.value }))} />
            </div>
          </div>
        </div>

        <div className="bg-surface-card border border-line rounded-2xl p-6 mb-4">
          <p className="text-fg font-semibold text-base mb-4">Budget & Véhicule</p>
          <Field icon={DollarSign} label="Budget passager (FCFA)" name="passengerBudget" placeholder="Ex: 1500" type="number" />
          <div className="mb-4">
            <label className="block text-fg-muted text-xs mb-1.5">Type de véhicule</label>
            <select
              className="w-full bg-surface border border-line rounded-xl py-2.5 px-4 text-fg text-sm"
              value={form.vehicleType}
              onChange={e => setForm(f => ({ ...f, vehicleType: e.target.value }))}
            >
              {['SEDAN', 'SUV', 'MOTO', 'TRICYCLE', 'MINIVAN'].map(t => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full flex items-center justify-center gap-2 bg-accent hover:bg-accent-dark text-white font-semibold py-3.5 rounded-xl transition-colors disabled:opacity-50"
        >
          <Send size={16} />
          {loading ? 'Création...' : 'Créer la course'}
        </button>
      </form>
    </div>
  );
}
