import type { Context } from '@deepseek-ai/cordis';
/**
 * Register the deliverables projection as an optional contribution.
 *
 * @param ctx - the host context the plugin's `apply` receives.
 * @returns nothing; the registration's disposer rides the injected fiber, so
 *   unloading the plugin removes the key (clients then read capability absence).
 */
export declare function registerDeliverablesProjection(ctx: Context): void;
/**
 * Register the skill-usage projection as an optional contribution.
 *
 * @param ctx - the host context the plugin's `apply` receives.
 */
export declare function registerSkillUsageProjection(ctx: Context): void;
/**
 * Register the search-reference projection as an optional contribution.
 *
 * @param ctx - the host context the plugin's `apply` receives.
 */
export declare function registerSearchRefProjection(ctx: Context): void;
/**
 * Register the plan-files projection as an optional contribution.
 *
 * The unit is seeded from the session header's `cwd`, because a plan's
 * directory is only meaningful relative to the workspace it was written under;
 * a header without one leaves `cwd` empty (the section then simply has no
 * directory to resolve, which is capability absence at the route, not a crash).
 *
 * @param ctx - the host context the plugin's `apply` receives.
 */
export declare function registerPlanFilesProjection(ctx: Context): void;
