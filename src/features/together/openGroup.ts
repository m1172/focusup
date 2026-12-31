import { router } from 'expo-router';

/** Opens the group tab. It closes what is open above the tabs first: push or replace would open a second copy of the tabs. */
export function openGroup() { router.dismissTo('/together'); }
