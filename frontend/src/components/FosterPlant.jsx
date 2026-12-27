import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Leaf } from 'lucide-react';
import { FOSTER_ROLES, FOSTER_FEE_RUPEES, fosterPlant, errorText } from '../util/fosterApi';

// "Foster this plant" panel on a plant page. Only apprentices and botanists can foster.
const FosterPlant = ({ specimen }) => {
  const { user } = useSelector((state) => state.avatar);
  const [address, setAddress] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [done, setDone] = useState(false);

  if (!specimen) return null;

  if (!user) {
    return (
      <section className="mt-12 content-card p-6">
        <h2 className="font-display text-2xl tracking-wide mb-2">Foster this plant</h2>
        <p className="text-sm text-foreground/70">
          <Link to="/login" className="text-primary font-semibold">Sign in</Link> to foster a plant.
        </p>
      </section>
    );
  }
  if (FOSTER_ROLES.includes(user.role) === false) return null;

  const available = Number(specimen.availableStock) > 0;

  const handleFoster = async () => {
    setNote('');
    if (address.trim().length < 8) {
      setNote('Please enter the address where the plant will live (at least 8 characters).');
      return;
    }
    setBusy(true);
    try {
      await fosterPlant(specimen.id, address.trim());
      setDone(true);
    } catch (err) {
      setNote(errorText(err, 'Could not foster this plant right now'));
    }
    setBusy(false);
  };

  return (
    <section className="mt-12 content-card p-6">
      <h2 className="font-display text-2xl tracking-wide mb-2 flex items-center gap-2">
        <Leaf size={22} /> Foster this plant
      </h2>
      <p className="text-sm text-foreground/70 mb-4">
        Keep it at home. A caretaker checks in every 3 days to look after it; you only do the basics in between.
        You can foster up to 20 plants. The first 30 days are included, then Rs {FOSTER_FEE_RUPEES} per plant per month.
      </p>

      {done ? (
        <p className="text-sm text-secondary font-semibold">
          Done. Find it under <Link to="/my-plants" className="underline">My plants</Link>. A caretaker will be
          assigned soon.
        </p>
      ) : available ? (
        <div className="space-y-3">
          <label className="block text-sm font-semibold" htmlFor="foster-address">Address for visits</label>
          <textarea
            id="foster-address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            rows={2}
            maxLength={300}
            className="w-full rounded-lg border border-border bg-card p-3 text-sm"
            placeholder="Flat, street, area, city"
          />
          <button onClick={handleFoster} disabled={busy} className="btn-primary disabled:opacity-50">
            {busy ? 'Fostering...' : 'Foster this plant'}
          </button>
        </div>
      ) : (
        <p className="text-sm text-foreground/60">Every copy of this plant is already being tended.</p>
      )}
      {note && <p className="text-xs text-red-500 mt-2">{note}</p>}
    </section>
  );
};

export default FosterPlant;
