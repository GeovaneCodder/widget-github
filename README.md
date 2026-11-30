# GitHub Contributions Widget

Widget desktop (Tauri v2 + React) com o gráfico de contribuições do GitHub.

**Uso:** abra Configurações (⚙), informe seu username. Sem token usa o perfil público (fallback HTML);
com um PAT (`read:user`) e "Usar conta autenticada" usa a API GraphQL. O token fica no chaveiro do SO.

## Desenvolvimento

```bash
npm install
npm run tauri dev      # desenvolvimento
npm run lint && npm test
cargo test --manifest-path src-tauri/Cargo.toml
```

## Build por plataforma

O Tauri **não faz cross-compile**: cada instalador precisa ser gerado no próprio sistema operacional
(localmente ou pelo CI, ver "Build via CI"). Em todos os casos, o resultado fica em
`src-tauri/target/release/bundle/`.

### Pré-requisitos comuns (todos os SO)

1. **Node.js 20+** (testado com 22) e npm.
2. **Rust estável** via [rustup](https://rustup.rs): `rustup default stable`.
3. Dependências do projeto: `npm install`.

### macOS (`.app` e `.dmg`)

1. Instale as ferramentas de linha de comando: `xcode-select --install`.
2. (Opcional, para build universal) `rustup target add aarch64-apple-darwin x86_64-apple-darwin`.
3. Build:
   ```bash
   npm run tauri build
   # universal (Intel + Apple Silicon):
   npm run tauri build -- --target universal-apple-darwin
   ```
4. Saída: `bundle/macos/*.app` e `bundle/dmg/*.dmg`.
5. **Distribuição:** sem assinatura, o Gatekeeper bloqueia o app em outras máquinas. Para assinar e notarizar
   é preciso uma conta Apple Developer e as variáveis `APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD`,
   `APPLE_SIGNING_IDENTITY`, `APPLE_ID`, `APPLE_PASSWORD` (senha de app) e `APPLE_TEAM_ID`.
   O token do GitHub fica no Keychain; não há permissões extras a configurar.

### Windows (`.msi` e `.exe`/NSIS)

1. Instale o **Microsoft C++ Build Tools** (workload "Desenvolvimento para desktop com C++"):
   `winget install Microsoft.VisualStudio.2022.BuildTools`.
2. O **WebView2** já vem no Windows 10/11; o instalador baixa o runtime se estiver ausente.
3. Use o toolchain MSVC: `rustup default stable-msvc`.
4. Para gerar `.msi` instale também o **WiX Toolset v3**; o `.exe` (NSIS) é baixado automaticamente pelo Tauri.
5. Build (PowerShell):
   ```powershell
   npm install
   npm run tauri build
   ```
6. Saída: `bundle\msi\*.msi` e `bundle\nsis\*.exe`.
7. Sem certificado de code signing, o SmartScreen exibirá um aviso na instalação. O token é guardado no
   Credential Manager.

### Linux (`.AppImage`, `.deb`)

1. Instale as dependências do sistema.

   Debian/Ubuntu:
   ```bash
   sudo apt update
   sudo apt install -y libwebkit2gtk-4.1-dev build-essential curl wget file libxdo-dev \
     libssl-dev libayatana-appindicator3-dev librsvg2-dev patchelf libsecret-1-dev
   ```
   Fedora:
   ```bash
   sudo dnf install -y webkit2gtk4.1-devel openssl-devel curl wget file libappindicator-gtk3-devel \
     librsvg2-devel libxdo-devel libsecret-devel
   sudo dnf group install -y "c-development"
   ```
   Arch:
   ```bash
   sudo pacman -S --needed webkit2gtk-4.1 base-devel curl wget file openssl libappindicator-gtk3 \
     librsvg xdotool libsecret
   ```
2. Build:
   ```bash
   npm install
   npm run tauri build                      # todos os formatos suportados
   npm run tauri build -- --bundles appimage,deb   # só alguns
   ```
3. Saída: `bundle/appimage/*.AppImage`, `bundle/deb/*.deb` (e `.rpm` em distros RPM, se habilitado em `bundle.targets`).
4. Em runtime é necessário um serviço de chaveiro (GNOME Keyring ou KWallet) para guardar o token.
   A tray exige suporte a AppIndicator (no GNOME, a extensão "AppIndicator and KStatusNotifierItem Support").

### Build via CI (todos os SO de uma vez)

O workflow `.github/workflows/release.yml` gera os instaladores de macOS, Windows e Linux em paralelo
e anexa tudo a um release em rascunho do GitHub:

```bash
git tag v0.1.0
git push origin v0.1.0
```

Segredos opcionais no repositório (Settings → Secrets): os `APPLE_*` acima para notarização e
`TAURI_SIGNING_PRIVATE_KEY` para o updater (ainda desativado, ver ADR-001).
O workflow `ci.yml` roda lint e testes (frontend e Rust) a cada push.

### Problemas comuns

| Sintoma | Causa / solução |
|---|---|
| `Found version mismatched Tauri packages` | Alinhe `@tauri-apps/api`/`@tauri-apps/cli` com o crate `tauri` (mesma minor): `npm update @tauri-apps/api @tauri-apps/cli` e `cargo update -p tauri`. |
| Linux: `webkit2gtk-4.1` não encontrado | Distro antiga sem o pacote 4.1; use Ubuntu 22.04+ ou equivalente. |
| Primeira compilação lenta | Normal (vários minutos); as seguintes usam cache em `src-tauri/target`. |
| macOS: "app está danificado" | App não assinado/notarizado baixado da internet: `xattr -cr "GitHub Contributions Widget.app"` (apenas uso pessoal). |

Veja `docs/ADR-001.md` para decisões e pendências (updater, notarização, Device Flow).
