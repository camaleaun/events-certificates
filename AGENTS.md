# Events Certificates

Before finishing any change, read `.agents/skills/evcert-change-checklist/SKILL.md`: the surfaces a change must reach (interface, abilities/REST/MCP, command palette, parity manifest, docs and site, screenshots, strings), the checks (`composer check`, `npx tsc --noEmit -p .`, `npm run test:js`) and how to commit, push and mirror.

- A design is block markup (HTML comments), never JSON. 0.71 is the first version: no backward compatibility, no migrations.
- Never edit the owner's own templates; use a scratch template and delete it.
