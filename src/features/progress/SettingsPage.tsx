import { useState } from 'react'
import type { ChangeEvent, FormEvent, ReactNode } from 'react'
import { Icon } from '../../components/Icon.tsx'
import type { IconName } from '../../components/Icon.tsx'
import { Buddy } from './Buddy.tsx'
import type { BuddyExpression } from './Buddy.tsx'
import { PROFILE_ICONS } from './profileIcon.ts'
import { PROFILE_ICON_IMAGES } from './profileIconImages.ts'
import { CHARACTER_NAME_MAX_LENGTH } from './progressStorage.ts'
import type { GameSettings, TimeOfDaySetting } from './types.ts'
import './settings.css'

type SettingsTab = 'goals' | 'character' | 'display' | 'account'

/** ゲーム設定のうち、まとめて保存する範囲 */
export type GameSettingsSection = 'character' | 'display'

const TABS: { value: SettingsTab; label: string; icon: IconName; buddy: BuddyExpression }[] = [
  { value: 'goals', label: '目標', icon: 'target', buddy: 'smile' },
  { value: 'character', label: 'キャラ', icon: 'smile', buddy: 'happy' },
  { value: 'display', label: '表示', icon: 'sunCloud', buddy: 'curious' },
  { value: 'account', label: 'アカウント', icon: 'gear', buddy: 'sleepy' },
]

const TIMES: { value: TimeOfDaySetting; label: string }[] = [
  { value: 'auto', label: '自動' },
  { value: 'morning', label: '朝' },
  { value: 'day', label: '昼' },
  { value: 'evening', label: '夕方' },
  { value: 'night', label: '夜' },
]

function SettingLabel({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <span className="setting-label">
      <span className="setting-icon" aria-hidden="true"><Icon name={icon} size={20} /></span>
      {children}
    </span>
  )
}

function SaveRow({ label, dirty }: { label: string; dirty: boolean }) {
  return (
    <div className="settings-save">
      <button className="primary-button" type="submit">{label}</button>
      {dirty && <span role="status">まだ保存していない変更があります</span>}
    </div>
  )
}

export function SettingsPage({
  stepGoalInput,
  onStepGoalInputChange,
  weightGoalInput,
  onWeightGoalInputChange,
  onSaveGoals,
  goalsDirty,
  saved,
  draft,
  onDraftChange,
  onSaveGameSettings,
  photoProcessing,
  photoError,
  onPhotoChange,
  userEmail,
  onLogout,
  logoutError,
}: {
  stepGoalInput: string
  onStepGoalInputChange: (value: string) => void
  weightGoalInput: string
  onWeightGoalInputChange: (value: string) => void
  onSaveGoals: (event: FormEvent<HTMLFormElement>) => void
  goalsDirty: boolean
  /** 保存済みのゲーム設定。下書きとくらべて、変更があるかを調べる */
  saved: GameSettings
  draft: GameSettings
  onDraftChange: (change: Partial<GameSettings>) => void
  onSaveGameSettings: (event: FormEvent<HTMLFormElement>, section: GameSettingsSection) => void
  photoProcessing: boolean
  photoError: string
  onPhotoChange: (event: ChangeEvent<HTMLInputElement>) => void
  userEmail?: string
  onLogout?: () => void
  logoutError?: string
}) {
  const [tab, setTab] = useState<SettingsTab>('goals')
  const [confirmingLogout, setConfirmingLogout] = useState(false)
  const dirty: Record<SettingsTab, boolean> = {
    goals: goalsDirty,
    character: draft.characterName !== saved.characterName ||
      draft.profileIcon !== saved.profileIcon ||
      draft.profilePhoto !== saved.profilePhoto,
    display: draft.timeOfDay !== saved.timeOfDay ||
      draft.showSpeech !== saved.showSpeech ||
      draft.calmMotion !== saved.calmMotion,
    account: false,
  }

  return (
    <div className="settings-layout">
      <div className="records-tabs settings-tabs" role="group" aria-label="設定の種類">
        {TABS.map(({ value, label, icon }) => (
          <button
            key={value}
            type="button"
            className={tab === value ? 'records-tab active' : 'records-tab'}
            aria-pressed={tab === value}
            onClick={() => {
              setTab(value)
              setConfirmingLogout(false)
            }}
          >
            <Icon name={icon} size={26} />
            <span>{label}</span>
            {dirty[value] && tab !== value && (
              <i className="settings-tab-mark" role="img" aria-label="保存していない変更があります" />
            )}
          </button>
        ))}
      </div>

      <div className="card-perch settings-perch">
        <Buddy expression={TABS.find(({ value }) => value === tab)?.buddy ?? 'smile'} width={108} />
      </div>

      {tab === 'goals' && (
        <form className="panel settings-panel" onSubmit={onSaveGoals}>
          <h2>目標</h2>
          <label className="goal-field">
            <SettingLabel icon="shoe">1日の歩数目標</SettingLabel>
            <span className="input-with-unit">
              <input
                type="number"
                min="1"
                max="1000000"
                step="1"
                inputMode="numeric"
                value={stepGoalInput}
                onChange={(event) => onStepGoalInputChange(event.currentTarget.value)}
                required
              />
              <span>歩</span>
            </span>
          </label>
          <label className="goal-field">
            <SettingLabel icon="scale">目標体重</SettingLabel>
            <span className="input-with-unit">
              <input
                type="number"
                min="1"
                max="500"
                step="0.1"
                inputMode="decimal"
                value={weightGoalInput}
                onChange={(event) => onWeightGoalInputChange(event.currentTarget.value)}
                placeholder="未設定"
              />
              <span>kg</span>
            </span>
            <small>目標体重に届くと、最終形態に進化できます。</small>
          </label>
          <SaveRow label="目標を保存" dirty={dirty.goals} />
        </form>
      )}

      {tab === 'character' && (
        <form className="panel settings-panel" onSubmit={(event) => onSaveGameSettings(event, 'character')}>
          <h2>キャラクター</h2>
          <label className="goal-field">
            <SettingLabel icon="tag">キャラクターの名前</SettingLabel>
            <input
              type="text"
              maxLength={CHARACTER_NAME_MAX_LENGTH}
              value={draft.characterName}
              onChange={(event) => onDraftChange({ characterName: event.currentTarget.value })}
              required
            />
            <small>称号の「やせっち」の部分も、この名前になります。</small>
          </label>
          <fieldset className="profile-icon-field">
            <legend><SettingLabel icon="smile">自分のアイコン</SettingLabel></legend>
            <div className="profile-icon-options">
              {PROFILE_ICONS.map((icon) => {
                const selected = draft.profilePhoto === null && draft.profileIcon === icon.id
                return (
                  <button
                    type="button"
                    key={icon.id}
                    className={selected ? 'profile-icon-option is-selected' : 'profile-icon-option'}
                    aria-pressed={selected}
                    aria-label={icon.label}
                    title={icon.label}
                    onClick={() => onDraftChange({ profileIcon: icon.id, profilePhoto: null })}
                  >
                    <img src={PROFILE_ICON_IMAGES[icon.id]} alt="" />
                  </button>
                )
              })}
            </div>
            <div className="profile-photo-row">
              {draft.profilePhoto !== null && (
                <img className="profile-photo-preview" src={draft.profilePhoto} alt="選んだ写真" />
              )}
              <label className="profile-photo-button">
                <Icon name="camera" size={18} />
                {photoProcessing ? '読み込み中…' : draft.profilePhoto ? '写真を変える' : '自分の写真を使う'}
                <input type="file" accept="image/*" disabled={photoProcessing} onChange={onPhotoChange} />
              </label>
              {draft.profilePhoto !== null && (
                <button
                  type="button"
                  className="profile-photo-remove"
                  onClick={() => onDraftChange({ profilePhoto: null })}
                >
                  写真をやめる
                </button>
              )}
            </div>
            <small className="profile-photo-note">
              写真は真ん中を小さく切り抜いて、自分だけが見られる場所に保存します。
            </small>
            {photoError && <small className="profile-photo-error" role="alert">{photoError}</small>}
          </fieldset>
          <SaveRow label="キャラクターを保存" dirty={dirty.character} />
        </form>
      )}

      {tab === 'display' && (
        <form className="panel settings-panel" onSubmit={(event) => onSaveGameSettings(event, 'display')}>
          <h2>表示</h2>
          <fieldset className="profile-icon-field">
            <legend><SettingLabel icon="sunCloud">ホームの草原の時間帯</SettingLabel></legend>
            <div className="time-options">
              {TIMES.map(({ value, label }) => (
                <button
                  type="button"
                  key={value}
                  className={draft.timeOfDay === value ? 'time-option is-selected' : 'time-option'}
                  aria-pressed={draft.timeOfDay === value}
                  onClick={() => onDraftChange({ timeOfDay: value })}
                >
                  <span className={`time-picture is-${value}`} aria-hidden="true" />
                  {label}
                </button>
              ))}
            </div>
            <small>「自動」は、今の時刻に合わせて変わります。</small>
          </fieldset>
          <label className="game-settings-toggle">
            <input
              type="checkbox"
              checked={draft.showSpeech}
              onChange={(event) => onDraftChange({ showSpeech: event.currentTarget.checked })}
            />
            <SettingLabel icon="speech">ホームでセリフを表示する</SettingLabel>
          </label>
          <label className="game-settings-toggle">
            <input
              type="checkbox"
              checked={draft.calmMotion}
              onChange={(event) => onDraftChange({ calmMotion: event.currentTarget.checked })}
            />
            <SettingLabel icon="moon">動きを控えめにする（歩き回らない）</SettingLabel>
          </label>
          <SaveRow label="表示を保存" dirty={dirty.display} />
        </form>
      )}

      {tab === 'account' && (
        <section className="panel settings-panel" aria-labelledby="account-title">
          <h2 id="account-title">アカウント</h2>
          <div className="goal-field">
            <SettingLabel icon="smile">ログイン中のメールアドレス</SettingLabel>
            <strong className="account-email">{userEmail ?? '—'}</strong>
            <small>記録はこのアカウントに保存されるので、ほかの端末からも見られます。</small>
          </div>
          {onLogout && (
            confirmingLogout ? (
              <div className="logout-confirm" role="group" aria-label="ログアウトの確認">
                <p>ログアウトしますか？ 保存した記録は消えません。</p>
                <div>
                  <button type="button" className="history-toggle" onClick={() => setConfirmingLogout(false)}>
                    やめる
                  </button>
                  <button type="button" className="history-toggle logout-button" onClick={onLogout}>
                    ログアウトする
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" className="history-toggle logout-button" onClick={() => setConfirmingLogout(true)}>
                ログアウト
              </button>
            )
          )}
          {logoutError && <p className="profile-photo-error" role="alert">{logoutError}</p>}
        </section>
      )}
    </div>
  )
}
