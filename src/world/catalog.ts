export const rocks=['bank-1','bank-2','bank-3','bank-4'] as const;
export const firs=['fir-1','fir-2','fir-3','fir-4'] as const;
export const clouds=['cloud-1','cloud-2','cloud-3','cloud-4','cloud-5','cloud-6','cloud-7','cloud-8','cloud-9','cloud-10'] as const;
export const ranges=['massif','ridge','glacier','green-1','green-2','crags'] as const;
export const spriteNames=[...firs,...rocks,...clouds,...ranges,'table','pillow','scarf','cup','journal','print','mallard','hen','trout','butterfly','angler','walk-a','walk-b','walk-c','oxeye','lupine','rush','bush','chalet','inn','cottage','barn','chapel','lodge','fence','pier','bridge','limestone','forest','orchard','fields','hedge','verge','overcast','slope-1','slope-2','slope-3','seat-russet','seat-shade','wood-reveal','meadow-bank','meadow-valley','meadow-wood','brass-latch','bird-flight','spruce-1','spruce-2','spruce-3','spruce-4','terrain-1','terrain-2','daisies','buttercups','alpine-red','wildflowers','fern','reeds','branch'] as const;
export type SpriteName=typeof spriteNames[number];
