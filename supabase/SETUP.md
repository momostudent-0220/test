# Supabase接続設定

## 必要な設定

ローカル環境変数として、SupabaseのプロジェクトURLと公開可能な anon/publishable key を設定します。`service_role` / secret keyは設定しないでください。

- `Supabase__Url`: Supabase Dashboard の Project URL
- `Supabase__AnonKey`: anon key または publishable key

`dotnet run` を実行するターミナルで設定してください。

```sh
export Supabase__Url="https://<project-ref>.supabase.co"
export Supabase__AnonKey="<anon-or-publishable-key>"
dotnet run
```

値はコード、`appsettings.json`、Git管理対象へ記載しないでください。

## Supabase側

1. Authのメールアドレス登録を有効にし、必要ならメール確認を設定します。
2. Storageに非公開の `clothes` バケットを用意します。
3. `clothes` テーブルのRLSで `user_id = auth.uid()` を参照・追加・更新・削除条件に設定します。Storageも所有者の `{user_id}/...` のみ許可してください。
4. [clothes.sql](clothes.sql) をSupabase SQL Editorで実行し、服の名前・色・季節・メモ列を追加します。
5. [outfits.sql](outfits.sql) をSupabase SQL Editorで実行します。コーデは `auth.uid()` によるRLSで本人の行だけ参照・追加・更新・削除できます。

このアプリはSupabase Authのアクセストークンをサーバー側の保護Cookieに格納し、Storage/PostgREST呼び出しでanon keyと利用者JWTを使用します。DB接続文字列やservice_role keyは使いません。

## 保存されるデータ

- 服の画像: Storageの `clothes/{user_id}/{UUID}.webp`
- `clothes` テーブル: UUID、名前、カテゴリ、色、季節、メモ、画像パス、登録日時
- コーデ: `outfits` テーブルの名前、JSONB `items`、登録日時
- コミュニティ投稿は既存のローカル `App_Data` に残ります。別環境への自動移行・同期はありません。

既存のローカルアカウント、写真、コーデはSupabaseへ自動移行されません。Supabase Authで新しいアカウントを登録してください。
