# Skill sources

The skills in this folder are vendored from public Vercel Labs repositories and are
used as design and deployment guidance. They are not part of the site build.

| Folder | Source |
| --- | --- |
| `web-design-guidelines/` | https://github.com/vercel-labs/agent-skills/tree/main/skills/web-design-guidelines (agent-skills@18e8440f8e9eebe072fe1617bf19af957e942a97); rules snapshot from https://github.com/vercel-labs/web-interface-guidelines |
| `writing-guidelines/` | https://github.com/vercel-labs/agent-skills/tree/main/skills/writing-guidelines (agent-skills@18e8440f8e9eebe072fe1617bf19af957e942a97); rules fetched from https://github.com/vercel-labs/writing-guidelines |
| `deploy-to-vercel/` | https://github.com/vercel-labs/agent-skills/tree/main/skills/deploy-to-vercel (agent-skills@18e8440f8e9eebe072fe1617bf19af957e942a97) |

The CLI that installs these into a project is https://github.com/vercel-labs/skills.

Refresh with:

```bash
npx skills add vercel-labs/agent-skills --skill web-design-guidelines -a claude-code
```
