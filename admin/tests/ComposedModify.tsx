// SilenceEvolution
// Copyright (C) 2026 Oscar Alvarez Gonzalez

import AppCx from "@admin/AppCx";

import AlertBox, { type AlertStruct } from "@admin/components/AlertContainer";

import { createEffect, createSignal, For, Show, useContext } from "solid-js";

import { useNavigate, useParams } from "@solidjs/router";

export default () => {
    const app_cx = useContext(AppCx)!;

    const [composed_tests, { refetch }] = app_cx.get_resource("composed_tests");
    const [tests] = app_cx.get_resource("tests");

    const navigate = useNavigate();

    const params = useParams();

    const name = () =>
        params["name"] !== undefined
            ? decodeURIComponent(params["name"])
            : undefined;

    const composed_test_by_file = () =>
        composed_tests()?.find(
            (composed_test_by_file) =>
                composed_test_by_file.composed_test.name === name(),
        );

    const [get_alert, set_alert] = createSignal<AlertStruct | undefined>(
        undefined,
    );

    const [get_name, set_name] = createSignal("");
    const [get_description, set_description] = createSignal("");
    const [get_steps, set_steps] = createSignal<Array<string>>(new Array());
    const [get_target_file, set_target_file] = createSignal("default.json");

    // Fill the form with the loaded composed test.
    createEffect(() => {
        const loaded = composed_test_by_file();

        if (loaded !== undefined) {
            set_name(loaded.composed_test.name);
            set_description(loaded.composed_test.description ?? "");
            set_steps(loaded.composed_test.steps);
        }
    });

    const move_step = (ix: number, offset: number) => {
        const steps = [...get_steps()];

        const target = ix + offset;

        if (target < 0 || target >= steps.length) return;

        [steps[ix], steps[target]] = [steps[target]!, steps[ix]!];

        set_steps(steps);
    };

    const save = async () => {
        const req = {
            name: get_name(),
            description:
                get_description().length !== 0 ? get_description() : null,
            steps: get_steps(),
        };

        const res = await fetch(
            name() !== undefined
                ? `/api/internal/admin/tests/composed/${encodeURIComponent(name()!)}`
                : `/api/internal/admin/tests/composed?target_file=${encodeURIComponent(get_target_file())}`,
            {
                method: name() !== undefined ? "put" : "post",
                body: JSON.stringify(req),
            },
        );

        if (res.ok) {
            await refetch();

            navigate("/composed", { replace: false, scroll: false });
        } else {
            const body = await res.json().catch((_) => ({}));

            set_alert({
                value: body["error"] ?? "Unknown error.",
                is_error: true,
            });
        }
    };

    return (
        <div class="flex flex-col gap-3 pt-4 text-sm w-[min(48rem,90vw)]">
            <h1 class="text-3xl font-bold">
                {name() !== undefined
                    ? `Modify ${name()}`
                    : "New composed test"}
            </h1>

            <AlertBox alert_signals={[get_alert, set_alert]}></AlertBox>

            <label class="flex flex-col gap-1">
                <span class="label">Name</span>
                <input
                    class="input w-full"
                    placeholder="Name"
                    value={get_name()}
                    onInput={(event) => set_name(event.currentTarget.value)}
                />
            </label>

            <label class="flex flex-col gap-1">
                <span class="label">Description</span>
                <input
                    class="input w-full"
                    placeholder="Description"
                    value={get_description()}
                    onInput={(event) =>
                        set_description(event.currentTarget.value)
                    }
                />
            </label>

            <Show when={name() === undefined}>
                <label class="flex flex-col gap-1">
                    <span class="label">
                        Target file (under <code>tests/composed</code>)
                    </span>
                    <input
                        class="input w-full font-mono"
                        value={get_target_file()}
                        onInput={(event) =>
                            set_target_file(event.currentTarget.value)
                        }
                    />
                </label>
            </Show>

            <div class="flex flex-col gap-1">
                <span class="label">Tests, in execution order</span>

                <ol class="flex flex-col gap-1 font-mono text-xs">
                    <For
                        each={get_steps()}
                        fallback={
                            <p class="font-light font-sans opacity-60">
                                Add the tests to run.
                            </p>
                        }
                    >
                        {(step, ix) => (
                            <li class="flex gap-2 items-center px-2 py-1 rounded-lg bg-base-200">
                                <span class="opacity-60 w-6 text-right">
                                    {ix() + 1}
                                </span>
                                <span class="font-bold">{step}</span>
                                <div class="flex gap-1 ml-auto *:btn *:btn-xs *:btn-ghost">
                                    <button onClick={() => move_step(ix(), -1)}>
                                        <span class="material-symbols-outlined text-base!">
                                            arrow_upward
                                        </span>
                                    </button>
                                    <button onClick={() => move_step(ix(), 1)}>
                                        <span class="material-symbols-outlined text-base!">
                                            arrow_downward
                                        </span>
                                    </button>
                                    <button
                                        onClick={() =>
                                            set_steps(
                                                get_steps().filter(
                                                    (_, _ix) => _ix !== ix(),
                                                ),
                                            )
                                        }
                                    >
                                        <span class="material-symbols-outlined text-base!">
                                            close
                                        </span>
                                    </button>
                                </div>
                            </li>
                        )}
                    </For>
                </ol>

                <select
                    class="select w-full"
                    onChange={(event) => {
                        if (event.currentTarget.value.length !== 0)
                            set_steps([
                                ...get_steps(),
                                event.currentTarget.value,
                            ]);

                        event.currentTarget.value = "";
                    }}
                >
                    <option value="">Add a test…</option>
                    <For each={tests()}>
                        {(test_by_file) => (
                            <option value={test_by_file.test.name}>
                                {test_by_file.test.name} (
                                {test_by_file.test.target_endpoint_id})
                            </option>
                        )}
                    </For>
                </select>
            </div>

            <button class="btn btn-primary rounded-lg self-end" onClick={save}>
                Save
            </button>
        </div>
    );
};
