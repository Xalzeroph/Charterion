# Build and release

Pull requests that change code run one Ubuntu build. Documentation-only changes do not start CI. The same workflow can be run manually.

Use corepack pnpm run build locally to compile both runtimes. Tests and TypeScript checks are available on demand with corepack pnpm test and corepack pnpm run typecheck; neither runs during installation or release packaging.

Pushing a version tag starts a single Windows build and publishes the extension and Windows runtime archives to GitHub Releases. SHA-256 files accompany the downloads. Dependabot groups routine dependency updates.
