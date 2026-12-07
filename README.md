# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```

## やせっちを起動する

```powershell
npm install
npm.cmd run dev
```

このアプリの利用にはFirebase設定が必要です。設定がない状態では、ログインと記録の読み書きはできません。既定のFirebaseプロジェクトへ自動接続することはないため、各開発者・公開環境で用意した設定を使ってください。

## Firebaseの初期設定

Firebase設定は各開発者のPCに必要です。`.env.local`はGitに登録されないため、リポジトリをclone/pullしただけでは設定されません。

1. Firebase ConsoleでWebアプリを作成し、「プロジェクトの設定」からWebアプリの設定値を確認します。
2. プロジェクトのルートで`.env.example`を`.env.local`にコピーします。

   ```powershell
   Copy-Item .env.example .env.local
   ```

3. `.env.local`の6項目をFirebase Webアプリの値で置き換えます。設定値はチーム内の安全な方法で共有し、`.env.local`自体はコミットしないでください。
4. Firebase Consoleの「Authentication」でメール/パスワード認証を有効にします。
5. Firestore Databaseを作成し、ルールにリポジトリの`firestore.rules`の内容を設定・公開します。このルールはログインユーザーが自分のUID配下のデータだけを読書きできるようにします。
6. Authenticationの「承認済みドメイン」に利用するホスト名を追加します。ローカル利用では`localhost`と、利用する場合は`127.0.0.1`を追加してください。
7. 設定値やFirebase Consoleの設定を変更したあとは、Viteを再起動します。

Firebase設定やルールが未完了だとログインやクラウド保存を利用できませんが、ブラウザー内のローカル利用は可能です。`auth/unauthorized-domain`は承認済みドメイン、Firestoreの`permission-denied`は公開済みルールを確認してください。

## 確認コマンド

```powershell
npm.cmd run build
npm.cmd run lint
node.exe --test src\features\progress\progress.test.mjs
```

You can also install [eslint-plugin-react-x](https://npmx.dev/package/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://npmx.dev/package/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```
