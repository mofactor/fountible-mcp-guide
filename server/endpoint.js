/**
 * Endpoint resolution + wire helpers for the `fountible-mcp` stdio shim.
 *
 * Split out of cli.ts so it can be unit-tested: importing cli.ts runs its
 * top-level readline wiring and would hang a test process.
 */
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
export const NOT_RUNNING_HINT = "Fountible isn't running, or AI connectors are disabled (Fountible → Settings → AI).";
/**
 * Treat blank as absent. MCPB substitutes an unset `${user_config.KEY}` as an
 * EMPTY STRING, so a plain `!== undefined` check would see both overrides as
 * "provided", skip the discovery file, and fetch("") — every install would
 * report NOT_RUNNING_HINT forever against a Fountible that is running.
 */
export function nonEmpty(value) {
    return value !== undefined && value.trim().length > 0 ? value : undefined;
}
/** `--url <value>`; ignores a following flag so `--url --token x` reads as unset. */
export function flagValue(argv, name) {
    const index = argv.indexOf(name);
    const value = index >= 0 ? argv[index + 1] : undefined;
    return value !== undefined && !value.startsWith("--") ? value : undefined;
}
export function defaultDiscoveryFile() {
    return join(homedir(), ".fountible", "connector.json");
}
/**
 * First match wins: explicit overrides → the app's discovery file. A partial
 * override (url only, say) still consults the file for the other half.
 */
export function resolveEndpoint(overrides, discoveryFile, readFile = (path) => readFileSync(path, "utf8")) {
    const list = resolveEndpoints(overrides, discoveryFile, readFile);
    return "error" in list ? list : list[0];
}
/** The app publishes loopback listeners. Never probe another machine just
 * because its address appeared in the discovery file. */
function isLocalEndpoint(value) {
    try {
        const url = new URL(value);
        return (url.protocol === "http:" || url.protocol === "https:") &&
            ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
    }
    catch {
        return false;
    }
}
/**
 * Resolve the primary and alternate apps in discovery order. An explicit
 * address pins the target, and an explicit token belongs only to that target.
 */
export function resolveEndpoints(overrides, discoveryFile, readFile = (path) => readFileSync(path, "utf8")) {
    const url = nonEmpty(overrides.url);
    const token = nonEmpty(overrides.token);
    if (url !== undefined && token !== undefined)
        return [{ url, token }];
    try {
        const parsed = JSON.parse(readFile(discoveryFile));
        if (typeof parsed.url === "string" && typeof parsed.token === "string" && isLocalEndpoint(parsed.url)) {
            const primary = { url: url ?? parsed.url, token: token ?? parsed.token };
            if (url !== undefined || token !== undefined)
                return [primary];
            const endpoints = [primary];
            const seen = new Set([primary.url]);
            if (Array.isArray(parsed.instances)) {
                for (const item of parsed.instances) {
                    if (item === null || typeof item !== "object")
                        continue;
                    const entry = item;
                    if (typeof entry.url !== "string" || typeof entry.token !== "string")
                        continue;
                    if (seen.has(entry.url) || !isLocalEndpoint(entry.url))
                        continue;
                    seen.add(entry.url);
                    endpoints.push({ url: entry.url, token: entry.token });
                }
            }
            return endpoints;
        }
        return { error: `${discoveryFile} is malformed. ${NOT_RUNNING_HINT}` };
    }
    catch {
        return { error: NOT_RUNNING_HINT };
    }
}
const FILE_PROBE = JSON.stringify({
    jsonrpc: "2.0", id: 0, method: "tools/call", params: { name: "list_open_files", arguments: {} },
});
/** list_open_files returns plain text for an empty app, JSON for its tabs.
 * Prefer a callable file, then a cold tab (the app can explain how to load it). */
function filePriority(body, key) {
    try {
        const result = JSON.parse(body).result;
        const text = result?.content?.[0]?.text;
        if (result?.isError || typeof text !== "string")
            return -1;
        // The empty-state wording is for people and can change independently.
        if (!text.trimStart().startsWith("{"))
            return 0;
        const { files } = JSON.parse(text);
        if (!Array.isArray(files))
            return -1;
        let priority = 0;
        for (const file of files) {
            if (typeof file?.file_key !== "string" || (key && file.file_key !== key))
                continue;
            if (file.loaded === true)
                return 2;
            priority = 1;
        }
        return priority;
    }
    catch {
        return -1;
    }
}
/** A live app can be empty. When several are advertised, ask only about
 * open files before choosing where to send the request, including tools/list.
 * Never replay an edit if its response is lost. */
export async function forwardRequest(endpoints, line, message, send = fetch) {
    async function post(endpoint, body, signal) {
        try {
            const response = await send(endpoint.url, {
                method: "POST",
                headers: {
                    "content-type": "application/json",
                    accept: "application/json, text/event-stream",
                    authorization: `Bearer ${endpoint.token}`,
                },
                body,
                signal,
                redirect: "error",
            });
            const raw = await response.text();
            const sse = response.headers.get("content-type")?.includes("text/event-stream");
            return { status: response.status, ok: response.ok, body: sse ? extractSseJson(raw) ?? "" : raw.trim() };
        }
        catch {
            return null;
        }
    }
    if (endpoints.length === 1)
        return post(endpoints[0], line);
    const req = message;
    const tool = req?.method === "tools/call" ? req.params : undefined;
    const listing = tool?.name === "list_open_files";
    const key = tool?.arguments?.file_key;
    let best;
    let error = null;
    for (const endpoint of endpoints) {
        const reply = await post(endpoint, listing ? line : FILE_PROBE, AbortSignal.timeout(1_500));
        if (!reply)
            continue;
        if (!reply.ok) {
            error ??= reply;
            continue;
        }
        const priority = filePriority(reply.body, typeof key === "string" ? key : undefined);
        if (priority < 0 || (best && priority <= best.priority))
            continue;
        best = { endpoint, reply, priority };
        if (priority === 2)
            break;
    }
    if (!best)
        return error;
    return listing ? best.reply : post(best.endpoint, line);
}
/** Lightweight reads only. Even a still screenshot can allocate a large canvas. */
const PARALLEL_READ_TOOLS = new Set([
    "list_open_files",
    "read_canvas_outline",
    "read_node",
    "read_selection",
    "list_components",
    "list_library_assets",
    "list_variables_and_fonts",
    "get_build",
    "read_build_project",
    "get_build_services",
    "get_build_publishing",
    "review_build_changes",
    "search_icons",
    "search_stock_images",
    "read_guide",
]);
/** True when a single JSON-RPC request is strictly read-only and may run in
 *  parallel with adjacent reads without racing canvas or project writes. */
export function isParallelReadMessage(message) {
    if (message === null || typeof message !== "object" || Array.isArray(message))
        return false;
    const req = message;
    if (req.method === "tools/list")
        return true;
    if (req.method !== "tools/call")
        return false;
    const params = req.params;
    return typeof params?.name === "string" && PARALLEL_READ_TOOLS.has(params.name);
}
/**
 * Fair readers-writer queue: consecutive read-only requests run concurrently
 * (up to `maxParallelReads`), while any non-read waits for in-flight reads and
 * executes exclusively so writes and subsequent reads keep strict arrival order.
 */
export function createRwQueue(maxParallelReads = 6) {
    const pending = [];
    let activeReads = 0;
    let writing = false;
    const drainWaiters = [];
    const checkIdle = () => {
        if (!writing && activeReads === 0 && pending.length === 0) {
            for (const resolve of drainWaiters.splice(0))
                resolve();
        }
    };
    const pump = () => {
        while (!writing && pending.length > 0) {
            const head = pending[0];
            if (head.readOnly) {
                if (activeReads >= maxParallelReads)
                    break;
                pending.shift();
                activeReads += 1;
                void head
                    .task()
                    .catch(() => undefined)
                    .finally(() => {
                    activeReads -= 1;
                    head.resolve();
                    pump();
                    checkIdle();
                });
            }
            else {
                if (activeReads > 0)
                    break;
                pending.shift();
                writing = true;
                void head
                    .task()
                    .catch(() => undefined)
                    .finally(() => {
                    writing = false;
                    head.resolve();
                    pump();
                    checkIdle();
                });
                break;
            }
        }
        checkIdle();
    };
    return {
        enqueue(readOnly, task) {
            return new Promise((resolve) => {
                pending.push({ readOnly, task, resolve });
                pump();
            });
        },
        drain() {
            if (!writing && activeReads === 0 && pending.length === 0)
                return Promise.resolve();
            return new Promise((resolve) => {
                drainWaiters.push(resolve);
            });
        },
    };
}
/** Every id in a request or batch, so an error can be answered per-id. */
export function idsOf(message) {
    const single = (value) => {
        if (value === null || typeof value !== "object")
            return null;
        const id = value.id;
        return typeof id === "string" || typeof id === "number" ? id : null;
    };
    if (Array.isArray(message)) {
        return message.map(single).filter((id) => id !== null);
    }
    const id = single(message);
    return id === null ? [] : [id];
}
/** The endpoint answers JSON in stateless mode; tolerate an SSE body anyway. */
export function extractSseJson(body) {
    const events = body
        .split("\n")
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).trim())
        .filter((line) => line.length > 0);
    return events.length > 0 ? (events.at(-1) ?? null) : null;
}
