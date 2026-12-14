export const pines = ['pine-1','pine-2','pine-3','pine-4','pine-5','pine-6'] as const;
export const rocks = ['bank-1','bank-2','bank-3','bank-4'] as const;
export const firs=['fir-1','fir-2','fir-3','fir-4'] as const;
export const clouds=['cloud-1','cloud-2','cloud-3','cloud-4','cloud-5','cloud-6','cloud-7','cloud-8'] as const;
export const ranges = ['massif','ridge','crags','glacier'] as const;
export const spriteNames = [...pines,...firs,...rocks,...ranges,'meadow-1','meadow-2','grove-1','grove-2','willow','rowan',...clouds,'slope-1','slope-2','cabin'] as const;
export type SpriteName = typeof spriteNames[number];
