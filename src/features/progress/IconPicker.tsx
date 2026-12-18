import { useState } from 'react'
import type { ChangeEvent } from 'react'
import { Icon } from '../../components/Icon.tsx'
import { Modal } from '../../components/Modal.tsx'
import { PROFILE_ICONS, createProfilePhoto } from './profileIcon.ts'
import type { ProfileIconId } from './profileIcon.ts'
import { PROFILE_ICON_IMAGES } from './profileIconImages.ts'

/** プレイヤーアイコンを選ぶ画面。「これにする」を押すまでは保存しない */
export function IconPicker({
  icon: savedIcon,
  photo: savedPhoto,
  error,
  onSave,
  onClose,
}: {
  icon: ProfileIconId
  photo: string | null
  error?: string
  onSave: (icon: ProfileIconId, photo: string | null) => Promise<void>
  onClose: () => void
}) {
  const [icon, setIcon] = useState(savedIcon)
  const [photo, setPhoto] = useState(savedPhoto)
  const [loadingPhoto, setLoadingPhoto] = useState(false)
  const [photoError, setPhotoError] = useState('')
  const [saving, setSaving] = useState(false)
  const label = photo !== null
    ? '自分の写真'
    : PROFILE_ICONS.find(({ id }) => id === icon)?.label ?? ''

  async function handlePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const file = input.files?.[0]
    // 同じファイルを選び直しても反応するように空にしておく
    input.value = ''
    if (!file) return
    setLoadingPhoto(true)
    setPhotoError('')
    try {
      setPhoto(await createProfilePhoto(file))
    } catch (reason) {
      setPhotoError(reason instanceof Error ? reason.message : '画像を読み込めませんでした。')
    } finally {
      setLoadingPhoto(false)
    }
  }

  async function handleSave() {
    setSaving(true)
    await onSave(icon, photo)
    setSaving(false)
  }

  return (
    <Modal title="アイコンをえらぶ" icon="smile" buddy="happy" error={photoError || error} onClose={onClose}>
      <div className="icon-picker-preview">
        <img src={photo ?? PROFILE_ICON_IMAGES[icon]} alt="" />
        <p role="status"><small>えらんでいるアイコン</small>{label}</p>
      </div>

      <div className="icon-picker-options" role="group" aria-label="アイコン">
        {PROFILE_ICONS.map(({ id, label: name }) => {
          const selected = photo === null && icon === id
          return (
            <button
              type="button"
              key={id}
              className={selected ? 'icon-picker-option is-selected' : 'icon-picker-option'}
              aria-pressed={selected}
              aria-label={name}
              title={name}
              onClick={() => {
                setIcon(id)
                setPhoto(null)
              }}
            >
              <img src={PROFILE_ICON_IMAGES[id]} alt="" />
              {selected && <span className="icon-picker-check"><Icon name="check" size={16} /></span>}
            </button>
          )
        })}
      </div>

      <div className="icon-picker-photo">
        <label className="profile-photo-button">
          <Icon name="camera" size={22} />
          {loadingPhoto ? '読み込み中…' : photo !== null ? '写真を変える' : '自分の写真を使う'}
          <input type="file" accept="image/*" disabled={loadingPhoto} onChange={(event) => void handlePhotoChange(event)} />
        </label>
        <p className="icon-picker-note">写真は真ん中を小さく切り抜いて、自分だけが見られる場所に保存します。</p>
      </div>

      <div className="modal-actions">
        <button type="button" className="history-toggle" onClick={onClose}>やめる</button>
        <button type="button" className="primary-button" disabled={saving || loadingPhoto} onClick={() => void handleSave()}>
          {saving ? '保存中…' : 'これにする'}
        </button>
      </div>
    </Modal>
  )
}
