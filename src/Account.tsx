import { CloudCheck, CloudAlert, LogIn, LogOut, Mail, RefreshCw, X } from 'lucide-react';
import { useState } from 'react';
import { signInWithEmail, signInWithGoogle, signOut, startupAuthError, useAuth, userLabel } from './auth';
import { syncNow, useSyncState } from './sync';

// Header account chip: "Masuk" when signed out, avatar + name when signed in. Hidden when
// Supabase is not configured (local dev without keys, the desktop app).
export function Account() {
  const { enabled, ready, user } = useAuth();
  const [open, setOpen] = useState(!!startupAuthError);
  const sync = useSyncState();
  if (!enabled || !ready) return null;
  const me = user && userLabel(user);
  const avatar = user?.user_metadata?.avatar_url as string | undefined;
  return (
    <>
      {me ? (
        <button className={`account ${sync.status}`} onClick={() => setOpen(true)} aria-label={`Akun: ${me.name}`}>
          {avatar ? <img src={avatar} alt="" referrerPolicy="no-referrer" /> : <span aria-hidden="true">{me.initial}</span>}
        </button>
      ) : (
        <button className="ghost" onClick={() => setOpen(true)}><LogIn size={18} />Masuk</button>
      )}
      {open && (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="account-title" onClick={e => e.target === e.currentTarget && setOpen(false)}>
          <div className="dialog account-dialog">
            <header className="sheet-head">
              <h2 id="account-title">{me ? 'Akun kamu' : 'Masuk ke yrll'}</h2>
              <button className="icon" onClick={() => setOpen(false)} aria-label="Tutup"><X size={22} /></button>
            </header>
            {me ? <SignedIn name={me.name} email={user!.email} onDone={() => setOpen(false)} /> : <SignIn />}
          </div>
        </div>
      )}
    </>
  );
}

const ago = (t: number) => {
  const m = Math.round((Date.now() - t) / 60000);
  return m < 1 ? 'baru saja' : m < 60 ? `${m} menit lalu` : new Date(t).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};

function SignedIn({ name, email, onDone }: { name: string; email?: string; onDone: () => void }) {
  const sync = useSyncState();
  return (
    <div className="account-body">
      <p><b>{name}</b>{email && email !== name && <><br /><span className="muted">{email}</span></>}</p>
      <div className={`sync-status ${sync.status}`} role="status">
        {sync.status === 'error' ? <CloudAlert size={20} aria-hidden="true" /> : <CloudCheck size={20} aria-hidden="true" />}
        <span>
          {sync.status === 'syncing' ? 'Menyinkronkan proyek…'
            : sync.status === 'error' ? <>Sinkron gagal: {sync.message}</>
            : sync.at ? <>Proyek tersinkron ke akun · {ago(sync.at)}</> : 'Proyek akan disinkronkan ke akun ini.'}
        </span>
      </div>
      <p className="muted">Proyek, foto, dan video ikut tersimpan di akun, jadi bisa dibuka di HP dan laptop yang masuk dengan akun yang sama.</p>
      <button className="wide" disabled={sync.status === 'syncing'} onClick={() => syncNow()}><RefreshCw size={18} />Sinkronkan sekarang</button>
      <button className="wide" onClick={async () => { await signOut(); onDone(); }}><LogOut size={18} />Keluar</button>
    </div>
  );
}

function SignIn() {
  const [email, setEmail] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'sent'>('idle');
  const [error, setError] = useState(startupAuthError ?? '');
  const run = async (f: () => Promise<void>, after: 'sent' | 'idle') => {
    setError('');
    setState('busy');
    try { await f(); setState(after); } catch (e) { setError((e as Error).message); setState('idle'); }
  };

  if (state === 'sent') return (
    <div className="account-body">
      <p className="sent"><Mail size={22} aria-hidden="true" />Link masuk sudah dikirim ke <b>{email}</b>.</p>
      <p className="muted">Buka email itu dan ketuk link-nya <b>di perangkat dan browser ini</b>. Tidak ada di kotak masuk? Cek folder Spam.</p>
      <button className="wide" onClick={() => setState('idle')}>Pakai email lain</button>
    </div>
  );

  return (
    <div className="account-body">
      <p className="muted">Masuk supaya proyekmu tersimpan di akun dan bisa dibuka di perangkat lain.</p>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary big wide" disabled={state === 'busy'} onClick={() => run(signInWithGoogle, 'idle')}>
        <GoogleMark />Lanjut dengan Google
      </button>
      <p className="or"><span>atau pakai email</span></p>
      <form onSubmit={e => { e.preventDefault(); if (email.trim()) run(() => signInWithEmail(email.trim()), 'sent'); }}>
        <label className="search">
          <Mail size={18} aria-hidden="true" />
          <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="nama@email.com" aria-label="Email" autoComplete="email" />
        </label>
        <button className="wide" type="submit" disabled={state === 'busy' || !email.trim()}>{state === 'busy' ? 'Mengirim…' : 'Kirim link masuk'}</button>
      </form>
    </div>
  );
}

// Google's "G", as its sign-in branding asks for on a Google button.
function GoogleMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.1C12.4 13.7 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17z" />
      <path fill="#FBBC05" d="M10.5 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.1C1 16.6 0 20.2 0 24s1 7.4 2.6 10.7l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.2-13.5-10l-7.9 6.1C6.6 42.6 14.6 48 24 48z" />
    </svg>
  );
}
