/**
 * Packs the production build into deliverable/soap-racer-<stamp>/ — a
 * self-contained static site to copy onto the VPS. Run via: pnpm deliver
 */
import { execSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  writeFileSync,
  readdirSync,
  statSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const distDir = join(repoRoot, "apps", "game", "dist");

const git = (cmd) =>
  execSync(`git ${cmd}`, { cwd: repoRoot }).toString().trim();
const commit = git("rev-parse --short HEAD");
const dirty = git("status --porcelain") === "" ? "" : "-dirty";
const stamp = new Date()
  .toISOString()
  .replace(/[-:]/g, "")
  .replace("T", "-")
  .slice(0, 13);
const name = `soap-racer-${stamp}-${commit}${dirty}`;
const outDir = join(repoRoot, "deliverable", name);

mkdirSync(outDir, { recursive: true });
cpSync(distDir, outDir, { recursive: true });
cpSync(join(repoRoot, "scripts", "vps-setup.sh"), join(outDir, "setup-vps.sh"));

const totalBytes = (dir) =>
  readdirSync(dir, { withFileTypes: true }).reduce((sum, entry) => {
    const path = join(dir, entry.name);
    return sum + (entry.isDirectory() ? totalBytes(path) : statSync(path).size);
  }, 0);

writeFileSync(
  join(outDir, "README.md"),
  `# Soap Racer — VPS deployment

Built from commit ${commit}${dirty} on ${new Date().toISOString()}.

This folder is the complete game: a static site with relative asset URLs.
No Node, pnpm, or build tools are needed on the server, and it works from
any mount path (a dedicated port, or a subpath like /soap/ behind an
existing reverse proxy).

## One-shot setup (Debian/Ubuntu VPS with nginx, reached over Tailscale)

1. Copy this folder to the VPS (from your dev machine):

       scp -r ${name} <user>@<vps-tailscale-name>:~/

2. On the VPS, run the setup script:

       cd ~/${name}
       sudo ./setup-vps.sh
       # if port 7700 is taken:  PORT=7701 sudo ./setup-vps.sh

3. On your iPhone (on the tailnet), open the printed URL:
   \`http://<vps-tailscale-name>:7700/\` in Safari, landscape.
   Add \`?debug=1\` for the FPS overlay.

The script installs nginx if needed, copies the site to
/var/www/soap-racer, and adds an nginx site on its own port that answers
only tailnet source addresses (100.64.0.0/10; everything else gets 403).
Your existing port-80 nginx config is not touched. Re-running the script
with a newer deliverable updates the site in place.

## Alternative: behind your existing port-80 nginx at /soap/

The script also writes /etc/nginx/snippets/soap-racer.conf. To serve the
game through your existing port-80 server block instead of (or as well
as) the dedicated port, add one line inside that server { } block:

    include snippets/soap-racer.conf;

then \`sudo nginx -t && sudo systemctl reload nginx\` and open
\`http://<vps-tailscale-name>/soap/\`.

## Updating to a new build

On the dev machine: \`pnpm deliver\`, then repeat steps 1-2 with the new
folder. Old deliverable folders on the VPS can be deleted.

## Manual setup (any OS / no script)

Copy this folder anywhere and serve it with any static file server (for
a quick test: \`python3 -m http.server 7700\` in this folder). If using
nginx manually, make sure \`application/wasm\` is in mime.types (nginx
>= 1.21 has it) and enable gzip — the main bundle is ~300 KB gzipped.

## Removing

    sudo rm /etc/nginx/sites-enabled/soap-racer /etc/nginx/sites-available/soap-racer
    sudo rm -f /etc/nginx/snippets/soap-racer.conf
    sudo rm -rf /var/www/soap-racer
    sudo systemctl reload nginx

## Security

Per the project's security policy: keep this behind Tailscale during
development; do not expose it publicly. The dedicated-port site allows
only tailnet source addresses. If you use the /soap/ snippet instead,
that inherits whatever exposure your port-80 server block has — keep
that tailnet-only too.
`,
);

console.log(`deliverable ready: deliverable/${name}`);
console.log(`size: ${(totalBytes(outDir) / 1024 / 1024).toFixed(1)} MB`);
