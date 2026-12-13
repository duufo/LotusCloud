import { useState } from 'react';
import type { AppData, Profile } from '../types';
import { useT } from '../i18n';
import { CheckIcon, EditIcon, SettingsIcon } from '../components/icons';
import { Activity, TopArtists, TopTracks } from '../components/TopStats';
import { ProfileCard } from '../components/ProfileCard';

export function ProfileView({
  data,
  onUpdateProfile,
  onOpenSettings,
}: {
  data: AppData;
  onUpdateProfile: (patch: Partial<Profile>) => void;
  onOpenSettings: () => void;
}) {
  const { t } = useT();
  const [nickname, setNickname] = useState(data.profile.nickname);
  const [editing, setEditing] = useState(false);
  const [error] = useState('');

  const saveNickname = () => {
    onUpdateProfile({ nickname: nickname.trim() || 'Слушатель' });
    setEditing(false);
  };

  return (
    <div className="relative h-full overflow-y-auto px-8 pb-36 pt-2">
      {/* Фон профиля изолирован внутри страницы Профиля (не fixed на всё окно). */}
      {data.profile.background && (
        <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
          <img src={data.profile.background} alt="" className="h-full w-full object-cover opacity-30" />
          <div className="absolute inset-0 bg-page/60" />
        </div>
      )}
      <div className="aurora" style={{ ['--aurora-a' as string]: '#3c2478', ['--aurora-b' as string]: '#123a6b' }} />

      <div className="relative z-10 mx-auto max-w-[1000px]">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h1 className="text-[26px] font-extrabold tracking-tight text-white">{t('title.profile')}</h1>
          <div className="flex items-center gap-2">
            <button
              onClick={() => (editing ? saveNickname() : setEditing(true))}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-dim transition hover:border-lime/40 hover:text-accent"
              aria-label={t('profile.edit')}
            >
              {editing ? <CheckIcon size={16} /> : <EditIcon size={16} />}
            </button>
            <button
              onClick={onOpenSettings}
              className="flex items-center gap-2 rounded-pill border border-white/10 bg-panel px-4 py-2.5 text-[12px] font-bold text-white transition hover:border-lime/30"
            >
              <SettingsIcon size={16} /> {t('profile.settings')}
            </button>
          </div>
        </div>

        {editing && (
          <div className="mb-4 flex max-w-[420px] items-center gap-3">
            <input
              autoFocus
              value={nickname}
              onChange={(event) => setNickname(event.target.value)}
              onKeyDown={(event) => { if (event.key === 'Enter') saveNickname(); if (event.key === 'Escape') setEditing(false); }}
              maxLength={24}
              className="min-w-0 flex-1 rounded-xl border border-lime/40 bg-panel px-3 py-1.5 text-[16px] font-extrabold text-white outline-none"
            />
            <button onClick={saveNickname} className="rounded-xl bg-lime px-4 py-2 text-[12px] font-extrabold text-ink">{t('common.save')}</button>
          </div>
        )}

        <ProfileCard profile={data.profile} />

        {error && <p className="mt-3 px-2 text-[11px] text-red-400">{error}</p>}

        <Activity stats={data.stats}/>

        <div className="mt-4 grid grid-cols-2 gap-4">
          <TopTracks stats={data.stats} tracks={data.tracks} />
          <TopArtists stats={data.stats} />
        </div>

        <div className="mt-4 rounded-card border border-white/[0.06] bg-panel p-6">
          <h2 className="mb-4 text-lg font-extrabold text-white">{t('profile.personal')}</h2>
          <div className="grid grid-cols-2 gap-4">
            <label className="block text-[11px] text-dim">
              {t('profile.nickname')}
              <input
                value={nickname}
                onChange={(event) => setNickname(event.target.value)}
                maxLength={24}
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-page/70 px-4 py-2.5 text-sm text-white outline-none focus:border-lime/50"
              />
            </label>
            <label className="block text-[11px] text-dim">
              {t('profile.avatarUrl')}
              <input
                value={data.profile.avatar.startsWith('data:') ? '' : data.profile.avatar}
                onChange={(event) => onUpdateProfile({ avatar: event.target.value })}
                placeholder={data.profile.avatar.startsWith('data:') ? t('common.avatar') : 'https://…'}
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-page/70 px-4 py-2.5 text-sm text-white outline-none placeholder:text-dim/60 focus:border-lime/50"
              />
            </label>
          </div>
          <button
            onClick={saveNickname}
            className="mt-5 rounded-xl bg-lime px-6 py-3 text-sm font-extrabold text-ink transition hover:shadow-glow"
          >
            {t('profile.save')}
          </button>
        </div>
      </div>
    </div>
  );
}
