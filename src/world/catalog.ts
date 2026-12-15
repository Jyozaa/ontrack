export const rocks=['bank-1','bank-2','bank-3','bank-4'] as const;
export const firs=['fir-1','fir-2','fir-3','fir-4'] as const;
export const clouds=['cloud-1','cloud-2','cloud-3','cloud-4','cloud-5','cloud-6','cloud-7','cloud-8'] as const;
export const ranges=['massif','ridge','crags','glacier','saddle','green-1','green-2'] as const;
export const spriteNames=[...firs,...rocks,...clouds,...ranges,'grove-1','grove-2','willow','rowan','slope-1','slope-2','seat-russet','wood-wall','wood-reveal','wood-panel','meadow-bank','meadow-valley','brass-latch','bird-flight','grass-1','grass-2','spruce-1','spruce-2','spruce-3','spruce-4','terrain-1','terrain-2','daisies','buttercups','alpine-red','wildflowers','fern','reeds','branch'] as const;
export type SpriteName=typeof spriteNames[number];
