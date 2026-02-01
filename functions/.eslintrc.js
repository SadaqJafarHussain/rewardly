module.exports = {
  root: true,
  env: {
    es2021: true,
    node: true,
  },
  extends: ["eslint:recommended", "google"],
  parserOptions: {
    ecmaVersion: 2021,
  },
  rules: {
    quotes: ["error", "double"],
    "max-len": ["warn", { code: 120 }],
    "require-jsdoc": "off",
    "valid-jsdoc": "off",
    "no-unused-vars": "warn",
    indent: ["error", 2],
  },
};
