import obsidianmd from "eslint-plugin-obsidianmd";

// Advisory findings in the community directory. Keep the upstream options
// and error severity for all other rules, including static style assignments.
const advisory = [
  "obsidianmd/rule-custom-message",
  "obsidianmd/no-misused-promises",
  "no-control-regex",
  ...[
    "no-unsafe-assignment", "await-thenable", "no-floating-promises",
    "prefer-promise-reject-errors", "no-unsafe-call", "no-unsafe-member-access",
    "no-unsafe-argument", "no-unsafe-return", "no-redundant-type-constituents",
    "no-unnecessary-type-assertion", "no-base-to-string",
  ].map(name => "@typescript-eslint/" + name),
];

export default [
  ...obsidianmd.configs.recommended,
  {
    files: ["**/*.ts"],
    rules: Object.fromEntries(advisory.map(name => [name, "warn"])),
    languageOptions: { parserOptions: { projectService: true } },
  },
];
