// 選べるアイコンの絵（やせっちの10種類）。画面からだけ読み込む（テストでは画像を読まない）
import cat from '../../assets/profile-icons/yasecchi-cat.webp'
import clover from '../../assets/profile-icons/yasecchi-clover.webp'
import cool from '../../assets/profile-icons/yasecchi-cool.webp'
import crown from '../../assets/profile-icons/yasecchi-crown.webp'
import dino from '../../assets/profile-icons/yasecchi-dino.webp'
import drink from '../../assets/profile-icons/yasecchi-drink.webp'
import explorer from '../../assets/profile-icons/yasecchi-explorer.webp'
import happy from '../../assets/profile-icons/yasecchi-happy.webp'
import normal from '../../assets/profile-icons/yasecchi-normal.webp'
import sleepy from '../../assets/profile-icons/yasecchi-sleepy.webp'
import type { ProfileIconId } from './profileIcon.ts'

export const PROFILE_ICON_IMAGES: Record<ProfileIconId, string> = {
  normal,
  happy,
  cool,
  sleepy,
  crown,
  dino,
  cat,
  clover,
  drink,
  explorer,
}
