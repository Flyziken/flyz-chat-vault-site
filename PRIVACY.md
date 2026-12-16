# AI Chat Exporter — Privacy Policy

**Effective date: December 3, 2026** (applies to version 1.0.0; previous version November 23, 2026)

AI Chat Exporter is a browser extension that lets you save, search, and export copies of conversations from supported ChatGPT, Claude and Gemini web pages. The product's sole purpose is to create and manage a **user-controlled, local conversation archive**.

## What information is accessed

Only after you affirmatively acknowledge the in-extension disclosure and click **Save this conversation**, the extension may read the open conversation's messages, title, message roles, timestamps, accessible images, relevant tool-call/result information, and limited API event-count metadata. If you choose to import a JSON, ZIP or password-protected `.fvault` backup file, the file is read locally. The extension may also record source URLs or source conversation identifiers in its local archive for reference.

The extension **does not run an automatic background collector** or watch your browsing history. Chrome grants temporary `activeTab` access to the current tab when you click the extension's toolbar button; the extension reads conversation content only after you acknowledge the disclosure and press **Save**.

## Where information is processed and stored

Captured conversations and imported files are stored in your **browser profile's local IndexedDB**. AI Chat Exporter does not operate an analytics endpoint, remote backup service, account server, or advertisement tracker and **does not send your chats, attachments, or passwords to Flyz-controlled servers**.

During user-initiated capture, the extension may make **read-only HTTPS requests to the first-party ChatGPT, Claude or Gemini service origin** using the session that is already signed in in that tab. These requests are handled by the respective service provider, under its own terms and privacy policy. Requests are not forwarded to Flyz.

**Transient session information.** To make those first-party read requests, the extension temporarily uses session information that the signed-in provider page already exposes: for ChatGPT, an access token obtained from the provider's own session endpoint and the device identifier from the page's `oai-did` cookie; for Claude, the last-active organization identifier from the page's `lastActiveOrg` cookie or the provider's own organization list. The extension extracts only these named values from the page's cookie string. They are held in memory only for the duration of that capture, are not written to the archive or to exports, and are redacted from error messages. The extension does not read your password and does not store or export cookies.

## Permissions and purpose

- **activeTab:** temporary access to the currently active supported conversation tab, after your action.
- **scripting:** read a supported page's conversation content through a user-initiated script.
- **unlimitedStorage:** support user-selected large local message/media archives; browser and disk limits still apply.
- **sidePanel:** enable a local archive reader in Chrome's side-panel interface.

There are **no permanent host permissions**, advertising trackers, remote configuration scripts, or background content scripts.

## Encryption and exports

Local at-rest encryption is **optional and off by default**. If enabled, the extension encrypts conversation records (including titles and message text), historical snapshots, and stored image payloads with AES-256-GCM; a separate derived HMAC key protects identifiers of shared encrypted media. **Some technical metadata stays unencrypted** so the archive can be indexed: record identifiers (which include the provider's conversation identifier), links between snapshots/images and their conversation and capture run, image MIME types and byte sizes, any timing information embedded in identifiers, timestamps of capture/import journal markers, and the encryption verification settings. The password and derived keys are not persistently saved by the extension. A separate password-protected `.fvault` full-backup export is available. Pins, folder names and tags you add are stored inside the conversation record, are encrypted with it, and are included in backups and in JSON/ZIP exports.

Ordinary exports such as JSON, ZIP, Markdown (including the Obsidian note), TXT, HTML, CSV, DOCX or printed PDF **may be unencrypted**, even when the local vault is encrypted. Files you download are outside the extension's control. Older deleted plaintext storage blocks, historical browser backups, screenshots and memory while unlocked are **not securely erased** by enabling encryption. If your password is lost, there is no recovery service.

## Retention, deletion, and user choices

You choose what to capture and may delete individual conversations from the archive UI; deleting a conversation also deletes all of its historical versions and the images linked only to it. There is currently no option to delete a single historical version on its own. You may also remove the extension and its browser-local data. Your capture-consent choice and your last-used export format are stored in the extension's local storage; no conversation content is stored there. Local data is retained until removed by you, browser data clearing, or profile deletion. Deleting data in the application does not guarantee forensic erasure of previously freed SSD blocks or OS backups. Exported files must be deleted separately.

The extension does **not sell** personal data and does not use conversations for targeted ads, profiling, model training, or unrelated purposes. No information is sold to advertisers.

## Completeness limitations

Source interfaces and undocumented session endpoints can change. Some messages, alternative edit branches, tool outputs and image files may be unavailable, particularly in partial DOM captures. SHA-256 checks on a backup establish local content integrity but **cannot verify that a third-party provider's complete server-side history was captured**.

This extension is independent and is not affiliated with or endorsed by OpenAI, Anthropic, ChatGPT, Claude or Gemini.

## Policy changes and contact

Material changes in data handling will be prominently disclosed to users before further collection. You can report privacy or support issues through [AI Chat Exporter support](https://github.com/Flyziken/flyz-chat-vault-site/issues). For security issues, avoid posting private conversation text, API tokens, screenshots of sensitive content or encrypted backup passwords to public issues.

## Chrome Web Store Limited Use

Information accessed through browser extension APIs is used only to provide the user-requested local conversation archive features described here. Use of information received from Google APIs will adhere to the Chrome Web Store User Data Policy, including the Limited Use requirements.

---

# Gizlilik politikası (Türkçe özet)

AI Chat Exporter yalnızca kullanıcı açıkça izin verip **konuşmayı kaydet** düğmesine bastığında desteklenen ChatGPT/Claude/Gemini sayfasındaki okunabilir konuşma içeriğini ve erişilebilir görselleri okur. İçerik tarayıcının yerel IndexedDB deposunda tutulur; Flyz'e ait sunuculara gönderilmez. Hizmet sağlayıcıların kendi sunucularına, mevcut oturum aracılığıyla okuma istekleri yapılabilir.

Cihazdaki şifreleme isteğe bağlıdır ve varsayılan olarak kapalıdır. Şifresiz ZIP/JSON/PDF dışa aktarımları hassas veri içerebilir. Kayıtlar kullanıcı tarafından silinebilir; SSD'nin daha önce boşaltılmış bloklarının güvenli silindiği garanti edilmez. Kaynak sohbetlerin eksiksiz yakalandığı garanti edilmez. Veriler reklam, üçüncü taraf satış veya model eğitimi için kullanılmaz. İlgili ayrıntılar yukarıdaki İngilizce politikada yer alır.

## Gemini-specific limitations

Gemini web support is experimental and **partial DOM capture only**: only messages actually loaded and visible to the user's signed-in conversation page can be collected. It cannot prove complete server-side history. The extension does not read unrelated Google account data or automatically monitor sessions. User confirmation is required. Some same-origin media loading may use the signed-in page; nothing is transmitted to a Flyz-operated service.
