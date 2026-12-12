# REA — installed in this workspace

Installed from the official source you linked: **[morluto/rea](https://github.com/morluto/rea)** → npm package **`rea-agents@6.9.0`** (registry-signed, SLSA provenance attestation, `repository` = `git+https://github.com/morluto/rea.git`).

| Item | Value |
|---|---|
| REA version | `6.9.0` (matches cloned source `package.json`) |
| Source clone | `./rea` @ `edc9304` (shallow, branch `main`) |
| Installed CLI | `./node_modules/rea-agents` |
| Launcher | `./bin/rea` (also symlinked as `/usr/local/bin/rea`) |
| Node runtime | `v24.22.3` at `/opt/node24` (REA requires `^22.23.4 \|\| ^24.22.1 \|\| >=26.12.1`; the image shipped Node 20) |
| Extra host dep | `procps` 4.0.2 (`ps`) — REA's Linux owned-process prerequisite |
| Surface | 196 CLI commands · 255 MCP tools · 6 MCP prompts |

## Run it

```bash
rea --help                     # launcher is on PATH
rea doctor                     # readiness report
rea mcp doctor                 # MCP server startup + tool listing check

# from the workspace root, without relying on PATH:
./bin/rea --help
source env.sh                  # adds ./bin and /opt/node24/bin to PATH
```

### Verified smoke tests

| Test | Result | Evidence |
|---|---|---|
| `rea --version` | `6.9.0` | — |
| `rea mcp doctor` | `healthy: true`, 255/255 tools, 6/6 prompts, protocol `2025-11-25`, catalog digest match, `binary_session` request OK | `verification/mcp-doctor.yaml` |
| `rea doctor` | node ✅ 24.22.3, host ✅ debian 12; engines ❌ (none installed — expected) | `verification/doctor.yaml` |
| `rea inspect-binary-hardening /bin/ls` | parsed ELF x86_64, PIE/NX/RELRO rows with byte offsets + basis | `verification/binary-hardening-ls.json` |
| `rea analyze-javascript-application ./demo-app` | 13-node `JavaScriptApplicationGraph`, 17 edges; recovered `main.js → sound.js → pan.js` and exported functions, no execution | `verification/js-analysis-demo-app.json` |
| `rea guided-workflows` | 6 workflows listed (investigate_feature, compare_application_versions, …) | — |

`./demo-app` is a tiny 3-module fixture I added for that last test — safe to delete.

## What works right now (no extra installs)

Static, offline inspection: JavaScript/Electron apps and ASARs, .NET assemblies, ELF/PE/Mach-O hardening, ELF notes/exports/initializers, Go and Rust build metadata, GPU code objects, GGUF/safetensors headers, IL2CPP metadata, Godot PCK, PE imports/certificates, LNK shortcuts, APK signatures, Flutter build identity, PyInstaller and Deno-compile binaries, HAR/SAZ captures, SQLite snapshots, Apple `.ips` crashes, plus `guidance` / `guided-workflows`.

## What needs a provider you supply

`rea doctor` reports these as `missing_analysis_engine` — REA never downloads them for you:

- **Native decompilation** (pseudocode, xrefs): Hopper, Ghidra (`GHIDRA_INSTALL_DIR`, ≥12.1), IDA (`REA_IDA_MCP_CONFIG`), or Kuna (`REA_KUNA_COMMAND`). Commercial licences are yours to obtain.
- **Android**: JADX headless MCP JAR + full JDK (`REA_JADX_MCP_JAR`), Apktool, `adb`.
- **Websites / browser capture**: a Chrome-family browser (not present in this image).
- **Firmware / packets / signals**: binwalk, unblob, TShark 4.x, sigrok-cli, WABT, pwntools.
- **RL environments** (`environment-build` → `agent-env run`): Docker + the agentenv framework.

Everything above is optional; the static tool set is fully usable without it.

## Sandbox caveats

- **1 GiB RAM cap.** REA's JavaScript analyzer defaults to a 1024 MiB worker heap, which can OOM here. Pass `--max-heap-mb 384` (as the smoke test does) for small/medium targets. A from-source build (`npm ci` + `npm run compile`, 4,250 `.ts` files) is not feasible in this container — hence the official prebuilt package.
- **`frida` (optional dependency)**: npm 11 blocked its install script (`allowScripts` policy), so live Frida instrumentation is unavailable. Enable deliberately with `npm install-scripts approve frida` if you want it.
- **Persistence**: `node_modules/`, `/opt/node24`, the apt-installed `procps`, and the `/usr/local/bin/rea` symlink are outside the saved workspace snapshot. After a restore, run:

  ```bash
  bash setup-rea.sh          # idempotent: runtime + procps + npm install + launcher (+ source clone)
  REA_SKIP_SOURCE=1 bash setup-rea.sh   # skip the 148 MB source clone
  ```

## Use REA from an MCP agent

The server speaks MCP over stdio (`rea --mcp`). Registration snippet — see `mcp-registration.json` for this workspace's absolute path:

```json
{
  "mcpServers": {
    "rea": {
      "command": "/absolute/path/to/bin/rea",
      "args": ["--mcp"],
      "env": { "REA_MCP_INPUT_SCHEMA_PROFILE": "compact" }
    }
  }
}
```

Or let REA write the registration (with backups) for a supported client — Claude Code, Codex, Cursor, Gemini CLI, Grok Build, …:

```bash
rea setup                                  # interactive: agents + workflow skill + optional Hopper
rea mcp add --agent claude-code --command "/absolute/path/to/bin/rea --mcp"
```

I did **not** run `rea setup`: it is interactive and there is no agent client configured in this container. Run it wherever your agent lives. Restart the agent afterwards.

## Updating

```bash
npm install rea-agents@latest     # local install in this workspace (then: bash setup-rea.sh to relink)
git -C rea pull --depth 1         # refresh the source clone
```

`rea update` / `rea --update` apply to **global** (`npm i -g` / `bun add -g`) installs, not this local one.

## Layout

```
package.json                 workspace project pinning rea-agents@6.9.0
node_modules/rea-agents/     installed CLI + MCP server (prebuilt dist)
bin/rea                      launcher (picks a supported Node, warns if ps is missing)
env.sh                       PATH helper
setup-rea.sh                 reproducible bootstrap / repair
mcp-registration.json        ready-to-paste MCP stdio registration
rea/                         upstream source @ edc9304 — docs/, bridge/, tests/, examples/
demo-app/                    3-module fixture for the JS-analysis smoke test
verification/                captured doctor / mcp-doctor / analysis output
uploads/                     your attached README
```

Licence: REA-authored code is MIT; third-party material keeps its own licences (`rea/THIRD_PARTY_NOTICES.md`). Use it only on software you own or are authorised to examine (`rea/DISCLAIMER.md`).
