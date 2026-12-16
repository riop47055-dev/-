export const threshold=level=>60*(level-1)+8*(level-1)**2;
export function levelOf(xp){let level=1;while(level<100&&xp>=threshold(level+1))level++;return level;}
export const HAIR_COLORS=['#493844','#79513d','#ba784b','#e3ba72','#b77bc8','#6d99b6'];
export const SKIN_COLORS=['#ffe1c6','#edc19d','#c99574','#986e54'];
export const EYE_COLORS=['#4e3b47','#608c72','#6c94b1','#a1754e'];
export const defaultAppearance=(avatar='girl')=>({hair:avatar==='boy'?'short':'bob',hairColor:0,skin:0,eyes:0,face:'happy',outfit:'starter',computer:'starter',desk:'starter',chair:'starter',decor:[],onboarded:false});
