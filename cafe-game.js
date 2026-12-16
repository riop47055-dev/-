export const CAFE_DRINKS = ['Чай','Какао','Лимонад'];
export const CAFE_RECIPES = ['tea','cocoa','lemonade'];
const CAFE_MENUS = [['tea','cocoa','tea','lemonade'],['lemonade','tea','cocoa','lemonade'],['cocoa','lemonade','cocoa','tea']];

export function cafeOrders(activity) {
  return activity.orders ?? CAFE_MENUS[activity.layout ?? 0].slice(0,activity.target);
}

export function cafeOrder(activity,index) {
  return CAFE_RECIPES.indexOf(cafeOrders(activity)[index]);
}

export function beginCafe(activity) {
  const easy=activity?.difficulty==='easy',hard=activity?.difficulty==='hard';
  return {wallet:easy?6:hard?3:4,stock:easy?[2,2,2]:[1,1,1],prepared:null,served:0,improved:false,done:false};
}

export function cafeStep(activity,state,action) {
  if(state.done||!Number.isInteger(action))return null;
  if(state.served>=activity.target&&action!==22)return null;
  const stock=[...state.stock];
  const recipe=cafeOrder(activity,state.served);
  if(action>=0&&action<=2){
    if(state.wallet<2||stock[action]>2)return null;
    stock[action]+=2;
    return {...state,stock,wallet:state.wallet-2};
  }
  if(action>=10&&action<=12){
    const drink=action-10;
    if(!stock[drink]||state.prepared!==null)return null;
    stock[drink]--;
    return {...state,stock,prepared:drink};
  }
  if(action===20){
    if(state.prepared!==recipe)return null;
    const served=state.served+1;
    return {...state,wallet:state.wallet+(state.improved?4:3),prepared:null,served,
      done:served>=activity.target&&(state.improved||!activity.upgrade)};
  }
  if(action===21&&state.prepared!==null)return {...state,prepared:null};
  if(action===22&&state.wallet>=5&&!state.improved){
    return {...state,wallet:state.wallet-5,improved:true,done:state.served>=activity.target};
  }
  return null;
}
