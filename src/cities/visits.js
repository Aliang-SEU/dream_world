// A place retains both its one-time story and repeatable work. Only plain
// counters and goods go in the save, never handlers or scene geometry.
export const rooms={
  mixc:'杭州万象城 · 冰场',
  in77:'湖滨银泰 · 中庭',theatre:'杭州大剧院 · 舞台',hefang:'河坊街 · 伞铺',hutang:'胡庆余堂 · 药堂',
  market:'四季青 · 服装档口',station:'杭州站 · 候车厅',damanong:'大马弄 · 菜场',
  hubin:'湖滨 · 游船码头',wushan:'城隍阁 · 观景层',fengshan:'凤山 · 水城门',sun:'国际会议中心 · 露台'
}
export const mainSpot={mixc:'滑冰',in77:'搭配橱窗',theatre:'弹钢琴',hefang:'绘纸伞',hutang:'百子柜寻字',market:'缝衣',station:'帮人找车次',damanong:'称菜',hubin:'解缆游湖',wushan:'望远镜取景',fengshan:'拼石桥',sun:'拍城市剪影'}
const notes={
  mixc:'你踩着冰刀绕场滑行，身后留下一道弧线。',
  in77:'把最后一件单品放进橱窗，路过的女孩停下来拍了张照。',theatre:'在空荡的剧场弹完了一段旋律，台下有人轻轻鼓掌。',
  hefang:'新画的伞面晾好了，阿琴托你带到湖滨银泰。',hutang:'顺着抽屉上的旧字，读懂了百子柜的排列。',
  market:'把最后一针收好，师傅送了一块绸料，可以带去河坊街做伞。',station:'在大屏上找到了对应车次，旅客赶上了检票。',
  damanong:'许姐送了一袋时蔬，回家点橱柜可以做饭。',hubin:'松开缆绳，坐上了湖滨的游船。',wushan:'隔着望远镜，看见湖面上的一线白帆。',
  fengshan:'最后一块石头合上，桥拱稳稳地立住了。',sun:'光影经过取景框，留下了一张江畔纪念照。'
}
const extra={
  mixc:[['试穿冰鞋','系紧鞋带，扶着围栏在冰上站稳。'],['喝热巧克力','捧着热巧克力，看冰面上交错的弧线。']],
  in77:[['逛二楼','扶梯尽头有一整排落地窗，窗外是平海路的梧桐。'],['试香','闻到一阵桂花香，记住了回家要买的礼物。']],
  theatre:[['听彩排','坐在左侧第三排，听完了今天的第一段钢琴试音。'],['看灯光','追光灯划过黑色的琴盖，照亮舞台边缘。']],
  hefang:[['试撑纸伞','伞柄在掌心转了一圈，透过伞面看见午后的日光。'],['调颜色','阿琴教你把花青兑淡，画西湖的远山。']],
  hutang:[['看老柜','抽屉上的铜环被磨得发亮。'],['坐下喝茶','一杯清茶喝完，腿脚也轻松了一些。']],
  market:[['摸布料','手背贴着绸面滑过，柔软的料子适合做伞。'],['试外套','试了一件烟青色外套，转身看了看镜子。']],
  station:[['查看车票','杭州出发的车票一张张吐出来，记下了想去的下一城。'],['歇歇脚','旁边的旅客摊开地图，和你聊起杭州的秋天。']],
  damanong:[['挑时蔬','许姐把最新鲜的小青菜挪到了你面前。'],['看鲜鱼','一尾白鲢跃出水面，溅湿了你的袖口。']],
  hubin:[['看班次','船家朝你招手，想上湖就去码头中央解缆。'],['看西湖','远处山影重叠，水面上掠过一只白鹭。']],
  wushan:[['挂祈福牌','把愿望写在木牌上，风把它吹得轻轻响。'],['认湖山','对着山水图找到了一路走来的湖滨。']],
  fengshan:[['读水位','沿着石壁看水痕，记下今天的水位。'],['搬货筐','帮船家把最后一筐货搬上岸。']],
  sun:[['签到','在会议签到册里留下了名字。'],['茶歇','吹着江风喝完一杯手冲咖啡。']]
}
export const mementos={silk:'绸料',umbrella:'花伞',veg:'时蔬'}
export const validVisits=s=>[['rounds',rooms],['bag',mementos]].every(([key,list])=>{
  const t=s[key]
  return t===undefined||!!t&&typeof t==='object'&&!Array.isArray(t)&&Object.entries(t).every(([k,v])=>Object.hasOwn(list,k)&&Number.isSafeInteger(v)&&v>=0&&v<=1e9)
})
export function outing(s,place,index){
  const kind=place.room
  if(index!==1){
    const [label,note]=extra[kind][index===0?0:1]
    return {label,note,visit:place.id,minutes:15,mood:4,energy:index===2?6:0}
  }
  const job=s.age>=18&&!!place.job&&kind!=='theatre'
  const a={label:mainSpot[kind],note:notes[kind],minutes:job?90:25,energy:job?-12:-3,mood:job?3:10,visit:place.id,
    money:job?Math.round(place.pay*.6)+Math.min(36,s.skill*6):0,job,round:kind,roundIndex:s.rounds?.[kind]||0}
  if(kind==='hubin'){a.money=s.family==='独自生活'?-35:-65;a.sail=true}
  a.gain=({market:'silk',hefang:'umbrella',damanong:'veg'})[kind]
  if(kind==='hefang'&&s.bag?.silk){a.use='silk';a.mood+=8;a.note='用四季青带来的绸料做成一把花伞，带它去布置湖滨的橱窗吧。'}
  if(kind==='in77'&&s.bag?.umbrella){a.use='umbrella';a.money+=s.age>=18?36:0;a.mood+=10;a.note='把河坊街亲手画的伞撑在橱窗里。有人进店问起伞铺的地址。'}
  return a
}
export function settleVisit(s,a){
  if(a.round)s.rounds={...s.rounds,[a.round]:(s.rounds?.[a.round]||0)+1}
  if(a.gain)s.bag={...s.bag,[a.gain]:(s.bag?.[a.gain]||0)+1}
  if(a.use)s.bag={...s.bag,[a.use]:s.bag[a.use]-1}
}
export async function play(kind,round,done,cancel){
  if(kind==='mixc')return (await import('./mixc-rink.js')).playRink(round,done,cancel)
  if(kind==='theatre'){
    const {openPiano}=await import('./piano.js')
    return openPiano({inGame:true,onExit:title=>title?done(title):cancel()})
  }
  if(['damanong','market','station'].includes(kind))return (await import('./trade.js')).playTrade(kind,round,done,cancel)
  if(['hubin','wushan','fengshan','sun'].includes(kind))return (await import('./outings.js')).playOuting(kind,round,done,cancel)
  return (await import('./craft.js')).playCraft(kind,round,done,cancel)
}
