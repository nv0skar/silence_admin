// SilenceEvolution
// Copyright (C) 2026 Oscar Alvarez Gonzalez

import { type Test } from "@admin/tests";

import { normalize_route, type EndpointByFile } from "@admin/endpoints";

export interface TestResult {
    route: string;
    status: number;
    /** Status saved with the test's last response, if any. */
    expected_status?: number | undefined;
    passed: boolean;
    ms: number;
    body: unknown;
    error?: string | undefined;
}

/**
 * Runs a saved test with its saved params, authenticated with the current test token. The test
 * passes when the response's status equals the saved one or, if there is none, when it's a 2xx.
 * NOTE: a token found in the response (e.g. a login test) becomes the test token, so the following tests
 * are executed authenticated. Tests marked as `anonymous` are executed without the test token.
 */
export const run_test = async (
    test: Test,
    endpoints: Array<EndpointByFile>,
    on_token?: (token: string) => unknown,
): Promise<TestResult> => {
    const endpoint = endpoints.find(
        (endpoint_by_file) =>
            endpoint_by_file.endpoint.id === test.target_endpoint_id,
    )?.endpoint;

    const expected_status = test["response"]?.["status"] as number | undefined;

    if (endpoint === undefined)
        return {
            route: "",
            status: 0,
            expected_status,
            passed: false,
            ms: 0,
            body: undefined,
            error: `The endpoint \`${test.target_endpoint_id}\` doesn't exist.`,
        };

    // Build the route.
    let route = normalize_route(endpoint.route, endpoint.version);

    for (const [name, value] of Object.entries(
        (test["route_params"] ?? {}) as Record<string, string>,
    ))
        route = route.replace(`{${name}}`, encodeURIComponent(value));

    const query = new URLSearchParams(
        (test["query_params"] ?? {}) as Record<string, string>,
    ).toString();

    if (query.length !== 0) route = route.concat("?", query);

    const started = performance.now();

    try {
        const res = await fetch(route, {
            method: endpoint.method,
            headers: {
                Authorization: test["anonymous"]
                    ? ""
                    : (localStorage.getItem("test_authorization") ?? ""),
            },
            body:
                endpoint.method.toLowerCase() === "get"
                    ? null
                    : JSON.stringify(test["body"] ?? {}),
            credentials: "omit",
        });

        const ms = performance.now() - started;

        const body = await res.json().catch((_) => undefined);

        if (typeof body?.["token"] === "string") {
            localStorage.setItem("test_authorization", body["token"]);
            await on_token?.(body["token"]);
        }

        if (res.status === 401) localStorage.removeItem("test_authorization");

        return {
            route,
            status: res.status,
            expected_status,
            passed:
                expected_status !== undefined
                    ? res.status === expected_status
                    : res.ok,
            ms,
            body,
            error: res.ok ? undefined : (body?.["error"] ?? res.statusText),
        };
    } catch (err) {
        return {
            route,
            status: 0,
            expected_status,
            passed: false,
            ms: performance.now() - started,
            body: undefined,
            error: (err as Error).message,
        };
    }
};
