type AppConfig = { plugins?: (string | [string, Record<string, unknown>?])[] };
export function readSwitches(releaseSource: string): Record<string, boolean>;
export function pluginOptions(app: AppConfig, name: string): Record<string, unknown> | null;
export function switchProblems(switches: Record<string, boolean>, app: AppConfig): string[];
export function supportEmailProblems(input: { site: string | null; others: Record<string, string | undefined> }): string[];
export function readSiteSupportEmail(siteSource: string): string | null;
export function firebaseProblems(app: { android?: { package?: string; googleServicesFile?: string } }, services: unknown): { problems: string[]; warnings: string[] };
