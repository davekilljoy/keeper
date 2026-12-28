# Keeper

Keeper is a local collection manager with a browser interface and its own Model Context Protocol (MCP) server. An agent can model a collection, preview how it will look, and save it to SQLite. The browser and MCP use the same definitions to validate records and calculate summaries.

**Local release candidate 0.4.0 RC 2** · [Collection design and migrations](DOMAINS.md) · [Examples](examples/) · [MIT license](LICENSE) · [Third-party notices](NOTICES.md)

A new library contains zero collections. Every collection is a versioned definition in your database. Create one with a local MCP agent or install an optional JSON example.

## First launch

1. Install [Node.js 24 LTS](https://nodejs.org/en/download) or a newer supported release. Clone this repository or extract the source archive to a writable local drive.
2. Open a terminal in the extracted folder and run `node local.mjs`. The browser app uses only Node built-ins. Some versions print an experimental SQLite warning.
3. Open [Keeper](http://127.0.0.1:5188) after the terminal displays the address. Leave it running. Stop with Ctrl+C.
4. In a second terminal in this folder run `npm ci --omit=dev --ignore-scripts`, then `node install.mjs examples/board_games.json` to try an example. Reload the browser and add a game. The installer uses the same local MCP calls as your agent. It only creates new definitions.

Keeper creates `.keeper-library/keeper.sqlite` in your OS home folder. Keep the directory private and outside cloud sync. This release expects a new library or a complete portable registry. Do not open a 0.3 or older database directly. Keep a verified backup and materialize its legacy definitions before switching versions. Set KEEPER_HOME to an absolute directory to change libraries. Set KEEPER_PORT to change the port. In PowerShell run `$env:KEEPER_PORT='5190'` before starting and before generating a client config. On macOS or Linux use `export KEEPER_PORT=5190`.

## Connect an agent

By default an agent must fill or explain each research field, suggested field and supported image before it can save. The collection schema can exempt individual fields or artwork, or disable this check. Keeper saves explanations with the item and clears them when the missing data arrives. See [enrichment on agent writes](DOMAINS.md#enrichment-on-agent-writes).

Run `npm ci --omit=dev --ignore-scripts` once from this folder. Start the app as above. Keep the agent client on the same computer. No hosted account, model key, network proxy or separate HTTP MCP listener is required by Keeper.

- `node local.mjs config` prints a standard stdio MCP configuration with absolute paths and read and preview access.
- `node local.mjs config --collection board_games --write` prints a configuration for an agent that can also save game records and plays. Use it with clients accepting an mcpServers object. To enable all collections omit the collection flag.
- Available example IDs are coffee, scotch, commander, board_games, movies and runs. The collection flag limits tool discovery, search, history and the drafts this connection can save. Use the same connection for prepare and commit. Drafts expire after 15 minutes or a server restart.
- To configure Codex or Hermes at the default port, substitute the absolute paths printed by the config command below. Choose a new server name if needed.

```sh
codex mcp add keeper-games -- "/absolute/path/to/node" "/absolute/path/to/mcp/stdio.mjs" --collection board_games --write
hermes mcp add keeper-games --command "/absolute/path/to/node" --args "/absolute/path/to/mcp/stdio.mjs" --collection board_games --write
```

For a different port, pass the generated KEEPER_LOCAL_URL in the client's server environment. Enable the tools in your client and open a fresh session. Remove --write to keep changes at the preview stage.

Try “I got a game. Use Keeper to tell me what you need before saving anything.” Then give the exact title or a photo. The agent should inspect the domain, check for matches, research the edition, separate personal details from public facts and offer a preview. For a requested save, it commits the draft and reads it back. The agent needs its own research access. See [the domain guide](DOMAINS.md).

## Create a collection

Try “Design a plant collection. I want to track plants by room and log watering. Show me a sample before saving.” An unscoped agent can use keeper__design_domain to propose a schema and a local preview. The preview includes a working sample, relationships and a copyable definition. Ask the agent to revise it or save the empty collection. Refresh the app and reconnect clients that cache tools. To revise an existing collection, ask the agent to inspect its definition with keeper__migrate_domain, show the effects of the proposed change, then commit the reviewed draft. A previous version can be restored as a new version without discarding subsequent records. Every collection uses this workflow, including installed examples.

Select the number beside a collection title for a full overview of the matching records. Review shared distributions, averages and profiles, or choose favourites or highly rated items. Use Explore the numbers for other groupings, measures and activity history. Agents use keeper__overview for the same calculations. See [the contract](DOMAINS.md) for summary rules, migrations and recovery.

## Previous extension-only libraries

For an existing 0.3 library with unchanged version 2 extension records, keep a verified offline copy and rehearse on a second copy. Use a fresh independent Keeper to publish the matching complete templates through MCP. Inspect each result with keeper__migrate_domain and put the returned definitions in a private JSON document with one exports array. Use only exact matches for the old IDs, fields, labels and scales. `node legacy.mjs DIRECTORY EXPORTS.json` starts a temporary service for the copy. No declarations are rewritten on inspection. Preview keeper__migrate_domain with baseVersion 2 and each exported definition. Require zero changed records, then commit and verify each domain. The conversion archives the original version rows and restores the omitted schemas to the historical versions. Restart normally without legacy.mjs. For other historical shapes, first reconcile any extensions in a separate copy. Never install a template over existing records.

## Backup and recovery

Use a fresh filename and a new recovery directory. The database can remain open during backup. Choose a local filesystem supporting hard links.

```sh
node local.mjs backup saved.sqlite
node local.mjs verify saved.sqlite
node local.mjs restore saved.sqlite recovered
```

These commands check database integrity, schema and record identities and report item, event and image counts. Existing backup files and recovery folders are refused. Stop Keeper, set KEEPER_HOME to the absolute path of recovered and start again. Check a familiar item, a relationship and a photo before retiring an old copy. Only restore your own trusted backups.

The snapshot includes records, links, history, artwork, image credits, archived fields, domain versions and imported originals. A schema change that rewrites records also makes a pre-change snapshot in domain-backups. These private files are separate from the current database and consume disk space. It excludes drafts, temporary data/artwork-inbox files and the optional cards cache. Store backups privately on another device. Keeper does not encrypt database files or backups.

For an upgrade, back up and verify first. Extract into a new folder, reinstall MCP dependencies if needed, start with the same KEEPER_HOME and update client paths. Retain the old folder and snapshot for rollback.

## Boundaries

This build assumes one trusted OS account. Anyone able to reach the local HTTP service can use the library. There is no login, per-user isolation or remote access control. Keep the server on loopback. Do not expose it to a LAN or the internet. MCP flags constrain tool calls only. An agent with terminal, file or direct HTTP access may have wider powers. Records, covers and notes may enter your agent provider's context. Review its privacy settings.

Only add content you have permission to use. No personal records, third-party card images, symbol artwork, movie catalogues or sync services are bundled. Commander lists work with the text fallback. Agents can create additional domains using the supported field and presentation types. New UI primitives still require development.

## Verify the installation

Developers can run `npm ci --ignore-scripts`, `npm test`, `npx playwright install chromium` and `npm run smoke`. Tests use temporary databases. The browser smoke test creates an item and activity in each domain, searches, edits and exercises archive and restore. See [notices](NOTICES.md) before redistribution.

## UI dependency

Keeper bundles the JavaScript and CSS from [Ply UI v0.3.5](https://github.com/davekilljoy/plyui/releases/tag/v0.3.5). These files work offline. To upgrade, copy the two release assets into public/vendor, check the license notices, update the version and SHA-256 values in ply.test.mjs, then run the tests and browser checks above.
