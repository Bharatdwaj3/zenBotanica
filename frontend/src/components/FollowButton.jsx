import React, { useState } from 'react';
import { followUser, unfollowUser, errMsg } from '../util/hubApi';

// Follow / Following button. onChange(following, followersCount) lets the page update its numbers.
export default function FollowButton({ userId, following, onChange }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const toggle = async (e) => {
    e.preventDefault(); e.stopPropagation();
    setBusy(true); setMsg('');
    try {
      const res = following ? await unfollowUser(userId) : await followUser(userId);
      onChange && onChange(res.data.following, res.data.followers);
    } catch (err) { setMsg(errMsg(err, 'Could not update')); }
    finally { setBusy(false); }
  };
  return (
    <span>
      <button onClick={toggle} disabled={busy} className={(following ? 'btn-outline' : 'btn-primary') + ' disabled:opacity-50'}>
        {busy ? '...' : following ? 'Following' : 'Follow'}
      </button>
      {msg && <span className="ml-2 text-xs text-red-500">{msg}</span>}
    </span>
  );
}
