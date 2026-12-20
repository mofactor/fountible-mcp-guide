#!/usr/bin/env node
/**
 * fountible-mcp — stdio ⇄ HTTP shim for Fountible's AI connectors.
 *
 * MCP clients that only speak stdio (Claude Desktop's `command` servers, the
 * .mcpb desktop extension, …) launch this binary; it forwards each
 * newline-delimited JSON-RPC message to the Fountible app's local
 * Streamable-HTTP MCP endpoint and writes the JSON response back to stdout.
 * Stateless pass-through: the endpoint answers every request independently,
 * and no server→client requests exist.
 *
 * Endpoint resolution, first match wins (see endpoint.ts):
 *   1. --url <url> --token <token> flags
 *   2. FOUNTIBLE_MCP_URL / FOUNTIBLE_MCP_TOKEN env
 *   3. ~/.fountible/connector.json — written by the Fountible app while AI
 *      connectors are enabled (Settings → AI). Re-read per request, so a shim
 *      launched before the app starts working the moment Fountible is up, and
 *      regenerating the token in Settings never breaks this client.
 *
 * Zero runtime dependencies (Node ≥ 18: global fetch).
 */
import { createInterface } from "node:readline";
import { createRwQueue, defaultDiscoveryFile, flagValue, forwardRequest, idsOf, isParallelReadMessage, NOT_RUNNING_HINT, resolveEndpoints, } from "./endpoint.js";
const overrides = {
    url: flagValue(process.argv, "--url") ?? process.env.FOUNTIBLE_MCP_URL,
    token: flagValue(process.argv, "--token") ?? process.env.FOUNTIBLE_MCP_TOKEN,
};
const discoveryFile = defaultDiscoveryFile();
function writeOut(text) {
    process.stdout.write(`${text}\n`);
}
function writeError(ids, message) {
    for (const id of ids) {
        writeOut(JSON.stringify({
            jsonrpc: "2.0",
            id,
            error: { code: -32000, message },
        }));
    }
}
let warnedOnce = false;
function warn(message) {
    if (warnedOnce)
        return;
    warnedOnce = true;
    process.stderr.write(`[fountible-mcp] ${message}\n`);
}
async function forward(line, parsed) {
    const ids = idsOf(parsed);
    const endpoints = resolveEndpoints(overrides, discoveryFile);
    if ("error" in endpoints) {
        warn(endpoints.error);
        writeError(ids, endpoints.error);
        return;
    }
    const response = await forwardRequest(endpoints, line, parsed);
    if (response === null) {
        warn(NOT_RUNNING_HINT);
        writeError(ids, NOT_RUNNING_HINT);
        return;
    }
    if (response.status === 202 || response.status === 204)
        return; // notification ack
    if (!response.ok) {
        const message = response.status === 401
            ? "Fountible rejected the connector token — copy a fresh setup snippet from Settings → AI."
            : `Fountible's connector endpoint answered ${response.status}. ${NOT_RUNNING_HINT}`;
        warn(message);
        writeError(ids, message);
        return;
    }
    if (response.body)
        writeOut(response.body);
}
// Run consecutive read-only requests in parallel while strictly serializing
// mutations and read-after-write boundaries.
const queue = createRwQueue();
const rl = createInterface({ input: process.stdin, terminal: false });
rl.on("line", (line) => {
    const trimmed = line.trim();
    if (trimmed.length === 0)
        return;
    let parsed;
    try {
        parsed = JSON.parse(trimmed);
    }
    catch {
        return; // Not JSON-RPC; nothing useful to answer.
    }
    void queue.enqueue(isParallelReadMessage(parsed), () => forward(trimmed, parsed));
});
rl.on("close", () => {
    void queue.drain().finally(() => process.exit(0));
});
