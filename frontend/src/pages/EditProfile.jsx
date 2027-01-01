import React, { useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import { Leaf } from 'lucide-react';
import { fetchUser } from '../store/avatarSlice';
import { updateMyProfile } from '../util/profileApi';
import MemberFolio from '../components/MemberFolio';

const FIELD =
  'w-full min-w-0 rounded-[3px] border border-[#00281B]/30 bg-[#F5E7C8] px-3 py-2 text-sm text-[#00281B] ' +
  'placeholder:text-[#00281B]/40 focus:outline-none focus:border-[#1E5868] focus:ring-1 focus:ring-[#1E5868]';
const LABEL = 'mb-1 block text-[11px] font-semibold uppercase tracking-[0.16em] text-[#00281B]/70';

// The member edits their own username and photo link. Leave a field empty to clear it.
export default function EditProfile() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.avatar);
  const [username, setUsername] = useState(user?.username ?? '');
  const [avatar, setAvatar] = useState(user?.avatar ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [previewBroken, setPreviewBroken] = useState(false);

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-coriander">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#46000B] border-t-transparent" />
      </div>
    );
  }

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await updateMyProfile({ username: username.trim(), avatar: avatar.trim() });
      await dispatch(fetchUser());
      navigate('/profile');
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.message || 'Could not save your profile - please try again.');
      setSaving(false);
    }
  };

  return (
    <MemberFolio title="Edit profile" subtitle="Your username and photo.">
      <form onSubmit={save} className="max-w-xl min-w-0 space-y-5">
        {error && (
          <div className="rounded-[3px] border border-[#00281B]/20 border-l-2 border-l-[#46000B] bg-[#F5E7C8] px-4 py-3 text-sm break-words">{error}</div>
        )}
        <div>
          <label htmlFor="pf-username" className={LABEL}>Username</label>
          <input id="pf-username" value={username} onChange={(e) => setUsername(e.target.value)} maxLength={30} placeholder="3-30 letters, numbers, . - _" className={FIELD} />
        </div>
        <div>
          <label htmlFor="pf-avatar" className={LABEL}>Photo link</label>
          <input id="pf-avatar" value={avatar} onChange={(e) => { setAvatar(e.target.value); setPreviewBroken(false); }} maxLength={500} placeholder="https://..." className={FIELD} />
          <div className="mt-3 flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border border-[#00281B]/25 bg-[#00281B]/10 text-[#1E5868]">
            {avatar.trim() && !previewBroken ? (
              <img src={avatar.trim()} alt="Preview" onError={() => setPreviewBroken(true)} className="h-full w-full object-cover" />
            ) : (
              <Leaf size={26} strokeWidth={1.5} />
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={saving} className="rounded-[3px] border border-[#46000B] bg-[#46000B] px-4 py-2 text-sm font-semibold uppercase tracking-[0.16em] text-[#F5E7C8] hover:bg-[#46000B]/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E5868] disabled:opacity-50">
            {saving ? 'Saving...' : 'Save'}
          </button>
          <Link to="/profile" className="rounded-[3px] border border-[#00281B]/40 px-4 py-2 text-sm font-semibold uppercase tracking-[0.16em] text-[#00281B] hover:border-[#46000B] hover:text-[#46000B]">
            Cancel
          </Link>
        </div>
      </form>
    </MemberFolio>
  );
}
