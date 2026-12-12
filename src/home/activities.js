import {designFor} from './design.js'

// The furniture in the saved room determines which actions exist. The life
// engine handles affordability, working hours, skill and the journal.
export function furnitureAction(s,where,id){
  if(where!=='home'&&where!=='plot')return null
  if(where==='plot'&&!s.house)return null
  const item=designFor(s,where).items.find(i=>i.id===id)
  if(!item)return null
  const shared=s.family!=='独自生活'
  const nap={label:'小睡一会儿',minutes:50,energy:32,mood:4,note:'拉上窗帘，安安稳稳睡了一觉。'}
  const options={
    bed:nap,single:nap,
    sofa:{label:shared?'和家人一起看电影':'窝在沙发看电影',minutes:95,energy:10,mood:16,bond:shared?6:0,note:'看完片尾字幕，窗外只听得见树叶沙沙。'},
    plant:{label:'给盆栽浇水',minutes:10,mood:4,note:'扶正了一株小苗，发现叶尖已经冒出了新芽。'},
    kitchen:{label:'做一盘葱包桧儿',minutes:35,money:-8,energy:18,mood:10,bond:shared?4:0,note:'油条和小葱卷进春饼，压得两面金黄。'},
    desk:s.age>=18?
      {label:'接一单本地小店排版',job:true,minutes:120,money:95+Math.min(36,s.skill*6),energy:-18,mood:-2,note:'在书桌前排完小店的新菜单，收到稿费。'}:
      {label:'画一张上城手绘地图',minutes:45,energy:-5,mood:12,note:'在纸上画出了从采荷到西湖的路。'},
    shower:{label:'洗个热水澡',minutes:20,energy:12,mood:6,note:'热水冲去了一天的疲惫。'},
    lamp:{label:'在灯下读书',minutes:30,mood:8,note:'读完一篇杭州旧事，在书里夹了一枚桂花书签。'},
    table:{label:shared?'和家人围桌吃饭':'坐下来好好吃饭',minutes:35,money:shared?-22:-12,energy:28,mood:8,bond:shared?8:0,note:'餐桌上有一碗热腾腾的片儿川。'}
  }
  if(item.kind==='kitchen'&&s.bag?.veg)return {label:'炒大马弄的时蔬',minutes:25,energy:25,mood:12,bond:shared?5:0,use:'veg',note:'把大马弄带回来的时蔬下锅，厨房里满是蒜香。'}
  return options[item.kind]??null
}
