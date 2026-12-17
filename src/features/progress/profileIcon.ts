/** メニューに出す自分のアイコン。写真を設定していないときに使う（絵は components/Icon.tsx の同じ名前） */
export const PROFILE_ICONS = [
  { id: 'sprout', label: '芽' },
  { id: 'blossom', label: '花' },
  { id: 'clover', label: 'クローバー' },
  { id: 'sunflower', label: 'ひまわり' },
  { id: 'dog', label: 'いぬ' },
  { id: 'cat', label: 'ねこ' },
  { id: 'rabbit', label: 'うさぎ' },
  { id: 'bear', label: 'くま' },
  { id: 'chick', label: 'ひよこ' },
  { id: 'shoe', label: 'スニーカー' },
] as const

export type ProfileIconId = (typeof PROFILE_ICONS)[number]['id']

export const DEFAULT_PROFILE_ICON: ProfileIconId = 'sprout'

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
