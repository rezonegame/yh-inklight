# yh-InkLight stable release checklist

The plugin is [listed in Obsidian Community plugins](https://obsidian.md/plugins?id=yh-inklight). Use that directory for public installs, updates and user acceptance. GitHub Releases hosts artifacts. Do not start a BRAT channel or publish test tags. Documentation-only changes do not need a version bump, tag or release.

## Before tagging

- [ ] Fast-forward local main to origin/main without rewriting history. Check for unrelated changes and existing tags.
- [ ] Keep the ID `yh-inklight` and name `yh-InkLight` stable. Review minimum app version, mobile support, disclosures, license and attribution.
- [ ] Update both READMEs, release notes, manifest.json, package.json, package-lock.json and versions.json together.
- [ ] Run `npm ci`, `npm run verify`, `npm run build` and `git diff --check`. Confirm the committed main.js matches the production build.
- [ ] Test the production files in an isolated vault before release. Record Markdown, PDF, EPUB, mobile and data safety checks, including anything not tested.
- [ ] Verify rollback in a copy of the upgraded vault. Check that the [directory preview](https://docs.obsidian.md/community-directory/manage-entry) completed without blockers for the same commit as main.
- [ ] Push only the annotated tag matching manifest.json (no v prefix). The tag runs one Ubuntu release job. The optional PR check is separate; a push to main does not need a second build or platform-specific installers.

## Publish and verify

- [ ] Confirm the release workflow succeeded. Verify a public, non-draft, non-prerelease GitHub Release with separate main.js, manifest.json and styles.css assets. Check their hashes against the release commit and verify the manifest ID and version.
- [ ] Keep the existing listing. If the update is not visible, check the developer dashboard and review status. Do not resubmit the plugin or switch distribution channels.
- [ ] Record store availability separately from publication. Verify the version installed through Community plugins, then wait for user acceptance before advancing the roadmap.
- [ ] Preserve old tags and assets. For regressions, stop rollout work and publish a verified patch with a new version. Never rewrite an existing release.
