/**
 * メニューに出す自分のアイコン。写真を設定していないときに使う。
 * 絵は src/assets/profile-icons/yasecchi-<id>.png（画面側は profileIconImages.ts で読み込む）
 */
export const PROFILE_ICONS = [
  { id: 'normal', label: 'いつもの' },
  { id: 'happy', label: 'にっこり' },
  { id: 'cool', label: 'サングラス' },
  { id: 'sleepy', label: 'おやすみ' },
  { id: 'crown', label: 'おうかん' },
  { id: 'dino', label: 'きょうりゅう' },
  { id: 'cat', label: 'ねこ' },
  { id: 'clover', label: 'クローバー' },
  { id: 'drink', label: 'タピオカ' },
  { id: 'explorer', label: 'たんけん' },
] as const

export type ProfileIconId = (typeof PROFILE_ICONS)[number]['id']

export const DEFAULT_PROFILE_ICON: ProfileIconId = 'normal'

/** 前に選べた絵のアイコン。保存されていたら、いちばん近いものに置きかえて読む */
const LEGACY_PROFILE_ICONS: Record<string, ProfileIconId> = {
  sprout: 'normal',
  blossom: 'happy',
  sunflower: 'crown',
  dog: 'normal',
  rabbit: 'cat',
  bear: 'normal',
  chick: 'happy',
  shoe: 'explorer',
}

/** 保存されていたアイコンを、今のアイコンの名前にそろえる（知らない名前はそのまま返す） */
export function migrateProfileIcon(value: unknown): unknown {
  return typeof value === 'string' && value in LEGACY_PROFILE_ICONS ? LEGACY_PROFILE_ICONS[value] : value
}

/** 保存する写真の一辺（px）。小さくして Firestore の1件の上限に余裕を持たせる */
export const PROFILE_PHOTO_SIZE = 160
/** 保存できる写真データ（data URL）の長さの上限 */
export const PROFILE_PHOTO_MAX_LENGTH = 200_000
/** 選べる元の写真ファイルの大きさの上限 */
const SOURCE_PHOTO_MAX_BYTES = 20 * 1024 * 1024

export function isProfileIconId(value: unknown): value is ProfileIconId {
  return PROFILE_ICONS.some((icon) => icon.id === value)
}

export function isProfilePhoto(value: unknown): value is string {
  return typeof value === 'string' &&
    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value) &&
    value.length <= PROFILE_PHOTO_MAX_LENGTH
}

/** 写真を真ん中で正方形に切り抜き、小さな JPEG（data URL）にする */
export async function createProfilePhoto(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('画像ファイルを選んでください。')
  if (file.size > SOURCE_PHOTO_MAX_BYTES) throw new Error('20MB以下の画像を選んでください。')

  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.decoding = 'async'
    image.src = url
    await image.decode()

    const side = Math.min(image.naturalWidth, image.naturalHeight)
    const canvas = document.createElement('canvas')
    canvas.width = PROFILE_PHOTO_SIZE
    canvas.height = PROFILE_PHOTO_SIZE
    const context = canvas.getContext('2d')
    if (!context || side === 0) throw new Error('画像を読み込めませんでした。')

    context.drawImage(
      image,
      (image.naturalWidth - side) / 2,
      (image.naturalHeight - side) / 2,
      side,
      side,
      0,
      0,
      PROFILE_PHOTO_SIZE,
      PROFILE_PHOTO_SIZE,
    )
    const dataUrl = canvas.toDataURL('image/jpeg', 0.82)
    if (!isProfilePhoto(dataUrl)) throw new Error('画像を小さくできませんでした。別の画像をお試しください。')
    return dataUrl
  } catch (error) {
    if (error instanceof Error && error.message.endsWith('。')) throw error
    throw new Error('画像を読み込めませんでした。別の画像をお試しください。', { cause: error })
  } finally {
    URL.revokeObjectURL(url)
  }
}
