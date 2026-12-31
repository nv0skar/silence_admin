// SilenceEvolution
// Copyright (C) 2026 Oscar Alvarez Gonzalez

import AppCx from "@admin/AppCx";
import { type ComposedTest } from "@admin/tests";
import { run_test, type TestResult } from "@admin/tests/run";

import AlertBox, { type AlertStruct } from "@admin/components/AlertContainer";
import View from "@admin/components/View";
import { confirm_btn } from "@admin/components/ConfirmButton";

import {
    children,
    createEffect,
    createSignal,
    For,
    Match,
    on,
    Show,
    Switch,
    useContext,
} from "solid-js";

import { createStore } from "solid-js/store";

import { A, type RouteSectionProps } from "@solidjs/router";

type StepState = "pending" | "running" | "skipped" | TestResult;

export default (props: RouteSectionProps) => {
    const app_cx = useContext(AppCx)!;

    const [composed_tests, { refetch }] = app_cx.get_resource("composed_tests");
    const [tests] = app_cx.get_resource("tests");
    const [endpoints] = app_cx.get_resource("endpoints");
    const [_, { refetch: set_tests_session }] =
        app_cx.get_resource("tests_session");

    const [get_alert, set_alert] = createSignal<AlertStruct | undefined>(
        undefined,
    );

    // Steps' state of each composed test, by name.
    const [results, set_results] = createStore<
        Record<string, Array<StepState>>
    >({});

    const resolved_children = children(() => props.children);

    createEffect(
        on(resolved_children, (resolved_children) => {
            document.body.style.overflow =
                resolved_children !== undefined ? "hidden" : "";
        }),
    );

    createEffect(() =>
        set_alert({
            value: "Help: composed tests run their tests in a row, stopping at the first failing test.",
        }),
    );

    // Runs the composed test's steps in order, stopping at the first failing step.
    const run = async (composed_test: ComposedTest) => {
        set_results(
            composed_test.name,
            composed_test.steps.map((_) => "pending" as StepState),
        );

        for (const [ix, step] of composed_test.steps.entries()) {
            set_results(composed_test.name, ix, "running");

            const test = tests()?.find(
                (test_by_file) => test_by_file.test.name === step,
            )?.test;

            const result: TestResult =
                test !== undefined
                    ? await run_test(test, endpoints() ?? [], (token) =>
                          set_tests_session({ token }),
                      )
                    : {
                          route: "",
                          status: 0,
                          passed: false,
                          ms: 0,
                          body: undefined,
                          error: `The test \`${step}\` doesn't exist.`,
                      };

            set_results(composed_test.name, ix, result);

            if (!result.passed) {
                for (let next = ix + 1; next < composed_test.steps.length; next++)
                    set_results(composed_test.name, next, "skipped");

                break;
            }
        }
    };

    const delete_composed_test = async (name: string) => {
        const res = await fetch(
            `/api/internal/admin/tests/composed/${encodeURIComponent(name)}`,
            { method: "delete" },
        );

        if (res.ok) {
            set_alert({ value: `Composed test ${name} deleted.` });
            refetch();
        } else {
            const body = await res.json().catch((_) => ({}));

            set_alert({
                value: body["error"] ?? "Unknown error.",
                is_error: true,
            });
        }
    };

    // Summary of the composed test's last run.
    const summary = (name: string) => {
        const steps = results[name];

        if (steps === undefined || steps.includes("running")) return undefined;

        const passed = steps.filter(
            (step) => typeof step === "object" && step.passed,
        ).length;

        return { passed, total: steps.length };
    };

    return (
        <>
            <Switch>
                <Match when={composed_tests.loading}>
                    <div class="flex w-full my-8 justify-center">
                        <span class="loading loading-spinner loading-xl"></span>
                    </div>
                </Match>

                <Match when={resolved_children() !== undefined}>
                    <View parent_path="/composed">{props.children}</View>
                </Match>

                <Match when={resolved_children() === undefined}>
                    <div class="flex flex-col gap-3 pb-3 items-center w-full">
                        <div class="flex not-md:flex-col not-md:gap-3 items-center w-full">
                            <h1 class="text-4xl font-bold">Composed tests</h1>
                            <div class="flex gap-2 self-end text-right ml-auto items-center *:rounded-lg">
                                <button
                                    class="btn text-sm"
                                    onClick={refetch}
                                >
                                    <span class="material-symbols-outlined">
                                        refresh
                                    </span>
                                </button>
                                <A class="btn text-sm" href="/composed/new">
                                    <span class="material-symbols-outlined md:hidden!">
                                        add
                                    </span>
                                    <span class="not-md:hidden">
                                        Create new composed test
                                    </span>
                                </A>
                            </div>
                        </div>

                        <AlertBox
                            alert_signals={[get_alert, set_alert]}
                            hide_timeout={
                                !get_alert()?.is_error ? 5000 : undefined
                            }
                        ></AlertBox>
                    </div>

                    <div class="flex flex-col gap-2 text-sm transition-all transition-discrete duration-300 starting:opacity-0 starting:scale-95">
                        <For
                            each={composed_tests()}
                            fallback={
                                <p class="my-8 text-center text-sm font-light">
                                    There are no composed tests yet.
                                </p>
                            }
                        >
                            {(composed_test_by_file) => (
                                <div class="flex flex-col gap-2 p-3 rounded-xl bg-base-200 border-[0.5px] border-base-300">
                                    <div class="flex items-center gap-2">
                                        <span class="font-bold">
                                            {
                                                composed_test_by_file
                                                    .composed_test.name
                                            }
                                        </span>
                                        <span class="font-mono text-xs opacity-60">
                                            {composed_test_by_file.path ?? "—"}
                                        </span>
                                        <Show
                                            when={summary(
                                                composed_test_by_file
                                                    .composed_test.name,
                                            )}
                                        >
                                            {(summary) => (
                                                <span
                                                    class="badge badge-sm"
                                                    classList={{
                                                        "badge-success":
                                                            summary().passed ===
                                                            summary().total,
                                                        "badge-error":
                                                            summary().passed !==
                                                            summary().total,
                                                    }}
                                                >
                                                    {summary().passed}/
                                                    {summary().total} passed
                                                </span>
                                            )}
                                        </Show>
                                        <div class="flex gap-1 ml-auto *:btn *:btn-sm *:rounded-lg">
                                            <button
                                                class="btn-primary"
                                                onClick={() =>
                                                    run(
                                                        composed_test_by_file.composed_test,
                                                    )
                                                }
                                            >
                                                <span class="material-symbols-outlined">
                                                    play_arrow
                                                </span>
                                            </button>
                                            <A
                                                href={`/composed/${encodeURIComponent(composed_test_by_file.composed_test.name)}`}
                                            >
                                                <span class="material-symbols-outlined">
                                                    edit
                                                </span>
                                            </A>
                                            <button
                                                class="btn-error"
                                                onClick={confirm_btn(() =>
                                                    delete_composed_test(
                                                        composed_test_by_file
                                                            .composed_test.name,
                                                    ),
                                                )}
                                            >
                                                Delete
                                            </button>
                                        </div>
                                    </div>

                                    <Show
                                        when={
                                            composed_test_by_file.composed_test
                                                .description
                                        }
                                    >
                                        <p class="font-light">
                                            {
                                                composed_test_by_file
                                                    .composed_test.description
                                            }
                                        </p>
                                    </Show>

                                    <ol class="flex flex-col gap-1 font-mono text-xs">
                                        <For
                                            each={
                                                composed_test_by_file
                                                    .composed_test.steps
                                            }
                                        >
                                            {(step, ix) => {
                                                const state = () =>
                                                    results[
                                                        composed_test_by_file
                                                            .composed_test.name
                                                    ]?.[ix()] ?? "pending";

                                                const result = () => {
                                                    const _state = state();
                                                    return typeof _state ===
                                                        "object"
                                                        ? _state
                                                        : undefined;
                                                };

                                                return (
                                                    <li class="flex gap-2 items-center px-2 py-1 rounded-lg bg-base-300/50">
                                                        <span class="opacity-60 w-6 text-right">
                                                            {ix() + 1}
                                                        </span>
                                                        <Switch>
                                                            <Match
                                                                when={
                                                                    state() ===
                                                                    "running"
                                                                }
                                                            >
                                                                <span class="loading loading-spinner loading-xs"></span>
                                                            </Match>
                                                            <Match
                                                                when={result()}
                                                            >
                                                                {(result) => (
                                                                    <span
                                                                        class="material-symbols-outlined text-base!"
                                                                        classList={{
                                                                            "text-success":
                                                                                result()
                                                                                    .passed,
                                                                            "text-error":
                                                                                !result()
                                                                                    .passed,
                                                                        }}
                                                                    >
                                                                        {result()
                                                                            .passed
                                                                            ? "check_circle"
                                                                            : "cancel"}
                                                                    </span>
                                                                )}
                                                            </Match>
                                                            <Match
                                                                when={
                                                                    state() ===
                                                                    "skipped"
                                                                }
                                                            >
                                                                <span class="material-symbols-outlined text-base! opacity-40">
                                                                    block
                                                                </span>
                                                            </Match>
                                                            <Match when={true}>
                                                                <span class="material-symbols-outlined text-base! opacity-40">
                                                                    radio_button_unchecked
                                                                </span>
                                                            </Match>
                                                        </Switch>
                                                        <span class="font-bold">
                                                            {step}
                                                        </span>
                                                        <Show when={result()}>
                                                            {(result) => (
                                                                <span class="opacity-75 truncate">
                                                                    {result()
                                                                        .route ||
                                                                        "—"}{" "}
                                                                    · {result().status}
                                                                    <Show
                                                                        when={
                                                                            result()
                                                                                .expected_status !==
                                                                            undefined
                                                                        }
                                                                    >
                                                                        {" "}
                                                                        (expected{" "}
                                                                        {
                                                                            result()
                                                                                .expected_status
                                                                        }
                                                                        )
                                                                    </Show>{" "}
                                                                    ·{" "}
                                                                    {result().ms.toFixed(
                                                                        0,
                                                                    )}
                                                                    ms
                                                                    <Show
                                                                        when={
                                                                            result()
                                                                                .error
                                                                        }
                                                                    >
                                                                        {" "}
                                                                        ·{" "}
                                                                        <span class="text-error">
                                                                            {
                                                                                result()
                                                                                    .error
                                                                            }
                                                                        </span>
                                                                    </Show>
                                                                </span>
                                                            )}
                                                        </Show>
                                                    </li>
                                                );
                                            }}
                                        </For>
                                    </ol>
                                </div>
                            )}
                        </For>
                    </div>
                </Match>
            </Switch>
        </>
    );
};
