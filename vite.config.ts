// SilenceEvolution
// Copyright (C) 2026 Oscar Alvarez Gonzalez

import { defineConfig } from "vite";

import { resolve } from "path";

import solid from "vite-plugin-solid";
import tailwindcss from "@tailwindcss/vite";

import { imagetools } from "vite-imagetools";

export default defineConfig(({ mode }) => {
    const isProd = mode === "production";

    return {
        base: "/",
        root: "./",
        build: {
            // Silence embeds the build from its `target/frontend` folder (this repository is its `frontend` submodule).
            outDir: "../target/frontend",
            assetsDir: "internal_assets",
            minify: isProd,
            cssMinify: isProd,
            cssCodeSplit: true,
            sourcemap: !isProd,
            emptyOutDir: true,
            rollupOptions: {
                input: {
                    admin: resolve(import.meta.dirname, "./admin/index.html"),
                    auth: resolve(import.meta.dirname, "./auth/index.html"),
                },
            },
        },
        plugins: [
            solid({ hot: true }),
            tailwindcss({ optimize: true }),
            imagetools(),
        ],
    };
});
