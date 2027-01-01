/**
 * Packs the production build into deliverable/soap-racer-<stamp>/ — a
 * self-contained static site to copy onto the VPS. Run via: pnpm deliver
 */
import { execFileSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  readFileSync,
  mkdirSync,
  writeFileSync,
  readdirSync,
  statSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const distDir = join(repoRoot, "apps", "game", "dist");

const { version } = JSON.parse(
  readFileSync(join(repoRoot, "package.json"), "utf8"),
);
const git = (...args) =>
  execFileSync("git", args, { cwd: repoRoot, encoding: "utf8" }).trim();
const repository = existsSync(join(repoRoot, ".git"));
const commit = repository ? git("rev-parse", "--short", "HEAD") : "archive";
const dirty = repository && git("status", "--porcelain") ? "-dirty" : "";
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

Version v${version} (${commit}${dirty}), built on ${new Date().toISOString()}.

This folder contains the game as a static site with relative asset URLs.
No Node, pnpm, or build tools are needed on the server, and it works from
any mount path (a dedicated port, or a subpath like /soap/ behind an
existing reverse proxy).

## Local play

For offline desktop play, open the separate \`deliverable/Soap Racer.html\`
file produced by \`pnpm deliver\`. It includes the arcade circuits,
audio and fonts. Progress is saved per browser and origin.

Press Space to start, steer with A and D, brake with Space, and use Shift
to spend a boost. Open How to Play for mouse and touch controls and more.

## One-shot setup (Debian/Ubuntu VPS with nginx, reached over Tailscale)

1. Copy this folder from the development machine to the VPS.

       scp -r ${name} <user>@<vps-tailscale-name>:~/

2. Run the setup script on the VPS.

       cd ~/${name}
       sudo ./setup-vps.sh
       # if port 7700 is taken:  PORT=7701 sudo ./setup-vps.sh

3. In a browser on the tailnet, on a desktop or an iPhone, open \`http://<vps-tailscale-name>:7700/\`.
   Add \`?debug=1\` for the FPS overlay.

The script installs nginx if needed, copies the site to
/var/www/soap-racer, and adds an nginx site on its own port that answers
loopback and tailnet source addresses.
Your existing port-80 nginx config is not touched. Re-running the script
with a newer deliverable updates the site in place.

## Using an existing nginx server at /soap/

The script also writes /etc/nginx/snippets/soap-racer.conf. To serve the
game through your existing port-80 server block instead of (or as well
as) the dedicated port, include this snippet in that server block.

    include snippets/soap-racer.conf;

then \`sudo nginx -t && sudo systemctl reload nginx\` and open
\`http://<vps-tailscale-name>/soap/\`.

## Updating to a new build

Run \`pnpm deliver\` on the development machine and repeat steps 1–2 with the new
folder. Old deliverable folders on the VPS can be deleted.

## Manual setup (any OS / no script)

Serve this folder with a static file server that recognizes JavaScript,
WebP and WOFF2. Enable compression for the scripts and styles.

## Removing

    sudo rm /etc/nginx/sites-enabled/soap-racer /etc/nginx/sites-available/soap-racer
    sudo rm -f /etc/nginx/snippets/soap-racer.conf
    sudo rm -rf /var/www/soap-racer
    sudo systemctl reload nginx

## Security

Keep this behind Tailscale during development. The dedicated-port site allows
loopback and tailnet source addresses. If you use the /soap/ snippet instead,
that inherits whatever exposure your port-80 server block has — keep
that tailnet-only too.
`,
);

console.log(`deliverable ready: deliverable/${name}`);
console.log(`size: ${(totalBytes(outDir) / 1024 / 1024).toFixed(1)} MB`);
