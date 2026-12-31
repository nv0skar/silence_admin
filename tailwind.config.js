/** @type {import('tailwindcss').Config} */
window.default = {
    content: {
        relative: true,
        files: ["*.html", "./**/*.tsx"],
    },
    theme: {
        extend: {},
    },
    plugins: [
        require('daisyui'),
    ],
};
